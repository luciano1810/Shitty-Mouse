#include "sound.h"
#include <algorithm>
#include <cmath>

namespace tide {
namespace {
// Smooth the two samples around each discontinuity of a saw or pulse.
float poly_blep(float t,float inc){
    if(t<inc){const float x=t/inc-1;return -x*x;}
    if(t>1-inc){const float x=(t-1)/inc+1;return x*x;}
    return 0;
}
}

int Mixer::active()const{
    std::lock_guard<std::mutex> lock(guard);
    return std::count_if(voices.begin(),voices.end(),[](const Voice &v){return v.key!=0;});
}

void Mixer::play(const Args& a){
    // Read VM-owned arguments before taking the mixer lock.
    const int id=a.num(1),shape=a.num(2);
    const int bus=std::clamp(int(a.num(3)),0,int(BusCount)-1);
    const float delay=std::clamp(float(a.num(4)),0.f,8.f);
    const float duration=std::clamp(float(a.num(5)),0.f,15.f);
    const float f0=std::clamp(float(a.num(6)),10.f,14800.f);
    const float f1=std::clamp(float(a.num(7)),10.f,14800.f);
    const float gain=std::clamp(float(a.num(8)),0.f,1.f);
    const float pan=std::clamp(float(a.num(9)),-1.f,1.f);
    const int attack=std::max(24,int(rate*a.num(10)));
    const int release=std::max(1,int(rate*a.num(11)));
    auto filter=[](float x){return 1-std::exp(-6.283185f*std::clamp(x,0.f,15600.f)/rate);};
    const float low=filter(a.num(12)),high=filter(a.num(13));

    std::lock_guard<std::mutex> lock(guard);
    Voice *slot=nullptr;
    for(auto &v:voices){
        if(v.key==id){slot=&v;break;}
        if(!slot&&!v.key)slot=&v;
    }
    if(!slot)return;
    auto &v=*slot;
    if(shape<0){
        if(v.key){
            v.stopping=true;
            if(!v.frames)v.gain=0;
        }
        return;
    }
    if(!v.key){
        v=Voice();
        v.key=id;v.shape=shape;v.bus=bus;
        v.age=-int(rate*delay);
        v.frames=duration>0?std::max(int(rate*duration),32):0;
        v.pitch=f0/rate;v.pan=pan;
        if(v.frames){
            v.attack=std::min(attack,v.frames-1);
            v.release=std::min(release,v.frames-v.attack);
            v.ratio=std::pow(f1/f0,1.f/v.frames);
            v.fall=std::exp(-5.f/v.release);
        }
    }
    v.stopping=false;
    v.target_pitch=f0/rate;
    v.gain=gain;v.target_pan=pan;
    v.low=low;v.high=high;
}

void Mixer::mix(const Args &a){
    std::array<float,BusCount> levels;
    for(int i=0;i<BusCount;i++)levels[i]=std::clamp(float(a.num(i+1)),0.f,1.f);
    const float indoor=std::clamp(float(a.num(6)),0.f,1.f);
    const bool in_game=a.num(7,1)!=0;
    std::lock_guard<std::mutex> lock(guard);
    targets=levels;
    target_room=indoor;
    // Don't carry a delayed lightning strike or explosion into the next run.
    if(!in_game)for(auto &v:voices){
        if(v.key&&v.frames&&v.bus!=UI)v.stopping=true;
    }
}

void Mixer::generate(float* out,int count){
    if(count<=0)return;
    std::lock_guard<std::mutex> lock(guard);
    std::fill_n(out,count*2,0.f);
    const auto from=buses;
    // Smooth each bus independently, interpolating inside each audio block.
    constexpr float seconds[BusCount]={.012f,.055f,.035f,.16f,.012f};
    for(int i=0;i<BusCount;i++){
        buses[i]+=(targets[i]-buses[i])*(1.f-std::exp(-count/(rate*seconds[i])));
    }
    const float glide=1.f-std::exp(-count/(rate*.025f));
    for(auto &v:voices){
        if(!v.key)continue;
        if(v.stopping&&(v.age<0||v.level<.00001f)){v.key=0;continue;}
        float lg=std::sqrt(.5f-.5f*v.pan),rg=std::sqrt(.5f+.5f*v.pan);
        v.pan+=glide*(v.target_pan-v.pan);
        const float dl_gain=(std::sqrt(.5f-.5f*v.pan)-lg)/count;
        const float dr_gain=(std::sqrt(.5f+.5f*v.pan)-rg)/count;
        const float pitch_step=v.frames?0:glide*(v.target_pitch-v.pitch)/count;
        float volume=from[v.bus];
        const float volume_step=(buses[v.bus]-volume)/count;
        for(int i=0;i<count;i++){
            volume+=volume_step;lg+=dl_gain;rg+=dr_gain;
            // Continuous voices only need to count down their initial delay.
            if(v.age<0){v.age++;continue;}
            if(v.frames&&v.age>=v.frames){v.key=0;break;}
            float s=0;
            switch(v.shape){
                case 0:s=std::sin(6.2831853f*v.phase);break;
                case 1:s=4.f*std::abs(v.phase-.5f)-1.f;break;
                case 2:{
                    const float half=v.phase>=.5f?v.phase-.5f:v.phase+.5f;
                    s=.65f*((v.phase>=.5f?1.f:-1.f)+poly_blep(half,v.pitch)-poly_blep(v.phase,v.pitch));
                    break;
                }
                case 3:s=(2.f*v.phase-1-poly_blep(v.phase,v.pitch))*.85f;break;
                default:
                    rand^=rand<<13;rand^=rand>>17;rand^=rand<<5;
                    s=float(int32_t(rand))/2147483648.f;
                    if(v.shape==5){v.band+=.14f*(s-v.band);s=v.band*1.8f;}
            }
            v.phase+=v.pitch;if(v.phase>=1)v.phase-=1;
            v.pitch=v.pitch*v.ratio+pitch_step;
            if(v.low>0){v.lp+=v.low*(s-v.lp);s=v.lp;}
            if(v.high>0){v.hp+=v.high*(s-v.hp);s-=v.hp;}
            if(v.frames){
                const int t=v.age++;
                if(v.stopping)v.level*=.995f;
                else if(t<v.attack)v.level=float(t)/v.attack;
                else if(t>=v.frames-v.release)v.level*=v.fall;
                else v.level=1;
                s*=v.gain*v.level*std::min(1.f,(v.frames-1-t)/64.f);
            }else{
                v.level+=(v.gain-v.level)*.0025f;
                s*=v.level;
            }
            s*=volume;
            out[i*2]+=s*lg;out[i*2+1]+=s*rg;
        }
    }
    for(int i=0;i<count;i++){
        room+=(target_room-room)*.0002f;
        const float l=out[i*2],r=out[i*2+1],wl=left[dl],wr=right[dr];
        left[dl]=l+wr*(.11f+.24f*room);right[dr]=r+wl*(.10f+.27f*room);
        if(++dl==left.size())dl=0;
        if(++dr==right.size())dr=0;
        const float amp=2.45f*(from[Master]+(buses[Master]-from[Master])*(float(i+1)/count));
        const float send=.028f+room*.13f;
        out[i*2]=std::tanh((l+wl*send)*amp);out[i*2+1]=std::tanh((r+wr*send)*amp);
    }
}
}
