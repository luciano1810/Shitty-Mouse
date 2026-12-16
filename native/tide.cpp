// Godot rendering backend for the Tide Bay procedural scene.
#ifndef TIDE_PORTABLE
#import <Foundation/Foundation.h>
#include <pthread/qos.h>
#endif
#include "bridge.h"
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
Transform3D world_transform(const float *p){
    return Transform3D(Basis(Vector3(p[0],p[1],p[2]), Vector3(p[4],p[5],p[6]), Vector3(p[8],p[9],p[10])),Vector3(p[12],p[13],p[14]));
}
struct Entry { int seen=0; };
struct Surface:Entry {
    Ref<ArrayMesh> mesh;
    AABB local;
    int vertices=0;
    bool dynamic=false,custom_bounds=false;
};
struct Atlas:Entry { Ref<ImageTexture> tex; bool mip=false; };
struct Paint:Entry { Ref<ShaderMaterial> material; int flags=-1,images[3]={}; float last[40]={}; };
struct Batch:Entry {
    Ref<MultiMesh> mm;
    int capacity=0,mesh=0,visible=-1;
    bool changed=true;
    AABB local;
    std::vector<float> source;
    std::vector<int> slots;
    PackedFloat32Array values;
};
struct Item:Entry {
    RID rid,base,material,skeleton;
    int bits=-1,joints=0;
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
    bool visible(const Vector3 &c,const Vector3 &half,bool cast)const{
        float length=-1.f;
        for(int j=0;j<6;j++){
            const float gap=normal[j].dot(c)+d[j]+extent[j].dot(half);
            if(gap>=0)continue;
            if(!cast||shadow[j]<=0)return false;
            if(length<0){
                length=std::clamp((c.y+half.y+3.f)/std::max(.05f,light.y),0.f,150.f);
                const float limit=reach+length+half.x+half.y+half.z;
                if(c.distance_squared_to(camera)>limit*limit)return false;
            }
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
    std::vector<int> previous,active,slots;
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
        if(item.skeleton.is_valid())rs->free_rid(item.skeleton);
    }
    template<class T> void purge(Table<T> &entries){
        for(auto it=entries.begin();it!=entries.end();){
            if(epoch-it->second.seen>330){
                if constexpr(std::is_same_v<T,Item>)release(it->second);
                it=entries.erase(it);
            }else ++it;
        }
    }
    Ref<Shader> shader(int key){
        auto &s=shaders[key];
        if(s.is_valid())return s;
        const int flags=key&255,spec=key>>8;
        s.instantiate();
        String pre="shader_type spatial;\nrender_mode diffuse_burley, specular_schlick_ggx, ";
        pre+=flags&4?"cull_disabled":"cull_back";
        if(flags&1)pre+=flags&2?", blend_add, depth_draw_never":", blend_mix, depth_draw_never";
        if(flags&8)pre+=", depth_test_disabled";
        pre+=";\n#define TIDE_SHADER_V2\n";
        if(flags&1)pre+="#define TIDE_ALPHA\n";
        if(flags&16)pre+="#define TIDE_CUT\n";
        if(flags&4)pre+="#define TIDE_TWO_SIDED\n";
        if(flags&32)pre+="#define TIDE_DISCARD\n";
        if(flags&64)pre+="#define TIDE_COAT\n";
        if(flags&128)pre+="#define TIDE_RIM\n";
        // Specialise on the surface family so the GPU compiler drops the
        // other families' branches and their register pressure.
        if(spec)pre+="#define TIDE_FAMILY "+String::num_int64(spec-1)+"\n";
        if(spec==25)pre+="#define TIDE_MIXED\n";
        s->set_code(pre+source);
        return s;
    }
    // Family codes 0-24 come from the material's finish. Also strip discard,
    // clearcoat and rim outputs from variants where they are identically zero
    // so opaque meshes retain hardware Early-Z/HSR and vertex-only shadow passes.
    static int specialise(int flags,const float *u){
        const float family=u[11];
        const int f=int(std::lround(family));
        const bool known=f>=0&&f<=24&&float(f)==family;
        const bool unlit=u[16]>.5f;
        const bool discard=u[10]>0.f||u[38]>.5f||!known||f==15||f==19;
        const bool coat=!unlit&&(!known||f==2||f==3||f==4||f==8||f==13||f==22||f==24);
        const bool rim=!unlit&&(!known||f==5||f==6||f==10||f==21||f==24);
        const int low=(flags&31)|(discard?32:0)|(coat?64:0)|(rim?128:0);
        return known?low|((f+1)<<8):low;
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
        if(from<0||len<(mode?2:3)||!a.copy(3,positions))return;
        const int n=positions.size()/3;
        if(!n)return;
        const bool has_normal=a.copy(4,normals)&&normals.size()==positions.size();
        const bool has_color=a.copy(5,rgb)&&rgb.size()==positions.size();
        const bool has_uv=a.copy(6,uv)&&uv.size()==n*2;
        if(index_bytes==2){if(!a.copy(7,narrow,size_t(from)+len)||from+len>narrow.size())return;}
        else if(index_bytes==4){if(!a.copy(7,wide,size_t(from)+len)||from+len>wide.size())return;}
        else if(from+len>n)return;
        Array arrays;arrays.resize(Mesh::ARRAY_MAX);
        PackedVector3Array vert;vert.resize(n);
        memcpy(vert.ptrw(),positions.data(),sizeof(float)*n*3);
        arrays[Mesh::ARRAY_VERTEX]=vert;
        if(has_normal){
            PackedVector3Array nor;nor.resize(n);
            memcpy(nor.ptrw(),normals.data(),sizeof(float)*n*3);
            arrays[Mesh::ARRAY_NORMAL]=nor;
        }
        if(has_uv){
            PackedVector2Array coord;coord.resize(n);
            memcpy(coord.ptrw(),uv.data(),sizeof(float)*n*2);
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
        auto &e=meshes[id];e.seen=epoch;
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
    bool patch(const Args &a){
        auto it=meshes.find(int(a.num(1)));
        if(it==meshes.end()||!it->second.dynamic)return false;
        auto &e=it->second;const int n=e.vertices;
        const bool xyz=a.copy(2,positions),cols=a.copy(3,rgb),coords=a.copy(4,uv);
        if(!xyz&&!cols&&!coords)return false;
        const BitField<RS::ArrayFormat> format(int64_t(e.mesh->surface_get_format(0)));
        if(format.has_flag(RS::ARRAY_FLAG_COMPRESS_ATTRIBUTES))return false;
        if(xyz&&(positions.size()!=n*3||rs->mesh_surface_get_format_vertex_stride(format,n)!=12))return false;
        if(cols||coords){
            const unsigned stride=rs->mesh_surface_get_format_attribute_stride(format,n);
            const unsigned offset=cols?rs->mesh_surface_get_format_offset(format,n,Mesh::ARRAY_COLOR):0;
            const unsigned tex=coords?rs->mesh_surface_get_format_offset(format,n,Mesh::ARRAY_TEX_UV):0;
            if(stride!=(cols?4:0)+(coords?8:0)||(cols&&(rgb.size()!=n*3||offset+4>stride))||
               (coords&&(uv.size()!=n*2||tex+8>stride)))return false;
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
        if(xyz){
            PackedByteArray bytes;bytes.resize(12*n);memcpy(bytes.ptrw(),positions.data(),12*n);
            e.mesh->surface_update_vertex_region(0,0,bytes);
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
        PackedByteArray data;data.resize(4*w*h);
        auto *p=data.ptrw();
#ifndef TIDE_PORTABLE
        if(ink>0){
            if(!painter.rgba(ink,p,w,h,flip))return;
        }else
#endif
        {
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
        auto img=Image::create_from_data(w,h,false,Image::FORMAT_RGBA8,data);
        const bool mip=(ink>0||a.num(7)>0)&&w*h>=1024;
        if(mip)img->generate_mipmaps();
        auto &e=images[id];e.seen=epoch;
        if(e.tex.is_null())e.tex=ImageTexture::create_from_image(img);
        else if(e.tex->get_width()!=w||e.tex->get_height()!=h||e.mip!=mip)e.tex->set_image(img);
        else e.tex->update(img);
        e.mip=mip;
    }
    void paint(const Args &a){
        const int id=a.num(1),flags=a.num(2);
        if(!a.copy(3,params)||params.size()<40)return;
        const int key=specialise(flags,params.data());
        auto &e=paints[id];
        const bool fresh=key!=e.flags||epoch-e.seen>290;
        e.seen=epoch;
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
        if((flags&16)&&a.copy(4,holes)){
            PackedVector4Array info;info.resize(64);
            memcpy(info.ptrw(),holes.data(),std::min<size_t>(holes.size(),256)*sizeof(float));
            m->set_shader_parameter("apertures",info);
        }
    }
    void batch(const Args &a){
        const int id=a.num(1),gid=a.num(2),n=a.num(3),stride=a.num(6);
        if(n<1||n>1000000||!a.copy(4,matrices,n*16)||matrices.size()<n*16)return;
        const bool rgb=(stride==3||stride==4)&&a.copy(5,colors,n*stride)&&colors.size()>=n*stride;
        const bool faded=a.copy(7,fades,n)&&fades.size()>=n;
        auto mi=meshes.find(gid);if(mi==meshes.end())return;
        auto &b=batches[id];b.seen=epoch;
        if(b.mm.is_null()){
            b.mm.instantiate();
            b.mm->set_transform_format(MultiMesh::TRANSFORM_3D);b.mm->set_use_colors(true);
        }
        if(b.mesh!=gid){
            b.mesh=gid;
            b.mm->set_mesh(mi->second.mesh);
        }
        b.source.resize(n*16);b.changed=true;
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
    // MultiMesh has one engine culling volume for the entire batch. Compact
    // its visible rows, preserving source order, colour and fade together.
    // The original rows stay intact for simulation, picking and the next turn.
    bool pack(Batch &b,const Surface &mesh,const float *matrix,int bits){
        const int n=int(b.source.size()/16);
        const auto center=mesh.local.get_center(),half=mesh.local.size*.5f;
        const auto world=world_transform(matrix);
        Basis absolute=world.basis;
        for(int j=0;j<3;j++)absolute[j]=absolute[j].abs();
        slots.clear();
        AABB bounds;
        const bool filter=n>=8&&!(bits&4);
        for(int i=0;i<n;i++){
            const auto *p=b.source.data()+16*i;
            // Inactive LOD slots collapse to zero scale at the origin.
            if(!p[0]&&!p[1]&&!p[2]&&!p[4]&&!p[5]&&!p[6]&&!p[8]&&!p[9]&&!p[10])continue;
            Vector3 c,h;
            for(int j=0;j<3;j++,p+=4){
                const Vector3 row(p[0],p[1],p[2]);
                c[j]=row.dot(center)+p[3];h[j]=row.abs().dot(half);
            }
            if(filter&&!view.visible(world.xform(c),absolute.xform(h),bits&1))continue;
            if(slots.empty())bounds=AABB(c-h,h*2.f);
            else{bounds.expand_to(c-h);bounds.expand_to(c+h);}
            slots.push_back(i);
        }
        const int used=int(slots.size());
        drawn+=used;culled+=n-used;
        if(!used)return false;
        if(!b.changed&&slots==b.slots&&b.local==mesh.local)return true;
        b.changed=false;b.local=mesh.local;b.slots.swap(slots);
        if(b.capacity<used){
            b.capacity=used+(used>8?used/5:0);b.visible=-1;
            b.mm->set_instance_count(b.capacity);b.values.resize(b.capacity*16);
        }
        auto *out=b.values.ptrw();
        if(used==n)memcpy(out,b.source.data(),used*16*sizeof(float));
        else for(int i=0;i<used;i++)memcpy(out+i*16,b.source.data()+b.slots[i]*16,16*sizeof(float));
        // Supply the bounds we already computed. Otherwise Metal may have to
        // synchronise and read back the storage buffer to rebuild the AABB.
        b.mm->set_custom_aabb(bounds.grow(.04f));
        b.mm->set_buffer(b.values);
        if(b.visible!=used){b.mm->set_visible_instance_count(used);b.visible=used;}
        return true;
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
            if(mat.seen!=epoch){
                mat.seen=epoch;
                for(auto key:mat.images)if(key)images[key].seen=epoch;
            }
            gi->second.seen=epoch;
            RID base;
            if(bits&2){
                auto bi=batches.find(id);if(bi==batches.end())continue;
                bi->second.seen=epoch;
                if(!pack(bi->second,gi->second,r+4,bits))continue;
                base=bi->second.mm->get_rid();
            }else base=gi->second.mesh->get_rid();
            auto &e=items[id];
            if(!e.rid.is_valid()){
                e.rid=rs->instance_create2(base,world);e.base=base;
                if(e.skeleton.is_valid())rs->instance_attach_skeleton(e.rid,e.skeleton);
            }
            else{
                if(e.base!=base){rs->instance_set_base(e.rid,base);e.base=base;}
                if(e.seen<epoch-1)rs->instance_set_visible(e.rid,true);
            }
            if(e.skeleton.is_valid())skinned++;
            RID material=mat.material->get_rid();
            if(e.material!=material){rs->instance_geometry_set_material_override(e.rid,material);e.material=material;}
            if(e.bits!=bits){
                rs->instance_geometry_set_cast_shadows_setting(e.rid,(bits&4)?RS::SHADOW_CASTING_SETTING_SHADOWS_ONLY:
                    (bits&1)?RS::SHADOW_CASTING_SETTING_ON:RS::SHADOW_CASTING_SETTING_OFF);
                e.bits=bits;
            }
            if(!e.seen||memcmp(e.last,r+4,sizeof(e.last))){
                rs->instance_set_transform(e.rid,world_transform(r+4));memcpy(e.last,r+4,sizeof(e.last));
            }
            e.seen=epoch;active.push_back(id);
        }
        for(int id:previous){
            auto &e=items.at(id);
            if(e.seen!=epoch)rs->instance_set_visible(e.rid,false);
        }
        active.swap(previous);
        if(epoch%90==0){purge(items);purge(batches);purge(paints);purge(images);purge(meshes);}
    }
};
} // namespace

class TideRuntime:public Node3D {
    GDCLASS(TideRuntime,Node3D);
    std::unique_ptr<Scene> backend;
    String problem;
    std::atomic<int> progress{0};
    std::thread loader;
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
            case 11:return scene.patch(a);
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
        ClassDB::bind_method(D_METHOD("mix_audio","playback"),&TideRuntime::mix_audio);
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
            for(const String file:{"runtime/rail_inspect.js","runtime/diagnostics.js"})
                if(FileAccess::file_exists("res://"+file))scripts.append(file);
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
    void mix_audio(Ref<AudioStreamGeneratorPlayback> playback){
        if(!backend||playback.is_null())return;
        int n=std::min(8000,playback->get_frames_available());
        if(n<16)return;
        PackedVector2Array audio;
        audio.resize(n);
        backend->sound.generate(reinterpret_cast<float*>(audio.ptrw()),n);
        playback->push_buffer(audio);
    }
    void shutdown(){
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
    if(level==MODULE_INITIALIZATION_LEVEL_SCENE)ClassDB::register_class<TideRuntime>();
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

