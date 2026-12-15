#include "sound.h"
#include <algorithm>
#include <cmath>
namespace tide {
int Mixer::active()const{int n=0;for(auto &v:voices)if(v.key)n++;return n;}
void Mixer::play(const Args& a){
    const int id=a.num(1);
    Voice *slot=nullptr;
    for(auto &v:voices){
        if(v.key==id){slot=&v;break;}
        if(!slot&&!v.key)slot=&v;
    }
    if(!slot)return;
    auto &v=*slot;
    int shape=a.num(2);
    if(shape<0){v.key=0;return;}
    const float duration=std::clamp(float(a.num(5)),0.f,15.f);
    const float f0=std::clamp(float(a.num(6)),10.f,14800.f);
    const float f1=std::clamp(float(a.num(7)),10.f,14800.f);
    if(!v.key){
        v=Voice();v.key=id;v.shape=shape;v.bus=std::clamp(int(a.num(3)),0,4);
        v.age=-int(rate*std::clamp(a.num(4),0.,8.));
        v.frames=duration>0?std::max(int(rate*duration),32):0;
        v.attack=std::max(24,int(rate*a.num(10)));
        v.release=std::max(1,int(rate*a.num(11)));
        v.pitch=f0/rate;
        if(v.frames)v.ratio=std::pow(f1/f0,1.f/v.frames);
        v.fall=std::exp(-5.f/v.release);
    }
    if(!v.frames)v.pitch=f0/rate;
    v.gain=std::clamp(float(a.num(8)),0.f,1.f);
    v.pan=std::clamp(float(a.num(9)),-1.f,1.f);
    auto filter=[](float x){return 1-std::exp(-6.283185f*std::clamp(x,0.f,15600.f)/rate);};
    v.low=filter(a.num(12));v.high=filter(a.num(13));
}
void Mixer::mix(const Args &a){
    for(int i=0;i<5;i++)targets[i]=std::clamp(float(a.num(i+1)),0.f,1.f);
    room=std::clamp(float(a.num(6)),0.f,1.f);
}
void Mixer::generate(float* out,int count){
    std::fill_n(out,count*2,0.f);
    float base=buses[0];
    for(int i=0;i<5;i++)buses[i]+=(targets[i]-buses[i])*(1.f-std::exp(-float(count)/800));
    for(auto &v:voices){
        if(!v.key)continue;
        const float left_gain=std::sqrt(.5f-.5f*v.pan),right_gain=std::sqrt(.5f+.5f*v.pan);
        const float gain=v.gain*buses[v.bus];
        for(int i=0;i<count;i++){
            int t=v.age++;if(t<0)continue;
            if(v.frames&&t>=v.frames){v.key=0;break;}
            float s=0;
            switch(v.shape){
                case 0:s=std::sin(6.2831853f*v.phase);break;
                case 1:s=4.f*std::abs(v.phase-.5f)-1.f;break;
                case 2:s=(v.phase>.5f?.65f:-.65f);break;
                case 3:s=(2.f*v.phase-1)*.85f;break;
                default:
                    rand^=rand<<13;rand^=rand>>17;rand^=rand<<5;
                    s=float(int32_t(rand))/2147483648.f;
                    if(v.shape==5){v.band+=.14f*(s-v.band);s=v.band*1.8f;}
            }
            v.phase+=v.pitch;if(v.phase>=1)v.phase-=1;
            v.pitch*=v.ratio;
            if(v.low>0){v.lp+=v.low*(s-v.lp);s=v.lp;}
            if(v.high>0){v.hp+=v.high*(s-v.hp);s-=v.hp;}
            if(v.frames){
                if(t<v.attack)v.level=float(t)/v.attack;
                else if(t>=v.frames-v.release)v.level*=v.fall;
                else v.level=1;
                s*=gain*v.level;
            }else{v.level+=(gain-v.level)*.0025f;s*=v.level;}
            out[i*2]+=s*left_gain;out[i*2+1]+=s*right_gain;
        }
    }
    for(int i=0;i<count;i++){
        float l=out[i*2],r=out[i*2+1],wl=left[dl],wr=right[dr];
        left[dl]=l+wr*(.11f+.24f*room);right[dr]=r+wl*(.10f+.27f*room);
        if(++dl==left.size())dl=0;
        if(++dr==right.size())dr=0;
        float amp=2.45f*(base+(buses[0]-base)*(float(i+1)/count));
        const float send=.028f+room*.13f;
        out[i*2]=std::tanh((l+wl*send)*amp);out[i*2+1]=std::tanh((r+wr*send)*amp);
    }
}
}
