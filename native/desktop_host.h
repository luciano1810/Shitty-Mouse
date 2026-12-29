#pragma once
#include <godot_cpp/classes/os.hpp>
#include <godot_cpp/classes/project_settings.hpp>
#include <godot_cpp/classes/file_access.hpp>
#include "bridge.h"

namespace tide {
// Godot owns the child and both ends are private. One caller at a time:
// the loader until progress reaches 100, then the game thread.
class DesktopHost {
    godot::Ref<godot::FileAccess> io,errors;
    std::vector<uint8_t> packet;
    bool read(uint8_t *dest,size_t n){
        while(n){
            const uint64_t got=io->get_buffer(dest,n);
            if(!got||got>n)return false;
            dest+=got;n-=got;
        }
        return true;
    }
    static bool decode(const uint8_t *&p,const uint8_t *end,Args &a){
        if(end-p<2)return false;
        a.fields[0].value=*p++;
        a.count=1+*p++;
        if(a.count>std::size(a.fields))return false;
        for(size_t j=1;j<a.count;j++){
            auto &f=a.fields[j];
            if(end-p<4)return false;
            uint32_t bytes;
            memcpy(&bytes,p,4);p+=4;
            if(bytes){
                if(size_t(end-p)<bytes)return false;
                f.data=p;f.size=bytes;p+=bytes;
            }else{
                if(end-p<8)return false;
                memcpy(&f.value,p,8);p+=8;
            }
        }
        return true;
    }
public:
    void send(const godot::String &s){
        auto text=s.utf8();
        uint32_t bytes=uint32_t(text.length());
        io->store_buffer(reinterpret_cast<const uint8_t*>(&bytes),4);
        if(bytes)io->store_buffer(reinterpret_cast<const uint8_t*>(text.get_data()),bytes);
    }
    bool open(){
        using namespace godot;
        auto os=OS::get_singleton();
        auto base=os->has_feature("editor")?ProjectSettings::get_singleton()->globalize_path("res://"):os->get_executable_path().get_base_dir();
        auto dir=base.path_join("engine");
        auto node=dir.path_join(os->has_feature("windows")?"node.exe":"node");
        auto host=dir.path_join("desktop.cjs");
        if(!FileAccess::file_exists(node)||!FileAccess::file_exists(host))return false;
        PackedStringArray args;
        args.push_back("--max-old-space-size=4096");
        // The pinned Node 24 runtime otherwise starts major GCs after small
        // increases in resident geometry, even when the JS heap is steady.
        args.push_back("--external-memory-accounted-in-global-limit");
        args.push_back(host);
        auto handles=os->execute_with_pipe(node,args,true);
        if(!handles.has("stdio"))return false;
        io=handles["stdio"];errors=handles["stderr"];
        return io.is_valid();
    }
    template<typename Handle>
    godot::String receive(godot::String &problem,Handle dispatch){
        for(;;){
            uint32_t bytes;
            if(!read(reinterpret_cast<uint8_t*>(&bytes),4)||!bytes||bytes>384u*1024*1024)break;
            // Every byte in the active prefix is overwritten by read().
            // Shrinking between records would zero-fill it again on growth.
            if(packet.size()<bytes)packet.resize(bytes);
            if(!read(packet.data(),bytes))break;
            const auto *p=packet.data(),*end=p+bytes;
            while(p<end){
                Args args;
                if(!decode(p,end,args)){problem="Invalid Tide packet";return {};}
                const int code=int(args.num(0));
                if(code>=254||code==9){
                    const auto &field=args.fields[1];
                    auto text=field.size?godot::String::utf8(reinterpret_cast<const char*>(field.data),field.size):godot::String();
                    if(code==254)return text;
                    if(code==255){problem=text;return {};}
                    godot::UtilityFunctions::print("[Tide] ",text);
                }else{
                    uint8_t ack=dispatch(args)?1:0;
                    if(code==11)io->store_buffer(&ack,1);
                }
            }
        }
        problem="Tide script host stopped. Check the engine directory and native dependencies.";
        if(errors.is_valid() && errors->get_length()>0)problem+="\n"+errors->get_buffer(std::min<uint64_t>(4096,errors->get_length())).get_string_from_utf8();
        return {};
    }
    void close(){
        // Closing stdin also ends a worker that is waiting for a new frame.
        if(io.is_valid()){io->close();io.unref();}
        errors.unref();
    }
};
}
