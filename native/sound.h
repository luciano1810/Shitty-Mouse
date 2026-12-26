#pragma once
#include "bridge.h"
#include <array>
#include <mutex>

namespace tide {
// The VM publishes targets and one-shots. A single producer renders stereo
// at 32 kHz, also used without Godot by the offline cue renderer.
class Mixer {
    static constexpr int rate=32000;
    enum Bus { Master, Music, Effects, Ambience, UI, BusCount };
    struct Voice {
        int key=0,shape=0,bus=0,age=0,frames=0,attack=0,release=0;
        float phase=0,pitch=0,target_pitch=0,ratio=1,gain=0,pan=0,target_pan=0;
        float low=0,high=0,band=0,lp=0,hp=0,level=0,fall=1;
        bool stopping=false;
    };
    // Two 96-voice one-shot budgets plus persistent weather and vehicle loops.
    std::array<Voice,240> voices{};
    std::array<float,BusCount> targets{},buses{};
    std::array<float,3203> left{};
    std::array<float,3701> right{};
    int dl=0,dr=0;
    float room=0,target_room=0;
    uint32_t rand=12345679;
    mutable std::mutex guard;
public:
    int active()const;
    void play(const Args&);
    void mix(const Args&);
    void generate(float *out,int count);
};
}
