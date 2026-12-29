#pragma once
#ifndef TIDE_PORTABLE
#include <JavaScriptCore/JavaScriptCore.h>
#endif
#include <cstdint>
#include <cstdlib>
#include <cstring>
#include <vector>
#include <string>

namespace tide {
#ifdef TIDE_PORTABLE
// Views refer to the current command packet only. A zero length indicates a
// numeric argument. JS sends the precise byte range of each typed array.
struct Args {
    struct Field { double value=0; const uint8_t *data=nullptr; size_t size=0; };
    Field fields[16];
    size_t count=0;
    double num(size_t i,double fallback=0)const{
        return i<count&&!fields[i].size?fields[i].value:fallback;
    }
    size_t bytes(size_t i)const{return i<count?fields[i].size:0;}
    bool copy_bytes(size_t i,void *dest,size_t n)const{
        if(!dest||!n||bytes(i)!=n)return false;
        memcpy(dest,fields[i].data,n);
        return true;
    }
    template<class T> bool copy(size_t i,std::vector<T>& dest,size_t limit=SIZE_MAX)const{
        if(i>=count||!fields[i].size||fields[i].size%sizeof(T)){dest.clear();return false;}
        size_t n=fields[i].size/sizeof(T);
        if(n>limit)n=limit;
        dest.resize(n);
        if(n)memcpy(dest.data(),fields[i].data,n*sizeof(T));
        return true;
    }
};
#else
inline std::string utf(JSContextRef ctx, JSValueRef x) {
    if (!x) return {};
    JSStringRef t=JSValueToStringCopy(ctx,x,nullptr);
    if(!t) return {};
    char local[256];
    const size_t size=JSStringGetMaximumUTF8CStringSize(t);
    char *p=size<=sizeof(local)?local:new char[size];
    size_t n=JSStringGetUTF8CString(t,p,size);
    std::string text(p,n?n-1:0);
    if(p!=local) delete[] p;
    JSStringRelease(t);
    return text;
}
struct Args {
    JSContextRef ctx;
    size_t count;
    const JSValueRef *values;
    JSValueRef operator[](size_t i) const {return i<count?values[i]:nullptr;}
    double num(size_t i, double fallback=0) const {
        return i<count && JSValueIsNumber(ctx,values[i])?JSValueToNumber(ctx,values[i],nullptr):fallback;
    }
    std::string str(size_t i) const {return utf(ctx,(*this)[i]);}
    JSObjectRef obj(size_t i) const {
        if(i>=count||!JSValueIsObject(ctx,values[i]))return nullptr;
        return JSValueToObject(ctx,values[i],nullptr);
    }
    size_t bytes(size_t i) const {
        auto v=obj(i);return v?JSObjectGetTypedArrayByteLength(ctx,v,nullptr):0;
    }
    bool copy_bytes(size_t i,void *dest,size_t n)const{
        auto v=obj(i);
        if(!v||!dest||!n||JSObjectGetTypedArrayByteLength(ctx,v,nullptr)!=n)return false;
        const size_t offset=JSObjectGetTypedArrayByteOffset(ctx,v,nullptr);
        const auto *data=(const uint8_t*)JSObjectGetTypedArrayBytesPtr(ctx,v,nullptr);
        if(!data)return false;
        memcpy(dest,data+offset,n);
        return true;
    }
    // JavaScriptCore only promises validity until the next JS API invocation.
    // Copy a typed view before crossing that boundary.
    template<class T> bool copy(size_t i,std::vector<T>& dest,size_t limit=SIZE_MAX) const {
        auto v=obj(i); if(!v){dest.clear();return false;}
        size_t n=JSObjectGetTypedArrayByteLength(ctx,v,nullptr);
        size_t offset=JSObjectGetTypedArrayByteOffset(ctx,v,nullptr);
        if(!n || n%sizeof(T)){dest.clear();return false;}
        if(n/sizeof(T)>limit)n=limit*sizeof(T);
        dest.resize(n/sizeof(T));
        if(!n)return true;
        auto data=(const uint8_t*)JSObjectGetTypedArrayBytesPtr(ctx,v,nullptr);
        if(!data)return false;
        memcpy(dest.data(),data+offset,n);
        return true;
    }
};
class Raster {
    struct Store;
    Store *store;
public:
    Raster();
    ~Raster();
    double paint(const Args&);
    void stage(int progress);
    int atlas_count() const;
    double atlas_wait_ms() const;
    double atlas_work_ms() const;
    bool rgba(int id, uint8_t *p,int width,int height,bool flip);
    size_t memory() const;
};
void set_macos_game_input(bool active);
#endif
}
