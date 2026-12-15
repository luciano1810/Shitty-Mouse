#pragma once
#include "bridge.h"
#include <array>
namespace tide {
// AudioStreamGenerator is fed stereo PCM at 32 kHz. Commands come from the
// music, weather and action banks, never from microphone or encoded assets.
class Mixer {
    static constexpr int rate=32000;
    struct Voice {
        int key=0,shape=0,bus=0,age=0,frames=0,attack=0,release=0;
        float phase=0,pitch=0,ratio=1,gain=0,pan=0,low=0,high=0,band=0,lp=0,hp=0;
        float level=0,fall=1,osc=0;
    };
    std::array<Voice,144> voices{};
    std::array<float,5> targets{},buses{};
    std::array<float,3203> left{};
    std::array<float,3701> right{};
    int dl=0,dr=0;
    float room=0;
    uint32_t rand=12345679;
public:
    int active()const;
    void play(const Args&);
    void mix(const Args&);
    void generate(float *out,int count);
};
}
