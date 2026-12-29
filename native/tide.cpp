// Godot rendering backend for the Tide Bay procedural scene.
#ifndef TIDE_PORTABLE
#import <Foundation/Foundation.h>
#include <pthread/qos.h>
#include "macos_mouse.h"
#endif
#include "bridge.h"
#include "road_bounds.h"
#include "sound.h"
#include <godot_cpp/godot.hpp>
#include <godot_cpp/classes/node3d.hpp>
#include <godot_cpp/classes/array_mesh.hpp>
#include <godot_cpp/classes/multi_mesh.hpp>
#include <godot_cpp/classes/file_access.hpp>
#include <godot_cpp/classes/image_texture.hpp>
#include <godot_cpp/classes/image.hpp>
#include <godot_cpp/classes/shader_material.hpp>
#include <godot_cpp/classes/shader.hpp>
#include <godot_cpp/classes/rendering_server.hpp>
#include <godot_cpp/classes/world3d.hpp>
#include <godot_cpp/classes/audio_stream_generator_playback.hpp>
#include <godot_cpp/core/class_db.hpp>
#include <godot_cpp/variant/utility_functions.hpp>
#include <chrono>
#include <atomic>
#include <thread>
#include <algorithm>
#include <memory>
#include <array>
#include <cmath>
#include <unordered_map>

#ifdef TIDE_PORTABLE
#include "desktop_host.h"
#endif
using namespace godot;
namespace tide {
namespace {
using RS=RenderingServer;
double now_ms(){
    using namespace std::chrono;
    static const auto init=steady_clock::now();
    return duration<double,std::milli>(steady_clock::now()-init).count();
}
#ifndef TIDE_PORTABLE
struct JString {
    JSStringRef ref;
    explicit JString(const char* s):ref(JSStringCreateWithUTF8CString(s)){}
    explicit JString(const String& s):JString(s.utf8().get_data()){}
    operator JSStringRef()const{return ref;}
    ~JString(){JSStringRelease(ref);}
};
String as_godot(JSContextRef ctx,JSValueRef val){
    auto str=utf(ctx,val);
    return String::utf8(str.data(),str.size());
}
JSValueRef prop(JSContextRef ctx,JSObjectRef obj,const char *name){
    return JSObjectGetProperty(ctx,obj,JString(name),nullptr);
}
#endif
uint32_t oct_encode_normal(float nx,float ny,float nz){
    const float l=std::abs(nx)+std::abs(ny)+std::abs(nz);
    if(l<1e-6f)return 0x7fff7fffu;
    nx/=l;ny/=l;nz/=l;
    float ox=nx,oy=ny;
    if(nz<0.f){
        ox=(1.f-std::abs(ny))*(nx>=0.f?1.f:-1.f);
        oy=(1.f-std::abs(nx))*(ny>=0.f?1.f:-1.f);
    }
    const uint32_t ux=uint32_t(std::clamp(int((ox*.5f+.5f)*65535.f),0,65535));
    const uint32_t uy=uint32_t(std::clamp(int((oy*.5f+.5f)*65535.f),0,65535));
    return ux|(uy<<16);
}
Transform3D world_transform(const float *p){
    return Transform3D(Basis(Vector3(p[0],p[1],p[2]), Vector3(p[4],p[5],p[6]), Vector3(p[8],p[9],p[10])),Vector3(p[12],p[13],p[14]));
}
struct Surface {
    Ref<ArrayMesh> mesh;
    AABB local;
    int vertices=0;
    bool dynamic=false,custom_bounds=false;
};
struct Atlas { Ref<ImageTexture> tex; bool mip=false; };
struct Paint {
    Ref<ShaderMaterial> material;
    Ref<ImageTexture> extra_cuts;
    int flags=-1,images[3]={};
    float last[40]={};
};
struct Batch {
    Ref<MultiMesh> mm, shadow_mm;
    int capacity=0,mesh=0,visible=-1;
    int shadow_cap=0,shadow_mesh=0,shadow_visible=-1;
    bool changed=true,bounds_valid=false,aabb_valid=false,shadow_changed=true,shadow_aabb_valid=false;
    AABB local,full_bounds,aabb_cover,shadow_aabb;
    std::vector<float> source;
    std::vector<int> slots,shadow_slots;
    // Repeated large static batches store two vectors per instance.
    // A negative extent marks an inactive (zero scale) LOD slot.
    struct Bounds {Vector3 center,half;};
    std::vector<Bounds> boxes;
    float box_transform[16]={};
    PackedFloat32Array values,shadow_values;
};
struct Item {
    int seen=0;
    RID rid,base,skeleton;
    RID shadow_rid,shadow_base;
    // The JS material and instance slot can retire in different frames.
    // Each override needs its own owner, even while that instance is hidden.
    Ref<ShaderMaterial> material,shadow_mat;
    int bits=-1,joints=0,main_seen=0,shadow_seen=0;
    float last[16]={};
    std::vector<float> last_pose;
};
// The camera planes use the Three convention (positive on the inside).
// Cull complete AABBs and their directional shadow sweeps, never just their
// centres. A long viaduct crossing the view can have its origin far outside.
struct View {
    Vector3 normal[6],extent[6],camera,light;
    float d[6],shadow[6],reach;
    void read(const float *p){
        camera=Vector3(p[24],p[25],p[26]);light=Vector3(p[27],p[28],p[29]);reach=p[30];
        for(int j=0;j<6;j++,p+=4){
            normal[j]=Vector3(p[0],p[1],p[2]);extent[j]=normal[j].abs();
            d[j]=p[3]+.04f;shadow[j]=std::max(0.f,-normal[j].dot(light));
        }
    }
    bool visible(const Vector3 &c,const Vector3 &half,bool cast,float pad=0.f)const{
        float length=-1.f;
        for(int j=0;j<6;j++){
            const float gap=normal[j].dot(c)+d[j]+pad+extent[j].dot(half);
            if(gap>=0)continue;
            if(!cast||shadow[j]<=0)return false;
            if(length<0){
                length=std::clamp((c.y+half.y+.5f)/std::max(.10f,light.y),0.f,75.f);
                const float limit=reach+pad+length+half.x+half.y+half.z;
                if(c.distance_squared_to(camera)>limit*limit)return false;
            }
            if(gap+shadow[j]*length<0)return false;
        }
        return true;
    }
    bool in_shadow(const Vector3 &c,const Vector3 &half,float pad=0.f)const{
        const float length=std::clamp((c.y+half.y+.5f)/std::max(.10f,light.y),0.f,75.f);
        const float limit=reach+pad+length+half.x+half.y+half.z;
        if(c.distance_squared_to(camera)>limit*limit)return false;
        for(int j=0;j<6;j++){
            const float gap=normal[j].dot(c)+d[j]+pad+extent[j].dot(half);
            if(gap>=0)continue;
            if(shadow[j]<=0)return false;
            if(gap+shadow[j]*length<0)return false;
        }
        return true;
    }
};
template<class T> using Table=std::unordered_map<int,T>;
class Scene {
    Table<Surface> meshes;
    Table<Atlas> images;
    Table<Paint> paints;
    Table<Batch> batches;
    Table<Item> items;
    Table<Ref<Shader>> shaders;
    String source;
    std::vector<float> positions,uv,rgb,normals,params,holes,matrices,colors,fades,queue,planes,pose_data;
    std::vector<uint16_t> narrow,joints;
    std::vector<uint32_t> wide;
    std::vector<uint8_t> pixels,weights;
    std::vector<int> previous,active,slots,shadow_slots_tmp;
    View view;
    int epoch=0,culled=0,drawn=0,skinned=0,patches=0;
    std::array<double,101> load_times{};
    double last_mark=0;
    const StringName fields[10]={"pigment","glow_tint","finish","tiling","options","warning","room_area","lobby_area","maps","effects"};
    const StringName textures[3]={"paint_map","light_map","floor_map"};
    RS *rs=RS::get_singleton();
    RID world;
    void release(Item &item){
        if(item.rid.is_valid())rs->free_rid(item.rid);
        if(item.shadow_rid.is_valid())rs->free_rid(item.shadow_rid);
        if(item.skeleton.is_valid())rs->free_rid(item.skeleton);
    }
    Ref<Shader> shader(int key){
        auto &s=shaders[key];
        if(s.is_valid())return s;
        const int flags=key&511,spec=key>>9;
        const bool toon=(flags&256)!=0;
        s.instantiate();
        String pre=toon
            ?"shader_type spatial;\nrender_mode diffuse_toon, specular_toon, "
            :"shader_type spatial;\nrender_mode diffuse_burley, specular_schlick_ggx, ";
        pre+=flags&4?"cull_disabled":"cull_back";
        if(flags&1)pre+=flags&2?", blend_add, depth_draw_never":", blend_mix, depth_draw_never";
        if(flags&8)pre+=", depth_test_disabled";
        pre+=";\n#define TIDE_SHADER_V2\n";
        if(toon){
            pre+="#define TIDE_TOON\n#define TIDE_LIT\n";
            if(spec!=20)pre+="#define TIDE_NO_OCEAN\n";
        }else{
            pre+="#define TIDE_NO_TOON\n";
            if(spec!=20)pre+="#define TIDE_NO_OCEAN\n#define TIDE_UNLIT\n";
        }
        if(flags&1)pre+="#define TIDE_ALPHA\n";
        if(flags&16)pre+="#define TIDE_CUT\n";
        if(flags&4)pre+="#define TIDE_TWO_SIDED\n";
        if(flags&32)pre+="#define TIDE_DISCARD\n";
        if(flags&64)pre+="#define TIDE_COAT\n";
        if(flags&128)pre+="#define TIDE_RIM\n";
        if(spec)pre+="#define TIDE_FAMILY "+String::num_int64(spec-1)+"\n";
        if(spec==26)pre+="#define TIDE_ATLAS\n";
        s->set_code(pre+source);
        return s;
    }
    // Unify non-ocean families through wave-coherent uniform finish.w branching
    // while keeping ocean (19) isolated via TIDE_NO_OCEAN. Collapses 109+ on-demand
    // Vulkan shader PSOs down to ~12 pre-warmed shaders with zero visual loss,
    // and strips double-stacked PBR RIM from toon materials.
    static int specialise(int flags,const float *u){
        const float family=u[11];
        const int f=int(std::lround(family));
        const bool known=f>=0&&f<=25&&float(f)==family;
        const bool unlit=u[16]>.5f;
        const bool is_ocean=known&&f==19;
        const bool discard=u[10]>0.f||u[38]>.5f||!known||f==15||is_ocean;
        const bool coat=!unlit&&(!known||f==2||f==3||f==4||f==8||f==13||f==22||f==24);
        const bool toon=!unlit&&!is_ocean;
        const int low=(flags&31)|(discard?32:0)|(coat?64:0)|(toon?256:0);
        // Only baked assets require a tangent frame. Other props keep the
        // shared shader without an extra vertex stream.
        return is_ocean||f==25 ? low|((f+1)<<9) : low;
    }
public:
#ifndef TIDE_PORTABLE
    Raster painter;
#endif
    Mixer sound;
    void begin(const RID &scenario){
        source=FileAccess::get_file_as_string("res://shaders/surface.txt");
        world=scenario;
    }
    void checkpoint(int pct){
        if(pct<0||pct>100)return;
#ifndef TIDE_PORTABLE
        painter.stage(pct);
#endif
        const double mark=now_ms();
        if(last_mark>0)load_times[pct]+=mark-last_mark;
        last_mark=mark;
    }
    ~Scene(){
        for(auto &it:items)release(it.second);
        items.clear();
        batches.clear();
        paints.clear();
        meshes.clear();
        shaders.clear();
        images.clear();
    }
    Dictionary metrics()const{
        Dictionary d;
        d["submitted"]=int(previous.size());
        d["instances"]=int(items.size());d["materials"]=int(paints.size());
        d["batches"]=int(batches.size());d["meshes"]=int(meshes.size());
        d["drawn_instances"]=drawn;d["culled_instances"]=culled;
        d["skinned"]=skinned;d["updates"]=patches;
        d["textures"]=int(images.size());
#ifndef TIDE_PORTABLE
        d["raster_mb"]=double(painter.memory())/1048576.;
#else
        d["portable_host"]=true;
#endif
        if(last_mark>0){
            Dictionary times;
            const struct{int end;const char *name;} stages[]={
                {10,"world"},{18,"roads"},{35,"buildings"},{51,"street"},{56,"water"},{60,"green"},
                {68,"works"},{78,"bay_airport"},{88,"life"},{96,"furniture"},{100,"actors"}
            };
            for(const auto &step:stages)times[step.name]=int(std::round(load_times[step.end]));
#ifndef TIDE_PORTABLE
            times["atlas_wait"]=int(std::round(painter.atlas_wait_ms()));
            times["atlas_worker_total"]=int(std::round(painter.atlas_work_ms()));
            d["parallel_atlases"]=painter.atlas_count();
#endif
            d["load_ms"]=times;
        }
        d["voices"]=sound.active();
        return d;
    }
    void surface(const Args &a){
        const int id=a.num(1),mode=a.num(2),from=a.num(8),len=a.num(9),index_bytes=a.num(10);
        // Static vertex, normal, tangent and UV streams have Godot's exact
        // layout. Copy straight to their owning arrays, including subviews.
        const size_t xyz=a.bytes(3);
        if(from<0||len<(mode?2:3)||!xyz||xyz%(3*sizeof(float)))return;
        const int n=int(xyz/(3*sizeof(float)));
        const bool has_color=a.copy(5,rgb)&&rgb.size()==size_t(n)*3;
        if(index_bytes==2){if(!a.copy(7,narrow,size_t(from)+len)||from+len>narrow.size())return;}
        else if(index_bytes==4){if(!a.copy(7,wide,size_t(from)+len)||from+len>wide.size())return;}
        else if(from+len>n)return;
        Array arrays;arrays.resize(Mesh::ARRAY_MAX);
        PackedVector3Array vert;vert.resize(n);
        if(!a.copy_bytes(3,vert.ptrw(),xyz))return;
        arrays[Mesh::ARRAY_VERTEX]=vert;
        if(a.bytes(4)==xyz){
            PackedVector3Array nor;nor.resize(n);
            if(!a.copy_bytes(4,nor.ptrw(),xyz))return;
            arrays[Mesh::ARRAY_NORMAL]=nor;
        }
        if(a.bytes(14)==4*sizeof(float)*n){
            PackedFloat32Array basis;basis.resize(n*4);
            if(!a.copy_bytes(14,basis.ptrw(),4*sizeof(float)*n))return;
            arrays[Mesh::ARRAY_TANGENT]=basis;
        }
        if(a.bytes(6)==2*sizeof(float)*n){
            PackedVector2Array coord;coord.resize(n);
            if(!a.copy_bytes(6,coord.ptrw(),2*sizeof(float)*n))return;
            arrays[Mesh::ARRAY_TEX_UV]=coord;
        }
        if(has_color){
            PackedColorArray col;col.resize(n);
            auto *c=col.ptrw();
            for(int i=0;i<n;i++)c[i]=Color(rgb[i*3],rgb[i*3+1],rgb[i*3+2],1);
            arrays[Mesh::ARRAY_COLOR]=col;
        }
        if(a.copy(12,joints)&&joints.size()==size_t(n)*4&&a.copy(13,weights)&&weights.size()==joints.size()){
            PackedInt32Array bones;bones.resize(n*4);
            PackedFloat32Array skin;skin.resize(n*4);
            auto *bi=bones.ptrw();auto *bw=skin.ptrw();
            for(int j=0;j<n*4;j++){bi[j]=joints[j];bw[j]=weights[j]*(1.f/255.f);}
            arrays[Mesh::ARRAY_BONES]=bones;
            arrays[Mesh::ARRAY_WEIGHTS]=skin;
        }
        // Three model builders use counter-clockwise front faces. Godot uses
        // clockwise indexing. Both worlds keep +Y up and camera forward -Z.
        int used=mode==0?len-len%3:mode==1?len-len%2:len;
        PackedInt32Array indices;indices.resize(used);auto *idx=indices.ptrw();
        for(int i=0;i<used;i++){
            const int at=from+i;
            int k=index_bytes==2?narrow[at]:index_bytes==4?wide[at]:at;
            if(k<0||k>=n)return;
            idx[i]=k;
        }
        if(mode==0)for(int i=0;i<used;i+=3)std::swap(idx[i+1],idx[i+2]);
        arrays[Mesh::ARRAY_INDEX]=indices;
        auto &e=meshes[id];
        if(!e.mesh.is_valid())e.mesh.instantiate();else e.mesh->clear_surfaces();
        if(e.custom_bounds){e.mesh->set_custom_aabb(AABB());e.custom_bounds=false;}
        e.dynamic=a.num(11)!=0;e.vertices=n;
        const auto kind=mode==0?Mesh::PRIMITIVE_TRIANGLES:mode==1?Mesh::PRIMITIVE_LINES:Mesh::PRIMITIVE_LINE_STRIP;
        e.mesh->add_surface_from_arrays(kind,arrays,Array(),Dictionary(),e.dynamic?Mesh::ARRAY_FLAG_USE_DYNAMIC_UPDATE:0);
        e.local=e.mesh->get_aabb();
    }
    // ArrayMesh uses separate vertex, normal and attribute buffers. Request
    // the offsets from the running engine and fall back to a full surface on
    // unexpected formats. No GPU reads or index uploads on the common path.
    bool patch(const Args &a,bool with_normals=false){
        auto it=meshes.find(int(a.num(1)));
        if(it==meshes.end()||!it->second.dynamic)return false;
        auto &e=it->second;const int n=e.vertices;
        const bool xyz=a.copy(2,positions);
        const bool nrm=with_normals&&a.copy(3,normals);
        const bool cols=a.copy(with_normals?4:3,rgb);
        const bool coords=a.copy(with_normals?5:4,uv);
        if(!xyz&&!nrm&&!cols&&!coords)return false;
        const BitField<RS::ArrayFormat> format(int64_t(e.mesh->surface_get_format(0)));
        if(format.has_flag(RS::ARRAY_FLAG_COMPRESS_ATTRIBUTES))return false;
        if(xyz&&(positions.size()!=size_t(n)*3||rs->mesh_surface_get_format_vertex_stride(format,n)!=12))return false;
        const unsigned nt_stride=nrm?rs->mesh_surface_get_format_normal_tangent_stride(format,n):0;
        const unsigned n_off=nrm?rs->mesh_surface_get_format_offset(format,n,Mesh::ARRAY_NORMAL):0;
        if(nrm&&(normals.size()!=size_t(n)*3||nt_stride!=8||n_off!=unsigned(12*n)))return false;
        if(cols||coords){
            const unsigned stride=rs->mesh_surface_get_format_attribute_stride(format,n);
            const unsigned offset=cols?rs->mesh_surface_get_format_offset(format,n,Mesh::ARRAY_COLOR):0;
            const unsigned tex=coords?rs->mesh_surface_get_format_offset(format,n,Mesh::ARRAY_TEX_UV):0;
            if(stride!=(cols?4:0)+(coords?8:0)||(cols&&(rgb.size()!=size_t(n)*3||offset+4>stride))||
               (coords&&(uv.size()!=size_t(n)*2||tex+8>stride)))return false;
            PackedByteArray bytes;bytes.resize(n*stride);auto p=bytes.ptrw();
            for(int i=0;i<n;i++,p+=stride){
                if(cols){
                    for(int k=0;k<3;k++)p[offset+k]=uint8_t(std::clamp(rgb[i*3+k],0.f,1.f)*255.f);
                    p[offset+3]=255;
                }
                if(coords)memcpy(p+tex,uv.data()+2*i,8);
            }
            e.mesh->surface_update_attribute_region(0,0,bytes);
        }
        if(xyz&&nrm){
            PackedByteArray bytes;bytes.resize(20*n);
            auto *raw=bytes.ptrw();
            memcpy(raw,positions.data(),12*n);
            auto *nt=reinterpret_cast<uint32_t*>(raw+12*n);
            for(int i=0;i<n;i++){
                nt[2*i]=oct_encode_normal(normals[3*i],normals[3*i+1],normals[3*i+2]);
                nt[2*i+1]=0x80007fffu;
            }
            e.mesh->surface_update_vertex_region(0,0,bytes);
        }else if(xyz){
            PackedByteArray bytes;bytes.resize(12*n);memcpy(bytes.ptrw(),positions.data(),12*n);
            e.mesh->surface_update_vertex_region(0,0,bytes);
        }else if(nrm){
            PackedByteArray bytes;bytes.resize(8*n);
            auto *nt=reinterpret_cast<uint32_t*>(bytes.ptrw());
            for(int i=0;i<n;i++){
                nt[2*i]=oct_encode_normal(normals[3*i],normals[3*i+1],normals[3*i+2]);
                nt[2*i+1]=0x80007fffu;
            }
            e.mesh->surface_update_vertex_region(0,n_off,bytes);
        }
        if(xyz){
            AABB box=e.local;
            for(int i=0;i<n*3;i+=3)box.expand_to(Vector3(positions[i],positions[i+1],positions[i+2]));
            if(box!=e.local){e.local=box;e.mesh->set_custom_aabb(box);e.custom_bounds=true;}
        }
        patches++;
        return true;
    }
    void pose(const Args &a){
        if(!a.copy(2,pose_data)||pose_data.size()%16)return;
        auto &e=items[int(a.num(1))];const int count=int(pose_data.size()/16);
        const bool fresh=count!=e.joints;
        if(!e.skeleton.is_valid()){
            e.skeleton=rs->skeleton_create();
            if(e.rid.is_valid())rs->instance_attach_skeleton(e.rid,e.skeleton);
        }
        if(fresh){rs->skeleton_allocate_data(e.skeleton,count);e.joints=count;e.last_pose.resize(count*16);}
        for(int i=0;i<count;i++){
            const auto *next=pose_data.data()+16*i;
            auto *last=e.last_pose.data()+16*i;
            if(fresh||memcmp(next,last,16*sizeof(float))){
                rs->skeleton_bone_set_transform(e.skeleton,i,world_transform(next));
                memcpy(last,next,16*sizeof(float));
            }
        }
    }
    void texture(const Args &a){
        const int id=a.num(1),w=a.num(2),h=a.num(3),ink=a.num(4);
        const bool flip=a.num(5)!=0;
        if(w<1||h<1||w>8192||h>8192)return;
        Ref<Image> img;
        if(a.num(6)>0){
            // The baker writes top-left RGBA8 PNGs. Keep normal, roughness and
            // occlusion linear; the shader decodes only the albedo sampler.
            const size_t n=a.bytes(4);
            if(!n)return;
            PackedByteArray png;png.resize(n);
            if(!a.copy_bytes(4,png.ptrw(),n))return;
            img.instantiate();
            if(img->load_png_from_buffer(png)!=OK)return;
            if(img->get_format()!=Image::FORMAT_RGBA8)img->convert(Image::FORMAT_RGBA8);
        }else{
            PackedByteArray data;data.resize(4*w*h);
            auto *p=data.ptrw();
#ifndef TIDE_PORTABLE
            if(ink>0){
                if(!painter.rgba(ink,p,w,h,flip))return;
            }else
#endif
            if(!flip&&a.bytes(4)==size_t(w)*h*4){
                if(!a.copy_bytes(4,p,size_t(w)*h*4))return;
            }else{
                if(!a.copy(4,pixels))return;
                const int stride=int(pixels.size())/(w*h);
                if(stride<1||stride>4)return;
                if(!flip&&stride==4)memcpy(p,pixels.data(),w*h*4);
                else for(int y=0;y<h;y++)for(int x=0;x<w;x++){
                    int j=((flip?h-y-1:y)*w+x)*stride,i=(y*w+x)*4;
                    p[i]=pixels[j];p[i+1]=pixels[j+(stride>1)];p[i+2]=pixels[j+(stride>2?2:0)];
                    p[i+3]=stride>3?pixels[j+3]:255;
                }
            }
            img=Image::create_from_data(w,h,false,Image::FORMAT_RGBA8,data);
        }
        const bool mip=(ink>0||a.num(7)>0)&&w*h>=1024;
        if(mip)img->generate_mipmaps();
        auto &e=images[id];
        if(e.tex.is_null())e.tex=ImageTexture::create_from_image(img);
        else if(e.tex->get_width()!=w||e.tex->get_height()!=h||e.mip!=mip)e.tex->set_image(img);
        else e.tex->update(img);
        e.mip=mip;
    }
    void paint(const Args &a){
        const int id=a.num(1),flags=a.num(2);
        if(!a.copy(3,params)||params.size()<40)return;
        const bool has_cuts=(flags&16)&&a.copy(4,holes);
        if(has_cuts)bound_road_cuts(params.data(),holes);
        const int key=specialise(flags,params.data());
        auto &e=paints[id];
        const bool fresh=key!=e.flags;
        auto &m=e.material;
        if(m.is_null())m.instantiate();
        if(key!=e.flags){m->set_shader(shader(key));e.flags=key;}
        const auto *u=params.data();
        for(int j=0;j<10;j++){
            if(j==7&&!(flags&16))continue;
            auto q=u+4*j;
            if(!fresh&&!memcmp(e.last+4*j,q,4*sizeof(float)))continue;
            m->set_shader_parameter(fields[j],Vector4(q[0],q[1],q[2],q[3]));
        }
        if(fresh||e.last[36]!=u[36])m->set_render_priority(std::clamp(int(u[36]),-127,127));
        memcpy(e.last,u,sizeof(e.last));
        for(int j=0;j<3;j++){
            int key=int(u[32+j]);
            if(key!=e.images[j]||(fresh&&key)){
                e.images[j]=key;
                auto it=images.find(key);
                if(key&&it!=images.end())m->set_shader_parameter(textures[j],it->second.tex);
                else m->set_shader_parameter(textures[j],Variant());
            }
        }
        if(has_cuts){
            // Keep the common case in uniforms. Instanced facades share a mask across
            // entire blocks, so the remaining vectors need their own lossless data slot.
            constexpr int row=64;
            const int vectors=int(holes.size()/4);
            PackedVector4Array info;info.resize(row);
            memcpy(info.ptrw(),holes.data(),std::min(vectors,row)*4*sizeof(float));
            m->set_shader_parameter("apertures",info);
            if(vectors>row){
                const int height=(vectors-1)/row;
                PackedByteArray pixels;pixels.resize(row*height*4*sizeof(float));
                memcpy(pixels.ptrw(),holes.data()+row*4,(vectors-row)*4*sizeof(float));
                auto image=Image::create_from_data(row,height,false,Image::FORMAT_RGBAF,pixels);
                if(e.extra_cuts.is_null())e.extra_cuts=ImageTexture::create_from_image(image);
                else if(e.extra_cuts->get_height()!=height)e.extra_cuts->set_image(image);
                else e.extra_cuts->update(image);
                m->set_shader_parameter("extra_apertures",e.extra_cuts);
            }else if(e.extra_cuts.is_valid()){
                m->set_shader_parameter("extra_apertures",Variant());
                e.extra_cuts.unref();
            }
        }
    }
    void batch(const Args &a){
        const int id=a.num(1),gid=a.num(2),n=a.num(3),stride=a.num(6);
        if(n<1||n>1000000||!a.copy(4,matrices,n*16)||matrices.size()<n*16)return;
        const bool rgb=(stride==3||stride==4)&&a.copy(5,colors,n*stride)&&colors.size()>=n*stride;
        const bool faded=a.copy(7,fades,n)&&fades.size()>=n;
        auto mi=meshes.find(gid);if(mi==meshes.end())return;
        auto &b=batches[id];
        if(b.mm.is_null()){
            b.mm.instantiate();
            b.mm->set_transform_format(MultiMesh::TRANSFORM_3D);b.mm->set_use_colors(true);
        }
        if(b.mesh!=gid){
            b.mesh=gid;
            b.mm->set_mesh(mi->second.mesh);
            if(b.shadow_mm.is_valid()){
                b.shadow_mesh=gid;
                b.shadow_mm->set_mesh(mi->second.mesh);
            }
        }
        b.source.resize(n*16);b.changed=true;b.shadow_changed=true;b.bounds_valid=false;
        float *dest=b.source.data();
        for(int i=0;i<n;i++,dest+=16){
            const float *p=matrices.data()+16*i;
            for(int j=0;j<3;j++){
                dest[4*j]=p[j];dest[4*j+1]=p[j+4];dest[4*j+2]=p[j+8];dest[4*j+3]=p[j+12];
            }
            dest[12]=rgb?colors[stride*i]:1.f;dest[13]=rgb?colors[stride*i+1]:1.f;
            dest[14]=rgb?colors[stride*i+2]:1.f;
            dest[15]=(rgb&&stride==4?colors[stride*i+3]:1.f)*(faded?fades[i]:1.f);
        }
    }
    // Parent basis and position for bodies and running gear. Both must include road bank.
    static inline void compose_yxz(float *dest,float px,float py,float pz,float yaw,float rx,float rz,
                                   float scx,float scy,float scz){
        if(scx==0.f&&scy==0.f&&scz==0.f){
            memset(dest,0,12*sizeof(float));
        }else if(rx==0.f&&rz==0.f){
            const float cy=cosf(yaw),sy=sinf(yaw);
            dest[0]=cy*scx;  dest[1]=0.f;  dest[2]=sy*scz;  dest[3]=px;
            dest[4]=0.f;     dest[5]=scy;  dest[6]=0.f;     dest[7]=py;
            dest[8]=-sy*scx; dest[9]=0.f;  dest[10]=cy*scz; dest[11]=pz;
        }else if(rz==0.f){
            const float cy=cosf(yaw),sy=sinf(yaw),cx=cosf(rx),sx=sinf(rx);
            dest[0]=cy*scx;  dest[1]=sy*sx*scy; dest[2]=sy*cx*scz;  dest[3]=px;
            dest[4]=0.f;     dest[5]=cx*scy;    dest[6]=-sx*scz;    dest[7]=py;
            dest[8]=-sy*scx; dest[9]=cy*sx*scy; dest[10]=cy*cx*scz; dest[11]=pz;
        }else{
            const float cy=cosf(yaw),sy=sinf(yaw),cx=cosf(rx),sx=sinf(rx),cz=cosf(rz),sz=sinf(rz);
            dest[0]=(cy*cz+sy*sx*sz)*scx;  dest[1]=(-cy*sz+sy*sx*cz)*scy; dest[2]=(sy*cx)*scz;  dest[3]=px;
            dest[4]=(cx*sz)*scx;           dest[5]=(cx*cz)*scy;           dest[6]=(-sx)*scz;    dest[7]=py;
            dest[8]=(-sy*cz+cy*sx*sz)*scx; dest[9]=(sy*sz+cy*sx*cz)*scy;  dest[10]=(cy*cx)*scz; dest[11]=pz;
        }
    }
    // Cross-platform compact TRS batch unpacker (macOS JSC + Windows/Linux TIDE_PORTABLE):
    // 9 floats per instance [px,py,pz, yaw,rx,rz, sx,sy,sz] with Three.js YXZ Euler order.
    void batch_trs(const Args &a){
        const int id=a.num(1),gid=a.num(2),n=a.num(3),stride=a.num(6);
        if(n<1||n>1000000||!a.copy(4,matrices,n*9)||matrices.size()<size_t(n)*9)return;
        const bool rgb=(stride==3||stride==4)&&a.copy(5,colors,n*stride)&&colors.size()>=size_t(n)*stride;
        const bool faded=a.copy(7,fades,n)&&fades.size()>=size_t(n);
        auto mi=meshes.find(gid);if(mi==meshes.end())return;
        auto &b=batches[id];
        if(b.mm.is_null()){
            b.mm.instantiate();
            b.mm->set_transform_format(MultiMesh::TRANSFORM_3D);b.mm->set_use_colors(true);
        }
        if(b.mesh!=gid){
            b.mesh=gid;
            b.mm->set_mesh(mi->second.mesh);
            if(b.shadow_mm.is_valid()){
                b.shadow_mesh=gid;
                b.shadow_mm->set_mesh(mi->second.mesh);
            }
        }
        b.source.resize(n*16);b.changed=true;b.shadow_changed=true;b.bounds_valid=false;
        float *dest=b.source.data();
        const float *src=matrices.data();
        for(int i=0;i<n;i++,dest+=16,src+=9){
            const float px=src[0],py=src[1],pz=src[2];
            const float yaw=src[3],rx=src[4],rz=src[5];
            const float scx=src[6],scy=src[7],scz=src[8];
            compose_yxz(dest,px,py,pz,yaw,rx,rz,scx,scy,scz);
            dest[12]=rgb?colors[stride*i]:1.f;dest[13]=rgb?colors[stride*i+1]:1.f;
            dest[14]=rgb?colors[stride*i+2]:1.f;
            dest[15]=(rgb&&stride==4?colors[stride*i+3]:1.f)*(faded?fades[i]:1.f);
        }
    }
    // Cross-platform compact road-wheel batch generator (16 floats per car -> 4..6 wheels in C++):
    // [cx,cy,cz, heading,slope,sc, roll,steer, track,R,tire, nAxles, z0,z1,z2,bank]
    void batch_wheels(const Args &a){
        const int id=a.num(1),gid=a.num(2),cars=a.num(3),total=a.num(5);
        if(cars<1||total<1||total>1000000||!a.copy(4,matrices,cars*16)||matrices.size()<size_t(cars)*16)return;
        auto mi=meshes.find(gid);if(mi==meshes.end())return;
        auto &b=batches[id];
        if(b.mm.is_null()){
            b.mm.instantiate();
            b.mm->set_transform_format(MultiMesh::TRANSFORM_3D);b.mm->set_use_colors(true);
        }
        if(b.mesh!=gid){
            b.mesh=gid;
            b.mm->set_mesh(mi->second.mesh);
            if(b.shadow_mm.is_valid()){
                b.shadow_mesh=gid;
                b.shadow_mm->set_mesh(mi->second.mesh);
            }
        }
        b.source.resize(total*16);b.changed=true;b.shadow_changed=true;b.bounds_valid=false;
        float *dest=b.source.data();
        const float *src=matrices.data();
        int written=0;
        for(int c=0;c<cars;c++,src+=16){
            const float px=src[0],py=src[1],pz=src[2];
            const float heading=src[3],slope=src[4],sc=src[5];
            const float roll=src[6],steer=src[7],track=src[8],R=src[9],tire=src[10];
            const int nAx=std::clamp(int(src[11]),0,3);
            float parent[12];
            compose_yxz(parent,px,py,pz,heading,-slope,src[15],sc,sc,sc);
            const float p00=parent[0],p01=parent[1],p02=parent[2];
            const float p10=parent[4],p11=parent[5],p12=parent[6];
            const float p20=parent[8],p21=parent[9],p22=parent[10];
            const float cr=cosf(roll),sr=sinf(roll);
            const bool hasSteer=steer!=0.f;
            const float cs=hasSteer?cosf(steer):1.f,ss=hasSteer?sinf(steer):0.f;
            const int front=hasSteer?(nAx-1):-1;
            for(int ai=0;ai<nAx;ai++){
                const float za=src[12+ai];
                // Local wheel rotation*scale: Ry(steer_if_front) * Rx(roll) * Scale(tire, R, R)
                float w00,w01,w02,w10,w11,w12,w20,w21,w22;
                if(ai==front){
                    w00=cs*tire;  w01=ss*sr*R; w02=ss*cr*R;
                    w10=0.f;      w11=cr*R;    w12=-sr*R;
                    w20=-ss*tire; w21=cs*sr*R; w22=cs*cr*R;
                }else{
                    w00=tire; w01=0.f;  w02=0.f;
                    w10=0.f;  w11=cr*R; w12=-sr*R;
                    w20=0.f;  w21=sr*R; w22=cr*R;
                }
                const float r00=p00*w00+p01*w10+p02*w20, r01=p00*w01+p01*w11+p02*w21, r02=p00*w02+p01*w12+p02*w22;
                const float r10=p10*w00+p11*w10+p12*w20, r11=p10*w01+p11*w11+p12*w21, r12=p10*w02+p11*w12+p12*w22;
                const float r20=p20*w00+p21*w10+p22*w20, r21=p20*w01+p21*w11+p22*w21, r22=p20*w02+p21*w12+p22*w22;
                for(int side=-1;side<=1;side+=2){
                    if(written>=total)break;
                    const float lx=side*track;
                    dest[0]=r00; dest[1]=r01; dest[2]=r02; dest[3]=p00*lx+p01*R+p02*za+px;
                    dest[4]=r10; dest[5]=r11; dest[6]=r12; dest[7]=p10*lx+p11*R+p12*za+py;
                    dest[8]=r20; dest[9]=r21; dest[10]=r22; dest[11]=p20*lx+p21*R+p22*za+pz;
                    dest[12]=1.f; dest[13]=1.f; dest[14]=1.f; dest[15]=1.f;
                    dest+=16; written++;
                }
            }
        }
        if(written<total){
            memset(dest,0,size_t(total-written)*16*sizeof(float));
        }
    }
    // MultiMesh has one engine culling volume for the entire batch. Compact
    // its visible rows, preserving source order, colour and fade together.
    // For small/medium batches (n<=96), perform O(1) world-AABB frustum and
    // directional shadow-range culling on full_bounds. For large shadow-casting
    // batches (n>96), split directional shadows into a companion SHADOWS_ONLY
    // MultiMesh containing only instances within directional_shadow_max_distance.
    struct PackResult { bool main_vis=false; bool shadow_vis=false; bool split=false; };
    PackResult small_vis(const Batch &b,const Transform3D &world,const Basis &absolute,bool cast,bool shadow_only,int n){
        PackResult res;
        if(b.visible<=0){culled+=n;return res;}
        const Vector3 wc=world.xform(b.full_bounds.get_center());
        const Vector3 wh=absolute.xform(b.full_bounds.size*.5f);
        if(shadow_only){
            res.main_vis=view.in_shadow(wc,wh,0.f);
            if(res.main_vis)drawn+=b.visible;else culled+=n;
            return res;
        }
        const bool in_view=view.visible(wc,wh,false,0.f);
        const bool in_sh=cast&&view.in_shadow(wc,wh,0.f);
        if(!in_view&&!in_sh){culled+=n;return res;}
        drawn+=b.visible;culled+=n-b.visible;
        res.main_vis=true;
        if(cast&&!in_sh)res.split=true; // O(1) disable shadow casting beyond shadow range
        return res;
    }
    // Slots in both lists are ascending. A guard-band upload is reusable
    // if all strictly visible slots are already in it. Once we have found
    // one such slot, only a missing slot can affect that decision.
    struct Coverage {
        const std::vector<int> &slots;
        bool covered;
        bool any=false;
        size_t cursor=0;
        template<class Test>
        void include(int i,Test strict){
            if(!covered)return;
            while(cursor<slots.size()&&slots[cursor]<i)cursor++;
            const bool present=cursor<slots.size()&&slots[cursor]==i;
            if((!present||!any)&&strict()){
                any=true;
                covered=present;
            }
        }
    };
    static bool instance_bounds(const float *p,const Vector3 &center,const Vector3 &half,
                                Vector3 &c,Vector3 &h){
        if(!p[0]&&!p[1]&&!p[2]&&!p[4]&&!p[5]&&!p[6]&&!p[8]&&!p[9]&&!p[10])return false;
        for(int j=0;j<3;j++,p+=4){
            const Vector3 row(p[0],p[1],p[2]);
            c[j]=row.dot(center)+p[3];h[j]=row.abs().dot(half);
        }
        return true;
    }
    PackResult pack(Batch &b,const Surface &mesh,const float *matrix,int bits){
        PackResult res;
        const int n=int(b.source.size()/16);
        const bool cast=(bits&1)!=0;
        const bool shadow_only=(bits&4)!=0;
        const bool filter=n>96&&!shadow_only;
        const bool split_shadow=cast&&!shadow_only&&filter;
        res.split=split_shadow;
        const auto world=world_transform(matrix);
        Basis absolute=world.basis;
        for(int j=0;j<3;j++)absolute[j]=absolute[j].abs();
        if(!filter&&!b.changed&&b.bounds_valid&&b.local==mesh.local&&b.visible>=0){
            return small_vis(b,world,absolute,cast,shadow_only,n);
        }
        const auto center=mesh.local.get_center(),half=mesh.local.size*.5f;
        const bool need_full=!b.bounds_valid||b.local!=mesh.local;
        AABB full, sh_bounds;
        bool has_any=false, has_sh=false;
        slots.clear();
        shadow_slots_tmp.clear();
        // Uploads invalidate bounds_valid. Changed local mesh bounds are
        // covered by need_full. Only cache batches reused across frames.
        const bool cache=filter&&!need_full&&!b.changed;
        Coverage main{b.slots,cache&&b.visible>0};
        Coverage shadow{b.shadow_slots,split_shadow&&!b.shadow_changed&&!need_full&&b.shadow_visible>0};
        const size_t old_n=b.slots.size();
        auto extend_shadow=[&](const Vector3 &c,const Vector3 &h){
            if(!has_sh){sh_bounds=AABB(c-h,h*2.f);has_sh=true;}
            else{sh_bounds.expand_to(c-h);sh_bounds.expand_to(c+h);}
        };
        const bool main_cast=cast&&!split_shadow;
        if(cache){
            const Vector3 fwc=world.xform(b.full_bounds.get_center());
            const Vector3 fwh=absolute.xform(b.full_bounds.size*.5f);
            const bool f_vis=view.visible(fwc,fwh,main_cast,14.f);
            const bool f_sh=split_shadow&&view.in_shadow(fwc,fwh,6.f);
            if(!f_vis&&!f_sh){culled+=n;return res;}
        }
        if(!cache)b.boxes.clear();
        const bool reuse=cache&&b.boxes.size()==size_t(n)&&!memcmp(matrix,b.box_transform,sizeof(b.box_transform));
        if(cache&&!reuse){
            memcpy(b.box_transform,matrix,sizeof(b.box_transform));
            b.boxes.resize(n);
        }
        const bool need_main_pack=filter||b.changed||need_full||b.visible<0;
        for(int i=0;i<n;i++){
            Vector3 c,h,wc,wh;
            if(reuse){
                const auto &box=b.boxes[i];
                if(box.half.x<0)continue;
                wc=box.center;wh=box.half;
            }else{
                if(!instance_bounds(b.source.data()+16*i,center,half,c,h)){
                    if(cache)b.boxes[i].half.x=-1;
                    continue;
                }
                if(need_full){
                    if(!has_any){full=AABB(c-h,h*2.f);has_any=true;}
                    else{full.expand_to(c-h);full.expand_to(c+h);}
                }
                if(filter){wc=world.xform(c);wh=absolute.xform(h);}
                if(cache)b.boxes[i]={wc,wh};
            }
            if(split_shadow&&view.in_shadow(wc,wh,6.f)){
                shadow_slots_tmp.push_back(i);
                if(!cache)extend_shadow(c,h);
                shadow.include(i,[&]{return view.in_shadow(wc,wh);});
            }
            if(filter){
                if(!view.visible(wc,wh,main_cast,14.f))continue;
                slots.push_back(i);
                main.include(i,[&]{return view.visible(wc,wh,main_cast);});
            }else if(need_main_pack){
                slots.push_back(i);
            }
        }
        if(need_full){
            b.full_bounds=has_any?full:AABB();
            b.bounds_valid=true;
            if(has_any&&(!b.aabb_valid||!b.aabb_cover.encloses(b.full_bounds))){
                b.aabb_cover=b.full_bounds.grow(24.f);
                b.aabb_valid=true;
                b.mm->set_custom_aabb(b.aabb_cover);
            }
        }
        // Pack shadow-only MultiMesh when split_shadow is active.
        if(split_shadow){
            if(shadow_slots_tmp.empty()){
                res.shadow_vis=false;
            }else if(shadow.covered&&shadow.slots.size()<=shadow_slots_tmp.size()+32){
                res.shadow_vis=shadow.any;
            }else{
                const int sh_used=int(shadow_slots_tmp.size());
                if(!sh_used){
                    b.shadow_changed=false;b.shadow_slots.clear();b.shadow_visible=0;
                    res.shadow_vis=false;
                }else{
                    if(b.shadow_mm.is_null()){
                        b.shadow_mm.instantiate();
                        b.shadow_mm->set_transform_format(MultiMesh::TRANSFORM_3D);
                        b.shadow_mm->set_use_colors(true);
                    }
                    if(b.shadow_mesh!=b.mesh){
                        b.shadow_mesh=b.mesh;
                        b.shadow_mm->set_mesh(mesh.mesh);
                    }
                    if(b.shadow_changed||shadow_slots_tmp!=b.shadow_slots||b.local!=mesh.local){
                        b.shadow_changed=false;b.shadow_slots.swap(shadow_slots_tmp);
                        if(b.shadow_cap<sh_used){
                            b.shadow_cap=sh_used+(sh_used>8?sh_used/4:0);b.shadow_visible=-1;
                            b.shadow_mm->set_instance_count(b.shadow_cap);
                            b.shadow_values.resize(b.shadow_cap*16);
                        }
                        auto *sout=b.shadow_values.ptrw();
                        if(sh_used==n)memcpy(sout,b.source.data(),sh_used*16*sizeof(float));
                        else for(int i=0;i<sh_used;i++)memcpy(sout+i*16,b.source.data()+b.shadow_slots[i]*16,16*sizeof(float));
                        b.shadow_mm->set_buffer(b.shadow_values);
                        if(b.shadow_visible!=sh_used){b.shadow_mm->set_visible_instance_count(sh_used);b.shadow_visible=sh_used;}
                        // A stable shadow buffer needs no new local bounds.
                        if(cache)for(int j:b.shadow_slots){
                            Vector3 c,h;
                            if(instance_bounds(b.source.data()+16*j,center,half,c,h))extend_shadow(c,h);
                        }
                        if(has_sh&&(!b.shadow_aabb_valid||!b.shadow_aabb.encloses(sh_bounds))){
                            b.shadow_aabb=sh_bounds.grow(8.f);
                            b.shadow_aabb_valid=true;
                            b.shadow_mm->set_custom_aabb(b.shadow_aabb);
                        }
                    }
                    res.shadow_vis=true;
                }
            }
        }
        // Pack main MultiMesh.
        if(!need_main_pack){
            drawn+=b.visible;culled+=n-b.visible;
            res.main_vis=b.visible>0;
            return res;
        }
        if(filter&&slots.empty()){
            culled+=n;
            res.main_vis=false;
            return res;
        }
        // If every strictly-visible instance is already resident in the previous
        // 14m guard-band SSBO, skip memcpy & Vulkan set_buffer() completely!
        if(main.covered&&old_n<=slots.size()+64){
            if(!main.any){culled+=n;res.main_vis=false;return res;}
            drawn+=int(old_n);culled+=n-int(old_n);
            res.main_vis=true;
            return res;
        }
        const int used=int(slots.size());
        drawn+=used;culled+=n-used;
        if(!used){
            b.changed=false;b.local=mesh.local;b.slots.clear();b.visible=0;
            res.main_vis=false;
            return res;
        }
        if(!b.changed&&slots==b.slots&&b.local==mesh.local){
            if(!filter)return small_vis(b,world,absolute,cast,shadow_only,n);
            res.main_vis=true;return res;
        }
        b.changed=false;b.local=mesh.local;b.slots.swap(slots);
        if(b.capacity<used){
            b.capacity=used+(used>8?used/5:0);b.visible=-1;
            b.mm->set_instance_count(b.capacity);b.values.resize(b.capacity*16);
        }
        auto *out=b.values.ptrw();
        if(used==n)memcpy(out,b.source.data(),used*16*sizeof(float));
        else for(int i=0;i<used;i++)memcpy(out+i*16,b.source.data()+b.slots[i]*16,16*sizeof(float));
        b.mm->set_buffer(b.values);
        if(b.visible!=used){b.mm->set_visible_instance_count(used);b.visible=used;}
        if(!filter){
            // Undo drawn/culled counted above since small_vis accounts for them.
            drawn-=used;culled-=n-used;
            return small_vis(b,world,absolute,cast,shadow_only,n);
        }
        res.main_vis=true;
        return res;
    }
    void submit(const Args &a){
        const int size=a.num(2);
        if(size<0||size%20||!a.copy(1,queue,size)||size>queue.size()||!a.copy(3,planes,31)||planes.size()!=31)return;
        view.read(planes.data());drawn=culled=skinned=0;
        epoch++;active.clear();
        for(int k=0;k<size;k+=20){
            const float *r=queue.data()+k;
            const int id=int(r[0]),gid=int(r[1]),mid=int(r[2]),bits=int(r[3]);
            auto ma=paints.find(mid);auto gi=meshes.find(gid);
            if(ma==paints.end()||gi==meshes.end())continue;
            auto &mat=ma->second;
            RID base;
            PackResult pr;
            bool is_batch=(bits&2)!=0;
            if(is_batch){
                auto bi=batches.find(id);if(bi==batches.end())continue;
                pr=pack(bi->second,gi->second,r+4,bits);
                if(!pr.main_vis&&!pr.shadow_vis)continue;
                base=bi->second.mm->get_rid();
            }else{
                pr.main_vis=true;
                base=gi->second.mesh->get_rid();
            }
            auto &e=items[id];
            const auto &material=mat.material;
            const bool xform_dirty=!e.seen||memcmp(e.last,r+4,sizeof(e.last));
            Transform3D xform;
            if(xform_dirty){
                xform=world_transform(r+4);
                if(!xform.is_finite())continue;
                memcpy(e.last,r+4,sizeof(e.last));
            }
            if(pr.main_vis){
                const int eff_bits=pr.split?(bits&~1):bits;
                if(!e.rid.is_valid()){
                    e.rid=rs->instance_create2(base,world);e.base=base;
                    if(e.skeleton.is_valid())rs->instance_attach_skeleton(e.rid,e.skeleton);
                    rs->instance_set_transform(e.rid,xform_dirty?xform:world_transform(r+4));
                }else{
                    if(e.base!=base){rs->instance_set_base(e.rid,base);e.base=base;}
                    if(e.main_seen<epoch-1)rs->instance_set_visible(e.rid,true);
                    if(xform_dirty)rs->instance_set_transform(e.rid,xform);
                }
                if(e.skeleton.is_valid())skinned++;
                if(e.material!=material){
                    rs->instance_geometry_set_material_override(e.rid,material->get_rid());
                    e.material=material;
                }
                if(e.bits!=eff_bits){
                    rs->instance_geometry_set_cast_shadows_setting(e.rid,(eff_bits&4)?RS::SHADOW_CASTING_SETTING_SHADOWS_ONLY:
                        (eff_bits&1)?RS::SHADOW_CASTING_SETTING_ON:RS::SHADOW_CASTING_SETTING_OFF);
                    e.bits=eff_bits;
                }
                e.main_seen=epoch;
            }else if(e.rid.is_valid()&&e.main_seen==epoch-1){
                rs->instance_set_visible(e.rid,false);
            }
            if(pr.shadow_vis){
                auto &bi=batches.at(id);
                RID sbase=bi.shadow_mm->get_rid();
                if(!e.shadow_rid.is_valid()){
                    e.shadow_rid=rs->instance_create2(sbase,world);e.shadow_base=sbase;
                    rs->instance_geometry_set_cast_shadows_setting(e.shadow_rid,RS::SHADOW_CASTING_SETTING_SHADOWS_ONLY);
                    rs->instance_set_transform(e.shadow_rid,xform_dirty?xform:world_transform(r+4));
                }else{
                    if(e.shadow_base!=sbase){rs->instance_set_base(e.shadow_rid,sbase);e.shadow_base=sbase;}
                    if(e.shadow_seen<epoch-1)rs->instance_set_visible(e.shadow_rid,true);
                    if(xform_dirty)rs->instance_set_transform(e.shadow_rid,xform);
                }
                if(e.shadow_mat!=material){
                    rs->instance_geometry_set_material_override(e.shadow_rid,material->get_rid());
                    e.shadow_mat=material;
                }
                e.shadow_seen=epoch;
            }else if(e.shadow_rid.is_valid()&&e.shadow_seen==epoch-1){
                rs->instance_set_visible(e.shadow_rid,false);
            }
            e.seen=epoch;active.push_back(id);
        }
        for(int id:previous){
            auto &e=items.at(id);
            if(e.seen!=epoch){
                if(e.rid.is_valid()&&e.main_seen==epoch-1)rs->instance_set_visible(e.rid,false);
                if(e.shadow_rid.is_valid()&&e.shadow_seen==epoch-1)rs->instance_set_visible(e.shadow_rid,false);
            }
        }
        active.swap(previous);
    }
    // The old visible list is consumed by submit before these handles are retired.
    // IDs are per resource kind, just like the upload operations (1 through 4).
    void retire(const Args &a){
        if(!a.copy(1,wide))return;
        for(size_t i=0;i+1<wide.size();i+=2){
            const int id=wide[i+1];
            switch(wide[i]){
                case 1:meshes.erase(id);break;
                case 2:paints.erase(id);break;
                case 3:images.erase(id);break;
                case 4:{
                    auto it=items.find(id);
                    if(it!=items.end()){release(it->second);items.erase(it);}
                    batches.erase(id);
                    break;
                }
            }
        }
    }
};
} // namespace

class TideRuntime:public Node3D {
    GDCLASS(TideRuntime,Node3D);
    std::unique_ptr<Scene> backend;
    String problem;
    std::atomic<int> progress{0};
    std::thread loader;
    std::atomic<bool> audio_running{false};
    std::thread audio_thread;
#ifndef TIDE_PORTABLE
    CapturedMouse mouse;
#endif
    bool dispatch(const Args &a){
        Scene &scene=*backend;
        switch(int(a.num(0))){
            case 1:scene.surface(a);break;
            case 2:scene.paint(a);break;
            case 3:scene.texture(a);break;
            case 4:scene.batch(a);break;
            case 5:scene.submit(a);break;
            case 6:scene.sound.play(a);break;
            case 7:scene.sound.mix(a);break;
            case 8:{
                const int pct=int(a.num(1));
                scene.checkpoint(pct);
                progress.store(std::clamp(pct,1,99));
                break;
            }
            case 10:scene.pose(a);break;
            case 11:return scene.patch(a,false);
            case 12:scene.patch(a,true);break;
            case 13:scene.batch_trs(a);break;
            case 14:scene.batch_wheels(a);break;
            case 15:scene.retire(a);break;
        }
        return true;
    }
#ifdef TIDE_PORTABLE
    DesktopHost host;
    String response(){
        return host.receive(problem,[this](const Args &args){return dispatch(args);});
    }
#else
    JSGlobalContextRef ctx=nullptr;
    JSObjectRef global()const{return JSContextGetGlobalObject(ctx);}
    static TideRuntime *get(JSContextRef context){
        return static_cast<TideRuntime*>(JSObjectGetPrivate(JSContextGetGlobalObject(context)));
    }
    static JSValueRef ink(JSContextRef c,JSObjectRef,JSObjectRef,size_t n,const JSValueRef *argv,JSValueRef*){
        auto *self=get(c);
        return JSValueMakeNumber(c,self&&self->backend?self->backend->painter.paint({c,n,argv}):0);
    }
    static JSValueRef bridge(JSContextRef c,JSObjectRef,JSObjectRef,size_t n,const JSValueRef *argv,JSValueRef*){
        auto *self=get(c);
        if(!self||!self->backend)return JSValueMakeUndefined(c);
        Args a{c,n,argv};
        if(a.num(0)==0)return JSValueMakeNumber(c,now_ms());
        if(a.num(0)==9)UtilityFunctions::print("[Tide] ",as_godot(c,a[1]));
        else if(a.num(0)==11)return JSValueMakeBoolean(c,self->dispatch(a));
        else self->dispatch(a);
        return JSValueMakeUndefined(c);
    }
    void expose(const char *func,JSObjectCallAsFunctionCallback fn){
        JString name(func);
        JSObjectSetProperty(ctx,global(),name,JSObjectMakeFunctionWithCallback(ctx,name,fn),kJSPropertyAttributeReadOnly,nullptr);
    }
    void failure(String file,JSValueRef why){
        problem=file+"   "+as_godot(ctx,why);
        if(JSValueIsObject(ctx,why)){
            auto err=JSValueToObject(ctx,why,nullptr);
            problem+=" @"+as_godot(ctx,prop(ctx,err,"line"))+"\n"+as_godot(ctx,prop(ctx,err,"stack"));
        }
        UtilityFunctions::push_error(problem);
    }
    JSValueRef string(const String &s){return JSValueMakeString(ctx,JString(s));}
    String invoke(const char *name,int argc,const JSValueRef *argv){
        JSValueRef fn=prop(ctx,global(),name);
        if(!JSValueIsObject(ctx,fn)){problem=String("Function missing ")+name;return String();}
        JSValueRef err=nullptr;
        JSValueRef out=JSObjectCallAsFunction(ctx,JSValueToObject(ctx,fn,nullptr),global(),argc,argv,&err);
        if(err){failure(name,err);return String();}
        return as_godot(ctx,out);
    }
#endif
protected:
    static void _bind_methods(){
        ClassDB::bind_method(D_METHOD("boot","preferences","width","height","touch","diagnostics"),&TideRuntime::boot);
        ClassDB::bind_method(D_METHOD("tick","seconds","commands"),&TideRuntime::tick);
        ClassDB::bind_method(D_METHOD("map_data"),&TideRuntime::map_data);
        ClassDB::bind_method(D_METHOD("prepare_world"),&TideRuntime::prepare_world);
        ClassDB::bind_method(D_METHOD("load_progress"),&TideRuntime::load_progress);
        ClassDB::bind_method(D_METHOD("last_error"),&TideRuntime::last_error);
        ClassDB::bind_method(D_METHOD("metrics"),&TideRuntime::metrics);
        ClassDB::bind_method(D_METHOD("start_audio","playback"),&TideRuntime::start_audio);
        ClassDB::bind_method(D_METHOD("stop_audio"),&TideRuntime::stop_audio);
        ClassDB::bind_method(D_METHOD("set_game_input","active"),&TideRuntime::set_game_input);
#ifndef TIDE_PORTABLE
        ClassDB::bind_method(D_METHOD("macos_left_edges","captured"),&TideRuntime::macos_left_edges);
#endif
        ClassDB::bind_method(D_METHOD("shutdown"),&TideRuntime::shutdown);
    }
public:
    String boot(String preferences,int width,int height,bool touch,bool diagnostics){
        shutdown();
        problem=String();
        backend=std::make_unique<Scene>();
        backend->begin(get_world_3d()->get_scenario());
        auto scripts=FileAccess::get_file_as_string("res://runtime/scripts.lst").split("\n",false);
        if(diagnostics){
            const String list="res://tests/harness/scripts.lst";
            if(!FileAccess::file_exists(list)){problem="Missing editor scripts: "+list;return {};}
            scripts.append_array(FileAccess::get_file_as_string(list).split("\n",false));
        }
#ifdef TIDE_PORTABLE
        if(!host.open()){problem="Missing or unusable engine directory for TideRuntime";return {};}
        host.send("boot");
        host.send(String("[")+preferences+","+String::num_int64(width)+","+String::num_int64(height)+
            (touch?",true,":",false,")+String::num_int64(scripts.size())+"]");
#else
        @autoreleasepool{
            auto cls=kJSClassDefinitionEmpty;
            cls.className="TideGame";
            JSClassRef root=JSClassCreate(&cls);
            ctx=JSGlobalContextCreate(root);
            JSClassRelease(root);
            JSObjectSetPrivate(global(),this);
            expose("__bridge",bridge);expose("__ink",ink);
#endif
            for(int i=0;i<scripts.size();i++){
                String path="res://"+scripts[i].strip_edges();
                String code=FileAccess::get_file_as_string(path);
                if(code.is_empty()){problem="Missing game source "+path;return String();}
#ifdef TIDE_PORTABLE
                host.send(path);host.send(code);
#else
                JSValueRef err=nullptr;
                JSEvaluateScript(ctx,JString(code),nullptr,JString(path),1,&err);
                if(err){failure(path,err);return String();}
                if(i==0){
                    auto states=JSValueMakeFromJSONString(ctx,JString(preferences));
                    auto tide=JSValueToObject(ctx,prop(ctx,global(),"Tide"),nullptr);
                    if(states&&JSValueIsObject(ctx,states))JSObjectSetProperty(ctx,tide,JString("prefs"),states,0,nullptr);
                    JSObjectSetProperty(ctx,tide,JString("mobile"),JSValueMakeBoolean(ctx,touch),0,nullptr);
                    JSObjectSetProperty(ctx,global(),JString("innerWidth"),JSValueMakeNumber(ctx,width),0,nullptr);
                    JSObjectSetProperty(ctx,global(),JString("innerHeight"),JSValueMakeNumber(ctx,height),0,nullptr);
                }
#endif
            }
#ifdef TIDE_PORTABLE
        return response();
#else
            return invoke("tideBoot",0,nullptr);
        }
#endif
    }
    // World authoring uses only the CPU scene graph and texture painters.
    // During the build the worker exclusively owns the VM. The main thread
    // continues drawing the menu and queues actions until the release fence.
    void prepare_world(){
        if(!backend||!problem.is_empty()||loader.joinable()||progress.load()>0)return;
        progress.store(1);
        loader=std::thread([this](){
#ifdef TIDE_PORTABLE
            backend->checkpoint(1);
            host.send("prepare");response();
#else
            @autoreleasepool{
                pthread_set_qos_class_self_np(QOS_CLASS_USER_INITIATED,0);
                backend->checkpoint(1);
                invoke("tidePrepare",0,nullptr);
            }
#endif
            backend->checkpoint(100);
            progress.store(100,std::memory_order_release);
        });
    }
    int load_progress(){
        int pct=progress.load(std::memory_order_acquire);
        if(pct==100&&loader.joinable())loader.join();
        return pct;
    }
    String tick(double seconds,String commands){
        if(loader.joinable())loader.join();
        if(!backend||!problem.is_empty())return String();
#ifdef TIDE_PORTABLE
        host.send("tick");host.send(String::num(seconds,9));host.send(commands);
        return response();
#else
        @autoreleasepool{
            JSValueRef args[]={JSValueMakeNumber(ctx,seconds),string(commands)};
            return invoke("tideTick",2,args);
        }
#endif
    }
    String map_data(){
        if(!backend||!problem.is_empty()||loader.joinable())return {};
#ifdef TIDE_PORTABLE
        host.send("map");return response();
#else
        @autoreleasepool{return invoke("tideMap",0,nullptr);}
#endif
    }
    String last_error()const{return problem;}
    Dictionary metrics()const{return backend?backend->metrics():Dictionary();}
    void start_audio(Ref<AudioStreamGeneratorPlayback> playback){
        stop_audio();
        if(!backend||playback.is_null())return;
        // Never wait for a render frame, or for the world loader, to feed the
        // generator. Only this thread writes to the playback's ring buffer.
        audio_running=true;
        audio_thread=std::thread([this,playback,mixer=&backend->sound](){
#ifndef TIDE_PORTABLE
            pthread_set_qos_class_self_np(QOS_CLASS_USER_INITIATED,0);
#endif
            constexpr int frames=256; // 8 ms at 32 kHz
            PackedVector2Array block;
            block.resize(frames);
            while(audio_running.load(std::memory_order_relaxed)){
                if(playback->get_frames_available()>=frames){
                    mixer->generate(reinterpret_cast<float*>(block.ptrw()),frames);
                    playback->push_buffer(block);
                }else{
                    std::this_thread::sleep_for(std::chrono::milliseconds(3));
                }
            }
        });
    }
    void stop_audio(){
        audio_running=false;
        if(audio_thread.joinable())audio_thread.join();
    }
#ifndef TIDE_PORTABLE
    int macos_left_edges(bool captured){return mouse.poll(captured);}
#endif
    void set_game_input(bool active){
#ifndef TIDE_PORTABLE
        if(!active)mouse.stop();
        set_macos_game_input(active);
#else
        (void)active;
#endif
    }
    void shutdown(){
#ifndef TIDE_PORTABLE
        mouse.stop();
#endif
        stop_audio();
        if(loader.joinable())loader.join();
        progress.store(0);
#ifdef TIDE_PORTABLE
        host.close();
#else
        if(ctx){
            JSObjectSetPrivate(global(),nullptr);
            JSGlobalContextRelease(ctx);
            ctx=nullptr;
        }
#endif
        backend.reset();
    }
    ~TideRuntime(){shutdown();}
};
void register_game(ModuleInitializationLevel level){
    if(level!=MODULE_INITIALIZATION_LEVEL_SCENE)return;
#if defined(_WIN32) && defined(__MINGW32__)
    // Zig/MinGW may omit the inline godot-cpp registration constructors.
    // Register the classes the desktop boundary receives from the engine.
    using namespace godot::internal;
    EngineClassRegistration<World3D>::callback();
    EngineClassRegistration<FileAccess>::callback();
    EngineClassRegistration<OS>::callback();
    EngineClassRegistration<ProjectSettings>::callback();
    EngineClassRegistration<RenderingServer>::callback();
    EngineClassRegistration<Image>::callback();
    EngineClassRegistration<ImageTexture>::callback();
    EngineClassRegistration<AudioStreamGeneratorPlayback>::callback();
#endif
    ClassDB::register_class<TideRuntime>();
}
void unregister_game(ModuleInitializationLevel){}
} // namespace tide
extern "C" GDExtensionBool GDE_EXPORT tide_init(GDExtensionInterfaceGetProcAddress get_proc_address,
    GDExtensionClassLibraryPtr library,GDExtensionInitialization *init){
    GDExtensionBinding::InitObject binding(get_proc_address,library,init);
    binding.register_initializer(tide::register_game);
    binding.register_terminator(tide::unregister_game);
    binding.set_minimum_library_initialization_level(MODULE_INITIALIZATION_LEVEL_SCENE);
    return binding.init();
}

