// 启动页和 Godot 共用的图形。1600 × 900 画布，16:10 只增大上下留白。
module.exports = function poster(kit) {
  const {gold} = kit.palette
  const path = (d,c) => `<path d="${d}" fill="${c}"/>`
  const stroke = (d,c,w) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`
  // 一个剪影。耳朵、爪子和尾巴之间保留负空间，缩小后也能看清姿态。
  function mouse() {
    const silhouette = '#071c1d'
    const tail = 'M989 327C928 328 865 299 863 256C861 218 903 216 904 252C905 300 838 350 785 303C845 337 899 286 896 251C894 229 871 230 873 256C876 291 941 314 994 309Z'
    const body = 'M965 325C970 272 1028 223 1111 213C1077 178 1104 124 1149 130C1182 134 1194 163 1184 190Q1203 183 1220 184C1215 145 1268 139 1274 172Q1276 185 1269 195Q1299 209 1343 206C1354 192 1371 210 1350 219Q1322 260 1257 266Q1228 269 1209 287Q1168 339 1054 345Q1013 346 966 333Z'
    const hind = 'M983 278Q961 317 942 341L906 369C892 367 865 379 886 384L926 385L1016 349L1046 314ZM1007 326L998 373L970 398Q958 410 979 409L1015 399Q1027 394 1034 382L1080 333Z'
    const front = 'M1198 270Q1233 282 1259 283L1314 265Q1333 261 1331 272Q1329 278 1319 281L1268 305Q1258 309 1245 306L1171 298ZM1157 303L1234 322L1291 308Q1310 305 1306 316Q1303 323 1292 326L1247 346Q1234 352 1216 350L1121 332Z'
    return path(tail,silhouette)+path(body,silhouette)+path(hind,silhouette)+path(front,silhouette)+
      stroke('M1312 225L1353 185M1318 228L1377 203M1316 236L1372 240',silhouette,3.2)
  }

  // 让奶酪、月亮和老鼠成为一个标志，网点只留在月亮上。
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" id="poster"
      role="group" aria-label="鼠害理赔案 · 启动加载">
    <defs>
      <radialGradient id="bootLight" gradientUnits="userSpaceOnUse" cx="800" cy="450" r="450">
        <stop stop-color="#195247"/><stop offset="1" stop-color="#0c2928"/>
      </radialGradient>
      <linearGradient id="moonLight" x1="0" y1="0" x2=".16" y2="1">
        <stop stop-color="#ffdc75"/><stop offset=".55" stop-color="${gold}"/>
        <stop offset="1" stop-color="#ea923b"/>
      </linearGradient>
      <pattern id="moonInk" width="7" height="7" patternUnits="userSpaceOnUse">
        <circle cx="1.75" cy="1.75" r="1.1" fill="#af5325"/>
        <circle cx="5.25" cy="5.25" r="1.1" fill="#af5325"/>
      </pattern>
      <mask id="bite" maskUnits="userSpaceOnUse" x="610" y="156" width="380" height="380">
        <circle cx="800" cy="346" r="186" fill="white"/>
        <circle cx="890" cy="183" r="22"/>
        <circle cx="921" cy="205" r="25"/>
        <circle cx="948" cy="234" r="19"/>
      </mask>
    </defs>
    <rect x="0" y="-50" width="1600" height="1000" fill="url(#bootLight)"/>
    <g mask="url(#bite)" data-layer="奶酪月亮">
      <circle cx="800" cy="346" r="186" fill="url(#moonLight)"/>
      <circle cx="800" cy="346" r="186" fill="url(#moonInk)" opacity=".28"/>
      <g fill="#ce7022" opacity=".35">
        <circle cx="725" cy="230" r="17"/><circle cx="755" cy="211" r="7"/>
        <circle cx="902" cy="390" r="20"/><circle cx="934" cy="370" r="8"/>
      </g>
    </g>
    <g class="mouse" data-layer="老鼠剪影">
      <g transform="translate(800 320) scale(.55) translate(-1092 -268)">${mouse()}</g>
    </g>
    <g transform="translate(514 419) scale(.92)" data-layer="游戏标题">${kit.logo(true)}</g>
    <g id="meter" role="progressbar" aria-label="启动加载" aria-valuemin="0" aria-valuemax="100">
      <rect x="570" y="640" width="460" height="8" rx="4" fill="#396058"/>
      <rect id="fillTrack" x="570" y="640" width="0" height="8" rx="4" fill="${gold}"/>
      <text id="ratioText" x="800" y="696" fill="${gold}" text-anchor="middle"
        font-family="Menlo, Consolas, monospace" font-weight="700" font-size="32" letter-spacing=".75">0%</text>
      <rect id="seekBoot" x="570" y="620" width="460" height="48" fill="transparent" style="cursor:ew-resize;touch-action:none"/>
    </g>
  </svg>`
}
