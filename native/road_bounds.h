#pragma once
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <vector>

namespace tide {
// Road and sea cutouts use pairs of vec4. When lobby_area.x is the road
// sentinel, its other three fields are free for an XZ centre and half-width.
// A zero width keeps the full test, including with older native extensions.
inline void bound_road_cuts(float *params, const std::vector<float> &sites) {
    if (params[28] != -9999.f) return;
    params[31] = 0;
    if (sites.empty() || sites.size() % 8 || params[35] != float(sites.size() / 4)) return;
    float x0 = sites[0], x1 = x0, z0 = sites[2], z1 = z0;
    for (std::size_t i = 0; i < sites.size(); i += 8) {
        const auto *s = sites.data() + i;
        // The ocean tests 1.30 radii, asphalt tests 1.20. For a rotated
        // opening the two perpendicular axes both have length |(dx,dz)|.
        float reach = 1.31f * std::abs(s[3]);
        if (s[7] > .5f) {
            if (!(s[4] * s[4] + s[5] * s[5] > .25f)) return;
            reach = 2.01f * (std::abs(s[3]) + std::abs(s[6]));
        }
        if (!std::isfinite(s[0]) || !std::isfinite(s[2]) || !std::isfinite(reach)) return;
        x0 = std::min(x0, s[0] - reach);
        x1 = std::max(x1, s[0] + reach);
        z0 = std::min(z0, s[2] - reach);
        z1 = std::max(z1, s[2] + reach);
    }
    const float x = .5f * (x0 + x1), z = .5f * (z0 + z1);
    const float half = .5f * std::max(x1 - x0, z1 - z0);
    // Pad for the float round trip to the shader, including off-centre views.
    const float padded = half + .05f + 1.e-5f * (std::abs(x) + std::abs(z) + half);
    if (!std::isfinite(padded)) return;
    params[29] = x;
    params[30] = z;
    params[31] = padded;
}
}
