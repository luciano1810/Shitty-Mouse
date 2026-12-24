/* =========================================================
   designs —— 住宅户型（手工设计，坐标写死）
   ---------------------------------------------------------
   Godot 老城八户的米制平面。保留每户的物件顺序、容器 ID 和存量。
   与 室内家具 对齐，双人床 3×2 格、上下铺 3×1 格、浴缸 2×1 格，
   单开门冰箱和洗衣机各占一格。铺地物可在家具下方。
   布置约束：
     · 家具不越界、不压墙、不堵门、不互相叠
     · 门都开在家具没占的空位上，两侧各留一格
     · 从大门能走到每一间房
     · 每间房至少 45% 空地，中间走道是通的
     · 每户 >=4 个能翻出吃的容器，食物总量 >= 28 份

   八户各有各的户型：房间大小、墙的位置、开门方向都不同，
   不再是同一套模板换名字。

   size 是**内部**尺寸，(0,0) 是墙里面第一格；
   外墙由 house.js 的 makeResidence 负责，四边各外扩一格。
   front 是南墙大门的位置（内部 x，门宽 2 格）。
   ========================================================= */

const RESIDENCE_DESIGNS = {

  /* ===== 老赵 · 独居 · 内部 12x14 ===== */
  '1,0': {
    owner: "老赵", who: "独居",
    size: [12, 14],
    front: [3],
    floors: [
      [0, 0, 6, 6, 'k2'],
      [7, 0, 5, 6, 'k2'],
      [0, 7, 6, 7, 'h2'],
      [7, 7, 5, 7, 'b2'],
    ],
    walls: [
      ['h', 6, 0, 11],
      ['v', 6, 0, 5],
      ['v', 6, 7, 13],
    ],
    doors: [
      [2, 6, 2, 1, 'h2'],
      [8, 6, 2, 1, 'b2'],
      [6, 10, 1, 2, 'b2'],
      [3, 13, 2, 1, 'h2'],
    ],
    objs: [
      ['counter', 0, 0, 3, 1, { src:"zhaocounter", stock:8 }],
      ['stove', 3, 0, 1, 1],
      ['fridge', 4, 0, 1, 1, { src:"zhaofridge", stock:10 }],
      ['diningtable', 0, 4, 2, 2],
      ['island', 3, 3, 2, 1],
      ['tub', 7, 0, 2, 1],
      ['basin', 10, 0, 1, 1],
      ['toilet', 11, 0, 1, 1],
      ['washer', 11, 3, 1, 1],
      ['bathmat', 7, 1, 2, 1, { solid:false }],
      ['mirror', 9, 0, 1, 1, { solid:false }],
      ['bin', 7, 5, 1, 1, { solid:false }],
      ['sofa', 0, 11, 3, 1, { flip:true }],
      ['armchair', 4, 9, 1, 1, { flip:true }],
      ['coffee', 0, 9, 2, 1],
      ['rug', 0, 9, 3, 2, { solid:false }],
      ['tv', 0, 7, 2, 1],
      ['bookshelf', 4, 7, 2, 1, { src:"zhaoshelf", stock:7 }],
      ['sideboard', 0, 12, 2, 1, { src:"zhaoside", stock:6 }],
      ['plantbig', 5, 12, 1, 1],
      ['books', 0, 10, 1, 1, { solid:false }],
      ['papers', 2, 13, 1, 1, { solid:false }],
      ['plantlittle', 5, 9, 1, 1, { solid:false }],
      ['frame', 5, 13, 1, 1, { solid:false }],
      ['bed', 9, 9, 3, 2, { cover:0x7b6654 }],
      ['nightstand', 8, 10, 1, 1],
      ['lampitem', 8, 9, 1, 1, { solid:false }],
      ['wardrobe', 10, 7, 2, 1],
      ['desk', 7, 12, 2, 1, { src:"zhaodesk", stock:6 }],
      ['rug', 9, 11, 2, 2, { solid:false }],
      ['plantlittle', 11, 12, 1, 1, { solid:false }],
      ['frame', 7, 13, 1, 1, { solid:false }],
      ['books', 11, 13, 1, 1, { solid:false }],
    ]
  },

  /* ===== 林姐 · 有小孩 · 内部 12x14 ===== */
  '3,0': {
    owner: "林姐", who: "有小孩",
    size: [12, 14],
    front: [4],
    floors: [
      [0, 0, 6, 6, 'b2'],
      [7, 0, 5, 6, 'k2'],
      [0, 7, 6, 7, 'h2'],
      [7, 7, 5, 7, 'b2'],
    ],
    walls: [
      ['h', 6, 0, 11],
      ['v', 6, 0, 5],
      ['v', 6, 7, 13],
    ],
    doors: [
      [3, 6, 2, 1, 'h2'],
      [8, 6, 2, 1, 'k2'],
      [6, 2, 1, 2, 'k2'],
      [6, 10, 1, 2, 'b2'],
      [4, 13, 2, 1, 'h2'],
    ],
    objs: [
      ['bed', 1, 0, 3, 2, { cover:0x8e605e }],
      ['nightstand', 0, 0, 1, 1],
      ['lampitem', 0, 1, 1, 1, { solid:false }],
      ['wardrobe', 4, 0, 2, 1],
      ['desk', 0, 3, 2, 1, { src:"lindesk", stock:6 }],
      ['rug', 2, 3, 2, 2, { solid:false }],
      ['frame', 0, 5, 1, 1, { solid:false }],
      ['tub', 7, 0, 2, 1],
      ['basin', 10, 0, 1, 1],
      ['toilet', 11, 0, 1, 1],
      ['washer', 11, 3, 1, 1],
      ['bathmat', 7, 1, 2, 1, { solid:false }],
      ['mirror', 9, 0, 1, 1, { solid:false }],
      ['bin', 11, 5, 1, 1, { solid:false }],
      ['sofa', 3, 9, 1, 3, { flip:true }],
      ['armchair', 2, 12, 1, 1, { flip:true }],
      ['coffee', 2, 9, 1, 2],
      ['rug', 1, 9, 2, 2, { solid:false }],
      ['tv', 0, 9, 1, 2],
      ['counter', 0, 7, 2, 1, { src:"lincounter", stock:8 }],
      ['stove', 2, 7, 1, 1],
      ['fridge', 5, 7, 1, 1, { src:"linfridge", stock:10 }],
      ['diningtable', 0, 12, 2, 2],
      ['plantlittle', 5, 9, 1, 1, { solid:false }],
      ['books', 2, 11, 1, 1, { solid:false }],
      ['papers', 2, 13, 1, 1, { solid:false }],
      ['bunk', 7, 8, 3, 1],
      ['toybox', 10, 10, 2, 1, { src:"lintoy", stock:5 }],
      ['desk', 8, 10, 2, 1, { src:"linkid", stock:6 }],
      ['chair', 8, 11, 1, 1, { flip:true }],
      ['wardrobe', 10, 12, 2, 1],
      ['rug', 8, 12, 2, 2, { solid:false }],
      ['books', 7, 13, 1, 1, { solid:false }],
      ['frame', 11, 8, 1, 1, { solid:false }],
    ]
  },

  /* ===== 小两口 · 上班族 · 内部 12x10 ===== */
  '2,1': {
    owner: "小两口", who: "上班族",
    size: [12, 10],
    front: [6],
    floors: [
      [0, 0, 6, 5, 'b2'],
      [7, 0, 5, 5, 'k2'],
      [0, 6, 5, 4, 'k2'],
      [5, 6, 7, 4, 'h2'],
    ],
    walls: [
      ['h', 5, 0, 11],
      ['v', 6, 0, 4],
    ],
    doors: [
      [3, 5, 2, 1, 'h2'],
      [8, 5, 2, 1, 'h2'],
      [6, 9, 2, 1, 'h2'],
    ],
    objs: [
      ['bed', 1, 0, 3, 2, { cover:0x526e7d }],
      ['nightstand', 0, 0, 1, 1],
      ['lampitem', 0, 1, 1, 1, { solid:false }],
      ['wardrobe', 4, 0, 2, 1],
      ['plantlittle', 5, 8, 1, 1, { solid:false }],
      ['frame', 5, 4, 1, 1, { solid:false }],
      ['tub', 7, 0, 2, 1],
      ['basin', 10, 0, 1, 1],
      ['toilet', 11, 0, 1, 1],
      ['washer', 11, 3, 1, 1],
      ['bathmat', 7, 1, 2, 1, { solid:false }],
      ['mirror', 9, 0, 1, 1, { solid:false }],
      ['bin', 7, 4, 1, 1, { solid:false }],
      ['counter', 0, 6, 2, 1, { src:"cplcounter", stock:8 }],
      ['stove', 2, 6, 1, 1],
      ['fridge', 5, 6, 1, 1, { src:"cplfridge", stock:10 }],
      ['cabinet', 0, 8, 2, 1, { src:"cplcab", stock:7 }],
      ['jar', 0, 7, 1, 1, { solid:false }],
      ['sofa', 9, 9, 3, 1, { flip:true }],
      ['coffee', 10, 8, 2, 1],
      ['rug', 9, 7, 3, 2, { solid:false }],
      ['desk', 0, 3, 2, 1, { src:"cpldesk", stock:6 }],
      ['chair', 0, 4, 1, 1, { flip:true }],
      ['plantbig', 8, 8, 1, 1],
      ['tv', 10, 6, 2, 1],
      ['shoerack', 3, 8, 1, 2],
      ['coatrack', 5, 9, 1, 1],
    ]
  },

  /* ===== 老周 · 独居老人 · 内部 12x10 ===== */
  '1,2': {
    owner: "老周", who: "独居老人",
    size: [12, 10],
    front: [3],
    floors: [
      [0, 0, 6, 5, 'b2'],
      [7, 0, 5, 5, 'k2'],
      [0, 6, 12, 4, 'h2'],
    ],
    walls: [
      ['h', 5, 0, 11],
      ['v', 6, 0, 4],
    ],
    doors: [
      [2, 5, 2, 1, 'h2'],
      [8, 5, 2, 1, 'k2'],
      [3, 9, 2, 1, 'h2'],
    ],
    objs: [
      ['bed', 1, 0, 3, 2, { cover:0x54746a }],
      ['nightstand', 0, 0, 1, 1],
      ['lampitem', 0, 1, 1, 1, { solid:false }],
      ['wardrobe', 4, 0, 2, 1],
      ['papers', 1, 4, 1, 1, { solid:false }],
      ['frame', 5, 4, 1, 1, { solid:false }],
      ['books', 0, 4, 1, 1, { solid:false }],
      ['tub', 7, 0, 2, 1],
      ['basin', 10, 0, 1, 1],
      ['toilet', 11, 0, 1, 1],
      ['washer', 11, 3, 1, 1],
      ['bathmat', 7, 1, 2, 1, { solid:false }],
      ['mirror', 9, 0, 1, 1, { solid:false }],
      ['bin', 7, 4, 1, 1, { solid:false }],
      ['sofa', 0, 9, 3, 1, { flip:true }],
      ['armchair', 5, 9, 1, 1, { flip:true }],
      ['coffee', 0, 8, 2, 1],
      ['rug', 0, 7, 2, 2, { solid:false }],
      ['tv', 0, 6, 2, 1],
      ['bookshelf', 10, 6, 2, 1, { src:"zhoushelf", stock:7 }],
      ['sideboard', 10, 8, 2, 1, { src:"zhouside", stock:7 }],
      ['counter', 4, 6, 2, 1, { src:"zhoucounter", stock:8 }],
      ['stove', 6, 6, 1, 1],
      ['fridge', 7, 6, 1, 1, { src:"zhoufridge", stock:10 }],
      ['plantlittle', 11, 7, 1, 1, { solid:false }],
      ['books', 6, 9, 1, 1, { solid:false }],
      ['papers', 6, 8, 1, 1, { solid:false }],
      ['table', 7, 9, 2, 1],
    ]
  },

  /* ===== 小陈 · 一家三口 · 内部 12x10 ===== */
  '2,3': {
    owner: "小陈", who: "一家三口",
    size: [12, 10],
    front: [3],
    floors: [
      [0, 0, 5, 5, 'b2'],
      [6, 0, 6, 5, 'b2'],
      [0, 6, 8, 4, 'h2'],
      [9, 6, 3, 4, 'k2'],
    ],
    walls: [
      ['h', 5, 0, 11],
      ['v', 5, 0, 4],
      ['v', 8, 6, 9],
    ],
    doors: [
      [2, 5, 2, 1, 'h2'],
      [6, 5, 2, 1, 'h2'],
      [8, 7, 1, 2, 'k2'],
      [3, 9, 2, 1, 'h2'],
    ],
    objs: [
      ['bed', 0, 0, 3, 2, { cover:0x806c8c }],
      ['nightstand', 0, 2, 1, 1],
      ['lampitem', 0, 3, 1, 1, { solid:false }],
      ['wardrobe', 3, 0, 2, 1],
      ['plantlittle', 0, 4, 1, 1, { solid:false }],
      ['frame', 4, 4, 1, 1, { solid:false }],
      ['bunk', 6, 0, 3, 1],
      ['toybox', 10, 3, 2, 1, { src:"chentoy", stock:5 }],
      ['desk', 10, 0, 2, 1, { src:"chendesk", stock:6 }],
      ['rug', 7, 2, 2, 2, { solid:false }],
      ['books', 6, 2, 1, 1, { solid:false }],
      ['frame', 9, 0, 1, 1, { solid:false }],
      ['tub', 10, 9, 2, 1],
      ['basin', 9, 6, 1, 1],
      ['toilet', 11, 6, 1, 1],
      ['bathmat', 10, 8, 2, 1, { solid:false }],
      ['bin', 9, 9, 1, 1, { solid:false }],
      ['sofa', 0, 9, 3, 1, { flip:true }],
      ['coffee', 0, 8, 2, 1],
      ['rug', 0, 7, 3, 2, { solid:false }],
      ['tv', 0, 6, 2, 1],
      ['counter', 4, 6, 1, 1, { src:"chencounter", stock:8 }],
      ['stove', 5, 6, 1, 1],
      ['fridge', 5, 8, 1, 1, { src:"chenfridge", stock:10 }],
      ['plantlittle', 1, 4, 1, 1, { solid:false }],
      ['books', 10, 2, 1, 1, { solid:false }],
      ['table', 6, 9, 2, 1],
    ]
  },

  /* ===== 阿杰 · 租客 · 内部 12x10 ===== */
  '1,4': {
    owner: "阿杰", who: "租客",
    size: [12, 10],
    front: [3],
    floors: [
      [0, 0, 7, 5, 'b2'],
      [8, 0, 4, 5, 'k2'],
      [0, 6, 7, 4, 'c2'],
      [8, 6, 4, 4, 'k2'],
    ],
    walls: [
      ['v', 7, 0, 4],
      ['v', 7, 6, 9],
      ['h', 5, 0, 11],
    ],
    doors: [
      [7, 2, 1, 2, 'b2'],
      [2, 5, 2, 1, 'b2'],
      [7, 7, 1, 2, 'k2'],
      [3, 9, 2, 1, 'c2'],
    ],
    objs: [
      ['bed', 1, 0, 3, 2, { cover:0x4b637b }],
      ['nightstand', 0, 0, 1, 1],
      ['lampitem', 0, 1, 1, 1, { solid:false }],
      ['sofa', 4, 4, 3, 1, { flip:true }],
      ['desk', 5, 0, 2, 1, { src:"jiedesk", stock:6 }],
      ['chair', 5, 1, 1, 1, { flip:true }],
      ['rug', 1, 3, 2, 2, { solid:false }],
      ['frame', 0, 4, 1, 1, { solid:false }],
      ['papers', 4, 1, 1, 1, { solid:false }],
      ['tub', 11, 2, 1, 2],
      ['basin', 8, 0, 1, 1],
      ['toilet', 11, 0, 1, 1],
      ['bathmat', 10, 2, 1, 2, { solid:false }],
      ['bin', 8, 4, 1, 1, { solid:false }],
      ['mirror', 9, 0, 1, 1, { solid:false }],
      ['desk', 0, 6, 2, 1, { src:"jiework", stock:5 }],
      ['chair', 0, 7, 1, 1, { flip:true }],
      ['shelf', 5, 6, 2, 1, { src:"jieshelf", stock:7 }],
      ['boxes', 0, 8, 1, 1],
      ['bike', 0, 9, 2, 1],
      ['laundrybasket', 6, 9, 1, 1],
      ['papers', 1, 8, 1, 1, { solid:false }],
      ['counter', 8, 6, 2, 1, { src:"jiecounter", stock:8 }],
      ['stove', 10, 6, 1, 1],
      ['fridge', 11, 6, 1, 1, { src:"jiefridge", stock:10 }],
    ]
  },

  /* ===== 苏家 · 一家五口 · 内部 30x10 ===== */
  '0,2': {
    owner: "苏家", who: "一家五口",
    size: [30, 10],
    front: [4],
    floors: [
      [0, 0, 9, 4, 'b2'],
      [10, 0, 7, 4, 'b2'],
      [18, 0, 6, 4, 'b2'],
      [25, 0, 5, 4, 'k2'],
      [0, 5, 30, 1, 'h2'],
      [0, 6, 13, 1, 'h2'],
      [0, 7, 12, 3, 'h2'],
      [13, 6, 10, 1, 'k2'],
      [13, 7, 9, 3, 'k2'],
      [23, 7, 7, 3, 'k2'],
    ],
    walls: [
      ['v', 9, 0, 3],
      ['v', 17, 0, 3],
      ['v', 24, 0, 3],
      ['h', 4, 0, 29],
      ['v', 12, 7, 9],
      ['v', 22, 7, 9],
      ['h', 6, 23, 29],
    ],
    doors: [
      [4, 4, 2, 1, 'b2'],
      [12, 4, 2, 1, 'b2'],
      [20, 4, 2, 1, 'b2'],
      [27, 4, 2, 1, 'k2'],
      [27, 6, 2, 1, 'k2'],
      [4, 9, 2, 1, 'h2'],
    ],
    objs: [
      ['nightstand', 0, 0, 1, 1],
      ['lampitem', 0, 1, 1, 1, { solid:false }],
      ['cradle', 4, 0, 2, 1],
      ['desk', 7, 0, 2, 1, { src:"sudesk", stock:6 }],
      ['rug', 3, 2, 3, 1, { solid:false }],
      ['bed', 11, 0, 3, 2, { cover:0x6e8d96 }],
      ['nightstand', 10, 0, 1, 1],
      ['lampitem', 10, 1, 1, 1, { solid:false }],
      ['wardrobe', 15, 0, 2, 1],
      ['rug', 11, 2, 2, 1, { solid:false }],
      ['bunk', 18, 0, 3, 1],
      ['desk', 22, 0, 2, 1, { src:"sukid", stock:6 }],
      ['toybox', 18, 2, 2, 1, { src:"sutoy", stock:5 }],
      ['rug', 20, 2, 2, 1, { solid:false }],
      ['books', 23, 3, 1, 1, { solid:false }],
      ['tub', 25, 0, 2, 1],
      ['basin', 28, 0, 1, 1],
      ['toilet', 29, 0, 1, 1],
      ['bathmat', 25, 1, 2, 1, { solid:false }],
      ['bin', 25, 3, 1, 1, { solid:false }],
      ['sofa', 0, 9, 3, 1, { flip:true }],
      ['armchair', 3, 9, 1, 1, { flip:true }],
      ['coffee', 0, 8, 2, 1],
      ['rug', 0, 7, 3, 2, { solid:false }],
      ['tv', 0, 6, 2, 1],
      ['bookshelf', 7, 7, 2, 1, { src:"sushelf", stock:8 }],
      ['sideboard', 9, 7, 2, 1],
      ['plantbig', 11, 9, 1, 1],
      ['books', 6, 9, 1, 1, { solid:false }],
      ['papers', 6, 8, 1, 1, { solid:false }],
      ['rug', 1, 5, 28, 1, { solid:false }],
      ['counter', 13, 7, 3, 1, { src:"sucounter", stock:8 }],
      ['stove', 16, 7, 1, 1],
      ['fridge', 17, 7, 1, 1, { src:"sufridge", stock:10 }],
      ['island', 14, 9, 2, 1],
      ['diningtable', 19, 8, 2, 2],
      ['tub', 23, 7, 2, 1],
      ['basin', 25, 7, 1, 1],
      ['toilet', 26, 7, 1, 1],
      ['bathmat', 23, 8, 2, 1, { solid:false }],
      ['bin', 29, 9, 1, 1, { solid:false }],
      ['bed', 1, 0, 3, 2, { cover:0x996e58 }],
    ]
  },

  /* ===== 钱工 · 在家办公 · 内部 30x10 ===== */
  '0,4': {
    owner: "钱工", who: "在家办公",
    size: [30, 10],
    front: [4],
    floors: [
      [0, 0, 14, 5, 'h2'],
      [15, 0, 7, 5, 'b2'],
      [23, 0, 7, 5, 'k2'],
      [0, 6, 12, 4, 'h2'],
      [13, 6, 9, 4, 'k2'],
      [23, 6, 7, 4, 'c2'],
    ],
    walls: [
      ['v', 14, 0, 4],
      ['v', 22, 0, 4],
      ['h', 5, 0, 29],
      ['v', 12, 6, 9],
      ['v', 22, 6, 9],
    ],
    doors: [
      [5, 5, 2, 1, 'h2'],
      [17, 5, 2, 1, 'k2'],
      [25, 5, 2, 1, 'c2'],
      [14, 2, 1, 2, 'b2'],
      [22, 2, 1, 2, 'k2'],
      [12, 7, 1, 2, 'k2'],
      [22, 7, 1, 2, 'c2'],
      [4, 9, 2, 1, 'h2'],
    ],
    objs: [
      ['deskL', 0, 0, 3, 2, { src:"qiandesk", stock:8 }],
      ['chair', 1, 2, 1, 1, { flip:true }],
      ['desk', 4, 0, 2, 1, { src:"qiandesk2", stock:6 }],
      ['chair', 4, 1, 1, 1, { flip:true }],
      ['bookshelf', 0, 2, 1, 3, { src:"qianshelf", stock:8 }],
      ['bookshelf', 7, 0, 2, 1, { src:"qianshelf2", stock:7 }],
      ['whiteboard', 9, 0, 3, 1, { solid:false }],
      ['sofa', 10, 4, 3, 1, { flip:true }],
      ['coffee', 10, 3, 2, 1],
      ['table', 6, 2, 2, 1],
      ['plantbig', 13, 0, 1, 1],
      ['papers', 3, 2, 1, 1, { solid:false }],
      ['bed', 16, 0, 3, 2, { cover:0x506d82 }],
      ['nightstand', 15, 0, 1, 1],
      ['lampitem', 15, 1, 1, 1, { solid:false }],
      ['wardrobe', 20, 0, 2, 1],
      ['rug', 16, 3, 3, 1, { solid:false }],
      ['frame', 20, 4, 1, 1, { solid:false }],
      ['tub', 23, 0, 2, 1],
      ['basin', 25, 0, 1, 1],
      ['toilet', 26, 0, 1, 1],
      ['washer', 29, 0, 1, 1],
      ['shelf', 27, 0, 2, 1, { src:"qianbath", stock:7 }],
      ['bathmat', 23, 1, 2, 1, { solid:false }],
      ['bin', 29, 4, 1, 1, { solid:false }],
      ['sofa', 0, 9, 3, 1, { flip:true }],
      ['armchair', 3, 9, 1, 1, { flip:true }],
      ['coffee', 0, 8, 2, 1],
      ['rug', 0, 7, 3, 2, { solid:false }],
      ['tv', 0, 6, 2, 1],
      ['bookshelf', 7, 6, 2, 1, { src:"qianliv", stock:7 }],
      ['sideboard', 9, 6, 3, 1, { src:"qianside", stock:6 }],
      ['plantbig', 9, 9, 1, 1],
      ['books', 7, 9, 1, 1, { solid:false }],
      ['counter', 13, 6, 3, 1, { src:"qiancounter", stock:8 }],
      ['stove', 16, 6, 1, 1],
      ['fridge', 19, 6, 1, 1, { src:"qianfridge", stock:10 }],
      ['table', 18, 9, 2, 1],
      ['plantlittle', 14, 9, 1, 1, { solid:false }],
      ['washer', 29, 6, 1, 1],
      ['shelf', 23, 6, 2, 1, { src:"qianutil", stock:8 }],
      ['cabinet', 27, 6, 2, 1, { src:"qiancab", stock:7 }],
      ['boxes', 23, 9, 2, 1],
      ['bike', 26, 9, 2, 1],
      ['laundrybasket', 29, 9, 1, 1],
    ]
  },
};

/* 把一份户型盖到网格上：(x0,y0) 是内部西北角那一格 */
function stampDesign(g, x0, y0, D){
  /* 1) 按房间铺地板 */
  for (const f of D.floors || []){
    const [fx, fy, fw, fh, ch] = f;
    carve(g, x0 + fx, y0 + fy, fw, fh, ch);
  }
  /* 2) 内墙 */
  for (const wl of D.walls || []){
    if (wl[0] === 'v'){
      const [, lx, ly0, ly1] = wl;
      for (let y = ly0; y <= ly1; y++){
        const gy = y0 + y, gx = x0 + lx;
        if (gy < 1 || gy > ROWS-2 || gx < 1 || gx > COLS-2) continue;
        g[gy][gx] = '#';
      }
    } else {
      const [, ly, lx0, lx1] = wl;
      for (let x = lx0; x <= lx1; x++){
        const gy = y0 + ly, gx = x0 + x;
        if (gy < 1 || gy > ROWS-2 || gx < 1 || gx > COLS-2) continue;
        g[gy][gx] = '#';
      }
    }
  }
  /* 3) 门洞 */
  for (const d of D.doors || []){
    const [dx, dy, dw, dh, ch] = d;
    carve(g, x0 + dx, y0 + dy, dw, dh, ch || 'h2');
  }
  /* 4) 家具 */
  for (const o of D.objs || []){
    const kind = o[0], lx = o[1], ly = o[2], ow = o[3] || 1, oh = o[4] || 1;
    const extra = o[5] || {};
    addHouseProp(kind, x0 + lx, y0 + ly, Object.assign({ w: ow, h: oh }, extra));
  }
}
