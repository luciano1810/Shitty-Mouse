// c++ -O2 -std=c++17 -DTIDE_PORTABLE -Inative native/sound.cpp tools/data/render_cues.cpp -o render-cues
// ./render-cues < collapse.mix > collapse.f32le  (stereo 32 kHz, 32 fps)
#include "sound.h"
#include <cstdio>
#include <iostream>
#include <sstream>

int main() {
    tide::Mixer mixer;
    std::string line;
    float samples[2000];
    while (std::getline(std::cin,line)) {
        if (line == "frame") {
            mixer.generate(samples,1000);
            if (fwrite(samples,sizeof(float),2000,stdout)!=2000) return 1;
            continue;
        }
        tide::Args command;
        std::istringstream in(line);
        double v;
        while (in >> v) {
            if (command.count==16) return 2;
            command.fields[command.count++].value=v;
        }
        if (command.num(0)==6) mixer.play(command);
        else if (command.num(0)==7) mixer.mix(command);
        else return 3;
    }
    return std::ferror(stdout);
}
