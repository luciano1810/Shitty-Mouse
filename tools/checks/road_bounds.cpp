// Compile with a C++17 compiler. No Godot SDK or running game is needed.
#include "../../native/road_bounds.h"
#include <array>
#include <cassert>
#include <iostream>
#include <random>

int main(){
    std::array<float,40> params{};
    const std::vector<float> invalid{10.f,1.f,0.f,9.f,0.f,0.f,3.f,1.f};
    params[31]=17;
    params[35]=2;
    tide::bound_road_cuts(params.data(),invalid);
    assert(params[31]==17); // Ordinary lobby bounds are not road data.
    params[28]=-9999;
    tide::bound_road_cuts(params.data(),invalid);
    assert(params[31]==0);  // Degenerate direction falls back to the full loop.
    std::mt19937 rng(73591);
    std::uniform_real_distribution<float> unit(-1,1);
    unsigned probes=0;
    for(int batch=0;batch<512;batch++){
        std::vector<float> sites;
        const int count=1+batch%68; // Includes masks stored past aperture[63].
        for(int j=0;j<count;j++){
            const float angle=unit(rng)*3.14f,scale=.501f+std::abs(unit(rng));
            sites.insert(sites.end(),{unit(rng)*2000,0,unit(rng)*2000,1+50*std::abs(unit(rng)),
                std::cos(angle)*scale,std::sin(angle)*scale,1+20*std::abs(unit(rng)),float((batch+j)%2)});
        }
        params[35]=float(2*count);
        tide::bound_road_cuts(params.data(),sites);
        assert(params[31]>0);
        for(int j=0;j<count;j++){
            const auto *s=sites.data()+8*j;
            for(int k=0;k<64;k++){
                float dx,dz;
                if(s[7]>.5f){
                    // All four bridge corners, then the interior of the hole.
                    const float det=s[4]*s[4]+s[5]*s[5];
                    const float u=s[3]*(k<4?(k&1?1.f:-1.f):unit(rng));
                    const float v=s[6]*(k<4?(k&2?1.f:-1.f):unit(rng));
                    dx=(u*s[4]-v*s[5])/det;
                    dz=(u*s[5]+v*s[4])/det;
                }else{
                    // The sea is cut out farther than the road and shock front.
                    dx=1.3f*s[3]*std::cos(k*.09817477f);
                    dz=1.3f*s[3]*std::sin(k*.09817477f);
                }
                assert(std::abs((s[0]+dx)-params[29])<=params[31]);
                assert(std::abs((s[2]+dz)-params[30])<=params[31]);
                probes++;
            }
        }
    }
    std::cout<<probes<<" road and sea cutout boundary checks passed\n";
}
