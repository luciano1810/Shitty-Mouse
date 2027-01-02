function oldTownWalls(partition,WALL_H,ATTIC_H){
  const STYLES = ['brick', 'concrete', 'tile', 'wood', 'shop', 'neon'];
  const STYLE_COL = {
    brick:    0x9a5a45,
    concrete: 0x8e8c84,
    tile:     0xa8a08e,
    wood:     0x6e4c30,
    shop:     0x54525a,
    neon:     0x3a3448
  };
  let BLOCK_STYLE = [];
  /* ---------- 墙体 ---------- */
  function isWallChar(ch){ return ch === '#' || ch === 'V'; }

  function collectWalls(grid, filter){
    const out = [],level=grid===MAP[1].grid?1:0;
    for (let y = 1; y < WORLD_H - 1; y++){
      const row = grid[y];
      if (!row) continue;
      for (let x = 1; x < WORLD_W - 1; x++){
        const ch = row[x];
        if (!isWallChar(ch)) continue;
        if (filter && !filter(x, y)) continue;
        const {w,d}=partition(x,y,level);
        out.push({x,y,ch,w,d});
      }
    }
    return out;
  }

  function wallColor(x, y, ch, style){
    const r = hash(x * 3 + 7, y * 5 + 11);
    const pal = STYLE_COL[style] || STYLE_COL.concrete;
    const c = new THREE.Color(ch === 'V' ? 0x8e7f70 : pal);
    c.multiplyScalar(.938 + r * .064);
    return c;
  }

  function buildWallInstances(tiles,baseY,h,material,interior){
    const geo = new THREE.BoxGeometry(1, h, 1);
    // 窗下墙沿用原编号。上沿和左右两根窗柱追加在同一批次末尾。
    let next=tiles.length;
    const mesh = new THREE.InstancedMesh(geo, material, next+3*tiles.reduce((n,t)=>n+!!t.window,0));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    const m = new THREE.Matrix4();
    const previousRow=[];
    for (let i = 0; i < tiles.length; i++){
      const t = tiles[i];
      m.makeScale(t.w,1,t.d).setPosition(t.x+.5,baseY+h/2,t.y+.5);
      mesh.setMatrixAt(i, m);
      const c = interior
        ? new THREE.Color(0xfffcf5).multiplyScalar(.976+hash(t.x,t.y)*.026)
        : wallColor(t.x, t.y, t.ch, t.style);
      t.col = c.clone();
      t.mesh = mesh;
      t.slot = i;
      // 连续墙砖在接缝处共享半格遮挡范围。隔断厚度不同或隔着门洞时不连接。
      const west=tiles[i-1],north=previousRow[t.x];
      previousRow[t.x]=t;
      if(t.w===1&&west?.y===t.y&&west.x===t.x-1&&west.w===1&&west.d===t.d)t.west=west;
      if(t.d===1&&north?.y===t.y-1&&north.d===1&&north.w===t.w)t.north=north;
      t.cover=new THREE.Box3(
        new THREE.Vector3(t.x+.5-t.w/2,baseY,t.y+.5-t.d/2),
        new THREE.Vector3(t.x+.5+t.w/2,baseY+h,t.y+.5+t.d/2)
      ).expandByScalar(-.01);
      mesh.setColorAt(i, c);
      if(t.window){
        const {wy,nx}=t.window,low=wy-.43,high=wy+.43;
        function section(slot,u,y,width,height){
          m.makeScale(nx?t.w:width,height/h,nx?width:t.d)
            .setPosition(t.x+.5+(nx?0:u),baseY+y,t.y+.5+(nx?u:0));
          mesh.setMatrixAt(slot,m);
          mesh.setColorAt(slot,c);
        }
        t.jambs=next;
        section(i,0,low/2,1,low);
        section(next++,0,(high+h)/2,1,h-high);
        for(const side of [-1,1])section(next++,side*.405,wy,.19,.86);
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    return mesh;
  }

  function hideWall(mesh, tiles, i, slot=i){
    const m = new THREE.Matrix4().makeScale(0.0001, 0.0001, 0.0001);
    m.setPosition(tiles[i].x + 0.5, -50, tiles[i].y + 0.5);
    mesh.setMatrixAt(slot, m);
    mesh.instanceMatrix.needsUpdate = true;
  }

  // 下踢脚线与护墙板压顶共用墙面的实例序号和破坏逻辑。每段保留独立面法线。
  function houseTrim(){
    const sections=[[0,.5,.5],[.072,.5,.5],[.079,.494,.494],[.088,.503,.503],
      [.097,.5,.5],[.103,.45,.45],[.754,.45,.45],[.754,.494,.494],[.778,.499,.499],
      [.782,.506,.506],[.812,.506,.506],[.825,.499,.499],[.829,.45,.45]];
    const positions=[],indices=[];
    for(const [depth,w,h] of sections){
      const start=positions.length/3;
      for(const [u,v] of [[-w,-h],[-w,h],[w,h],[w,-h]]){
        positions.push(u,depth-.0485,v);
      }
      if(!start)continue;
      for(let k=0;k<4;k++){
        const a=start+k,b=start+(k+1)%4;
        indices.push(a-4,b-4,b,a-4,b,a);
      }
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    g.setIndex(indices);
    const out=g.toNonIndexed();
    out.computeVertexNormals();
    return out;
  }

  // 以每米墙段为单位挂装，拆墙时连同该段的瓷砖、五金和装饰一并卸下。
  function dressGroundRoom(tile,group){
    const x=tile.x-HOUSE.dx,z=tile.y-HOUSE.dy;
    const bed=z===0&&x>=2&&x<=5;
    const bath=z===8&&x>=8&&x<=11;
    const hooks=z===12&&x>=8&&x<=9;
    const cook=z===0&&x>=17&&x<=19;
    if(!bed&&!bath&&!hooks&&!cook)return false;
    const {Kit,branch}=TIDE_KIT;
    const mount=tile.parlour=branch(group,'home:wall',tile.x+.5,0,tile.y+.5+tile.d/2);
    const k=new Kit(mount,0);
    const oak=0x673a2b,honey=0xb37544,brass=0xd5a450;
    if(bed){
      // 床头两侧的木框延伸到床头柜上方，中间是两幅相接的帆船画。
      k.box(0,.65,.033,.998,1.3,.062,oak,'wood');
      for(let i=0;i<4;i++)k.box((i-1.5)*.25,.66,.07,.238,1.24,.022,0x81503a,'wood');
      k.box(0,1.295,.057,1,.06,.117,honey,'wood');
      if(x===3||x===4){
        const side=x===3?-1:1;
        k.box(0,1.865,.031,.872,.862,.06,oak,'wood');
        k.box(0,1.865,.065,.824,.814,.012,0xffe2b3,'matte');
        k.box(0,1.865,.074,.69,.673,.014,0x91b5b0,'matte');
        k.box(0,1.64,.087,.69,.23,.012,0x325663,'matte');
        if(side===1)k.cyl(.148,2.035,.091,.089,.016,0xffb750,'matte',Math.PI/2);
        const a=side*.085;
        k.panel([[a-.22,1.77,.103],[a-.147,1.682,.103],[a+.153,1.682,.103],
          [a+.219,1.77,.103]],[0,0,1],.006,0x843e2e,'matte');
        k.panel([[a-.172,1.8,.102],[a,1.8,.102],[a,2.116,.102]],
          [0,0,1],.006,0xffebc8,'matte');
        k.panel([[a+.024,1.8,.102],[a+.175,1.8,.102],[a+.024,2.028,.102]],
          [0,0,1],.006,0xe2925a,'matte');
      }
    }else if(hooks){
      k.box(0,1.51,.047,1,.141,.094,oak,'wood');
      k.box(0,1.61,.103,1,.043,.213,honey,'wood');
      for(const u of [-.25,.25]){
        k.box(u,1.497,.146,.024,.024,.111,brass,'metal');
        k.box(u,1.529,.197,.026,.085,.025,brass,'metal');
      }
      if(x===8){
        k.box(.25,1.218,.157,.254,.555,.071,0x386460,'cloth');
        k.box(.25,.96,.16,.258,.043,.077,0xe2af5c,'cloth');
      }
    }else{
      // 洗手盆背板与瓷砖贴合，灶后用相同砖形和较暖的釉色。
      const bottom=cook?.932:.094,rows=cook?4:9;
      k.box(0,bottom+rows*.1,.014,1,rows*.2,.028,0xded5be,'matte');
      for(let j=0;j<rows;j++)for(let i=0;i<3;i++){
        const tint=cook?[0xa3b7a5,0x8da99d]:j===rows-2?[0x296561,0x356e68]:[0xaec6bf,0xbad2c7];
        k.box((i-1)/3,bottom+j*.2+.1,.032,.326,.193,.015,tint[(x+i+j)%2],'ceramic');
      }
      k.box(0,bottom+rows*.2,.038,1,.038,.081,0x325b56,'ceramic');
      if(bath&&x===10){
        k.box(0,1.41,.124,.74,.029,.036,brass,'metal');
        for(const u of [-.34,.34])k.box(u,1.41,.08,.028,.031,.111,brass,'metal');
        k.box(0,1.168,.149,.43,.511,.063,0xf2d9b4,'cloth');
        k.box(0,.985,.183,.43,.037,.007,0x397972,'cloth');
      }
      if(cook&&x>17){
        k.box(0,1.762,.154,1,.047,.305,honey,'wood');
        for(const u of [-.33,.33])k.beam([u,1.521,.048],[u,1.74,.255],.015,brass);
        for(let i=0;i<3;i++){
          const u=.245*(i-1),h=.143+.036*((i+x)%3);
          k.cyl(u,1.785+h/2,.146,.078,h,[0xd29c68,0x718c77,0xf6e0bd][i],'ceramic');
          k.cyl(u,1.789+h,.146,.083,.023,oak,'wood');
        }
      }
    }
    k.finish();
    return true;
  }
  function dressParlour(tiles,group){
    const {Kit,branch}=TIDE_KIT;
    const oak=0x713c29,edge=0xb46e3a,brass=0xd9974a,ink=0x183336,linen=0xffdf9c;
    for(const tile of tiles){
      if(tile.window?.parlour){
        const sash=branch(group,'parlour:sash',tile.x+.5,tile.window.wy,tile.y+.5,tile.window.d.ry);
        tile.parlour=sash;
        const depth=(tile.window.nx?tile.w:tile.d)/2;
        const k=new Kit(sash,0);
        for(const side of [-1,1]){
          for(const face of [-1,1]){
            k.box(.329*side,0,(depth+.01)*face,.066,.924,.058,oak,'wood');
            k.box(0,.447*side,(depth+.01)*face,.722,.052,.058,oak,'wood');
          }
          k.box(0,.425*side,0,.641,.02,depth*2+.009,edge,'wood');
          // Recessed liners and glazing stops sit within the existing opening.
          k.box(.306*side,0,0,.014,.84,depth*2,oak,'wood');
          k.box(.293*side,0,.022,.016,.833,.029,edge,'wood');
          k.box(0,.408*side,.022,.57,.015,.029,edge,'wood');
        }
        k.box(0,-.485,-.038,.837,.054,depth*2+.153,edge,'wood');
        k.box(0,.159,0,.622,.029,.055,oak,'wood');
        k.box(0,0,0,.022,.859,.055,oak,'wood');
        if(tile.y===HY(0)&&tile.x<HX(12)){
          const end=tile.x-HX(8);
          k.box(0,.562,-depth-.083,1,.024,.026,brass,'metal');
          if(end)for(let i=0;i<5;i++){
            const u=-end*(.281+i*.056);
            k.box(u,.106,-depth-.089-.026*(i%2),.073,.911,.06,
              i%2?0x3a655c:0x527e71,'cloth',0,0,end*.055);
          }
        }
        k.finish();
        continue;
      }
      if(dressGroundRoom(tile,group)||tile.y!==HY(8))continue;
      const bay=tile.x-HX(19);
      if(bay<0||bay>4)continue;
      const mount=branch(group,'parlour:'+bay,tile.x+.5,0,tile.y+.5+tile.d*.5+.013);
      tile.parlour=mount;
      const k=new Kit(mount,0);
      const board=(x,y,z,w,h,d,c=oak)=>k.box(x,y,z,w,h,d,c,'wood');
      const pin=(x,y,z,r,c=brass)=>k.cyl(x,y,z,r,.012,c,'metal',Math.PI/2);
      function ledge(y){
        board(0,y,.128,.98,.045,.263);
        board(0,y+.009,.263,.982,.019,.018,edge);
        for(const sign of [-1,1]){
          const x=sign*.329;
          k.box(x,y-.114,.018,.031,.19,.036,brass,'metal');
          k.beam([x,y-.202,.024],[x,y-.029,.195],.012,brass);
        }
      }
      function books(x,y,n){
        const colors=[0xc36741,0x28605f,0xc9a557,0x88312a,0x305064,0xd0b394];
        for(let i=0;i<n;i++){
          const w=.066,h=.18+hash(i,17+bay)*.133;
          const X=x+i*.072,c=colors[(i+bay)%colors.length];
          k.box(X,y+h/2,.113,w,h,.16,c,'matte');
          k.box(X,y+h-.007,.117,w-.012,.013,.124,linen,'matte');
          for(const t of [.14,.78])k.box(X,y+t*h,.195,w-.004,.009,.005,brass,'metal');
        }
      }
      function ivy(x,y,count){
        k.cyl(x,y+.089,.133,.091,.173,0xdc744a,'ceramic',0,0,1.23);
        k.cyl(x,y+.17,.133,.119,.029,0xf59f6b,'ceramic');
        k.cyl(x,y+.187,.133,.099,.01,0x352925,'matte');
        for(let i=0;i<count;i++){
          const a=i*2.399,ux=Math.cos(a),uz=Math.sin(a),h=.25+.095*hash(i,5);
          let p=[x,y+.18,.133];
          for(let j=0;j<4;j++){
            const d=.052*(j+1);
            const q=[x+ux*d,y+h+.076*Math.sin(j*1.19)-.043*j,.144+uz*d*.46+.022*j];
            k.beam(p,q,.004,0x3a6538,'matte');
            k.ellipse(...q,.129,.043,.083,[0x36765b,0x699346,0xa0b950][(j+i)%3],'matte',-a,0,.68-.31*j);
            p=q;
          }
          if(uz<.15)continue;
          const length=5+i%5;
          for(let j=0;j<length;j++){
            const side=j%2?1:-1;
            const q=[p[0]+.024*side,p[1]-.063,.307+.017*Math.sin(j*.73+i)];
            k.beam(p,q,.004,0x2f673c,'matte');
            k.ellipse(q[0]+.034*side,q[1],q[2],.083,.131,.03,j%3?0x42794a:0x90b948,'matte',.23*side,0,side*.73);
            p=q;
          }
        }
      }
      // 北墙从厨房门向东依次是挂画、壁灯、电视上方的双联层板和绿植。
      if(bay===2||bay===3){
        ledge(1.637);
        if(bay===2){books(-.05,1.66,6);ivy(-.306,1.66,6);}
        else{
          books(-.38,1.66,4);
          k.cyl(.162,1.746,.128,.111,.17,0x377775,'ceramic',0,0,.82);
          k.cyl(.162,1.858,.128,.053,.086,0x569486,'ceramic');
          k.cyl(.162,1.902,.128,.064,.012,brass,'metal');
        }
        // A concealed under-shelf lamp grazes the green panelling.
        k.box(0,1.607,.194,.82,.013,.044,0xffc273,'emit');
        const light=LIGHT3.bar(mount,0,1.586,.192,.82,0,1.24,null,null,1.91);
        light.color=0xffae59;light.legacyFloor=0;
      }else if(bay===1){
        // The mount origin is 13 mm in front of the plaster. Seat the
        // backplate into it and carry the shade on a continuous elbow.
        const rose=1.873,reach=.266,lip=1.526;
        k.cyl(0,rose,.001,.113,.036,ink,'metal',Math.PI/2);
        pin(0,rose,.023,.097);
        pin(0,rose,.034,.073,ink);
        for(const side of [-1,1])pin(.083*side,rose,.031,.008,edge);
        const arm=[[0,rose,.033],[0,rose,.199],[0,rose-.009,.232],
          [0,rose-.033,.257],[0,rose-.064,reach],[0,lip+.23,reach]];
        for(let i=1;i<arm.length;i++)k.beam(arm[i-1],arm[i],.019,brass);
        k.cyl(0,lip+.233,reach,.046,.063,ink,'metal');
        k.cyl(0,lip+.218,reach,.104,.052,brass,'metal',0,0,.44);
        k.cyl(0,lip+.191,reach,.109,.018,ink,'metal');
        // Opal glass below a closed cap, with a flared brass skirt.
        k.cyl(0,lip+.099,reach,.137,.175,0xffce85,'emit',0,0,.68);
        for(let i=0;i<8;i++){
          const a=(i+.5)*Math.PI/4,dx=Math.sin(a),dz=Math.cos(a);
          k.beam([.138*dx,lip+.012,reach+.138*dz],
            [.094*dx,lip+.185,reach+.094*dz],.0048,edge);
        }
        k.cyl(0,lip+.009,reach,.147,.022,brass,'metal');
        k.cyl(0,lip-.004,reach,.146,.009,ink,'metal');
        k.ellipse(0,lip-.009,reach,.258,.032,.258,0xffe6b4,'emit');
        // One downward cone just below the diffuser. The same wall tile
        // owns the visual assembly and its light through damage and repair.
        const lamp=LIGHT3.fixture(mount,0,lip-.027,reach,1.16,2.21,false,1.09);
        lamp.color.setHex(0xffbc79);
        lamp.userData.castPoolShadow=true;
      }else if(bay===0){
        // A miniature harbour relief. The sun, headland and sails sit on
        // different planes, with a narrow shadow gap inside the walnut frame.
        board(0,1.42,.026,.895,1.089,.054);
        k.box(0,1.42,.057,.822,1.016,.012,linen,'matte');
        k.box(0,1.42,.066,.727,.923,.012,0x6fb5b4,'matte');
        pin(-.136,1.625,.081,.157,0xffac51);
        const cut=(pts,z,c)=>k.panel(pts.map(([x,y])=>[x,y,z]),[0,0,1],.005,c,'matte');
        cut([[-.361,1.27],[.361,1.27],[.361,1.62],[-.361,1.358]],.093,0x296264);
        k.box(0,1.128,.103,.724,.332,.008,0x153f54,'matte');
        cut([[-.22,1.209],[.178,1.209],[.264,1.258],[-.267,1.258]],.118,0xd96744);
        cut([[-.206,1.287],[.035,1.287],[.035,1.64]],.118,0xffe3a2);
        cut([[.057,1.287],[.221,1.287],[.057,1.526]],.118,0xffbc62);
        for(let i=0;i<9;i++)k.box(.29*Math.sin(i*1.41),1.013+i*.02,.118,.105,.006,.006,0xe5a663,'matte');
      }else{
        ledge(1.243);books(-.368,1.267,5);ivy(.216,1.267,8);
      }
      k.finish();
    }
  }

  function computeBlockStyles(){
    BLOCK_STYLE = [];
    for (let bi = 0; bi < CITY.blocksX.length; bi++){
      for (let bj = 0; bj < CITY.blocksY.length; bj++){
        const [x0, x1] = CITY.blocksX[bi];
        const [y0, y1] = CITY.blocksY[bj];
        let style = STYLES[(bi * 5 + bj * 7 + ((bi + bj) % 3)) % STYLES.length];
        if (bi === 0 && bj === 0) style = 'brick';       // 玩家自己家：红砖
        BLOCK_STYLE.push({ x0, x1, y0, y1, style });
      }
    }
  }

  function styleAt(x, y){
    for (let i = 0; i < BLOCK_STYLE.length; i++){
      const b = BLOCK_STYLE[i];
      if (x >= b.x0 - 1 && x <= b.x1 + 1 && y >= b.y0 - 1 && y <= b.y1 + 1) return b.style;
    }
    return 'concrete';
  }

  function applyStyles(tiles){
    for (let i = 0; i < tiles.length; i++) tiles[i].style = styleAt(tiles[i].x, tiles[i].y);
  }

  function build(root,openings=[]){
    // 抹灰底色沿用原来的 sRGB 配色。颗粒和雨痕交给世界坐标材质，
    // 避免每米重复整张污斑图，或被窗下墙和细窗柱压扁。
    const stucco=new THREE.Color(0x8a7d70);
    if(THREE.ColorManagement.legacyMode)stucco.convertSRGBToLinear();
    const wallMat=new THREE.MeshStandardMaterial({color:0xcbbba8,roughness:.93});
    wallMat.color.multiply(stucco);
    const houseMat=new THREE.MeshStandardMaterial({color:0xd3c7ad,roughness:.88});
    SURFACE3.apply(wallMat,'plaster');
    SURFACE3.apply(houseMat,'interior').tideSurface.housePanel=true;
    const allWalls = collectWalls(MAP[0].grid);
    const inHouse = t => t.x >= HOUSE.dx && t.x <= HOUSE.dx + HOUSE.iw &&
                         t.y >= HOUSE.dy && t.y <= HOUSE.dy + 17;
    const wallTiles = allWalls.filter(t => !inHouse(t));
    const houseWallTiles = allWalls.filter(t => inHouse(t));
    const byCell=new Map(openings.map(it=>[it.y*WORLD_W+it.x,it]));
    for(const tile of allWalls)tile.window=byCell.get(tile.y*WORLD_W+tile.x);
    computeBlockStyles();
    applyStyles(wallTiles);
    applyStyles(houseWallTiles);
    const baseMat = new THREE.MeshStandardMaterial({ color: 0x513827, roughness: 0.68 });

    SURFACE3.apply(baseMat,'wood');
    function makeWallSet(tiles){
      const grp = new THREE.Group();
      const wall = buildWallInstances(tiles,0,WALL_H,tiles===houseWallTiles?houseMat:wallMat,tiles===houseWallTiles);
      grp.add(wall);

      const bgeo = tiles===houseWallTiles?houseTrim():new THREE.BoxGeometry(1, .097, 1);
      const base = new THREE.InstancedMesh(bgeo, baseMat, tiles.length);
      base.frustumCulled = false;
      base.receiveShadow = true;
      const m = new THREE.Matrix4();
      for (let i = 0; i < tiles.length; i++){
        const t = tiles[i];
        m.makeScale(t.w+.017,1,t.d+.017).setPosition(t.x+.5,.0485,t.y+.5);
        base.setMatrixAt(i, m);
      }
      base.instanceMatrix.needsUpdate = true;
      grp.add(base);

      return {group:grp,tiles,wall,base};
    }

    const street=makeWallSet(wallTiles),house=makeWallSet(houseWallTiles);
    dressParlour(house.tiles,house.group);
    root.add(street.group,house.group);
    return {street,house,tiles:wallTiles.concat(houseWallTiles)};
  }
  // Fixed casements. The glazed opening is cut in the actual shadow wall.
  // Each sash, sill and curtain belongs to the same destructible metre of wall.
  function dressLoft(root,tiles){
    const {Kit,branch}=TIDE_KIT;
    const oak=0x72402d,honey=0xb97843,linen=0xffe1ae,gold=0xce9349;
    for(const tile of tiles){
      const x=tile.x-HOUSE.dx,z=tile.y-HOUSE.dy;
      if(z===8&&x>=20&&x<=23){
        const art=tile.parlour=branch(root,'loft:headwall',tile.x+.5,FLOOR1_Y,tile.y+.5+tile.d/2);
        const k=new Kit(art,0);
        // Painted timber panelling, capped at the same height as the headboard.
        k.box(0,.54,.026,.999,1.08,.051,0x395958,'matte');
        for(let i=0;i<5;i++)k.box(-.4+.2*i,.54,.058,.184,1.06,.022,0x486e68,'matte');
        k.box(0,1.088,.049,1,.055,.115,oak,'wood');
        k.box(0,1.12,.049,1,.012,.12,gold,'metal');
        if(x===21||x===22){
          const side=x===21?-1:1;
          k.box(0,1.706,.032,.856,.923,.064,oak,'wood');
          k.box(0,1.706,.069,.794,.86,.013,linen,'matte');
          k.box(0,1.706,.079,.664,.73,.012,0x96bcad,'matte');
          const sun=side<0?-.14:.14;
          k.cyl(sun,1.856,.095,.111,.009,0xf6ad51,'matte',Math.PI/2);
          for(let i=0;i<3;i++){
            const y=1.656-i*.103;
            k.panel([[-.332,1.341],[.332,1.341],[.332,y-.08],[side*.13,y+.093],[-.332,y+.02]]
              .map(([u,v])=>[u,v,.107+i*.012]),[0,0,1],.005,[0x577d71,0x35605d,0x1c4041][i],'matte');
          }
        }
        k.finish();
        continue;
      }
      const start=z===0?(x<10?4:x<21?17:21):z===15?(x<16?8:21):-1;
      if(start<0||x<start||x>=start+3)continue;
      const wy=1.476,face=z===15?-1:1,depth=tile.d/2;
      tile.window={wy,nx:0};
      const group=tile.parlour=branch(root,'loft:sash',tile.x+.5,FLOOR1_Y+wy,tile.y+.5);
      const k=new Kit(group,0);
      k.glass(0,0,0,.626,.862,0xb4d4da);
      for(const s of [-1,1]){
        k.box(.327*s,0,0,.052,.936,tile.d+.062,oak,'wood');
        k.box(0,.449*s,0,.706,.048,tile.d+.064,oak,'wood');
        k.box(.3*s,0,0,.022,.853,.115,honey,'wood');
      }
      k.box(0,.128,0,.609,.034,.069,oak,'wood');
      k.box(0,0,0,.024,.849,.057,oak,'wood');
      k.box(0,-.498,0,.97,.059,tile.d+.324,honey,'wood');
      if(z===15){
        // Tied-back curtain folds keep the centre lights unobstructed.
        const edge=x-start-1;
        k.box(0,.613,-depth-.105,1,.033,.034,gold,'metal');
        if(edge){
          for(let i=0;i<6;i++){
            const u=edge*(.315+i*.051),v=-depth-.113-.025*(i%2);
            k.box(u,.048,v,.068,1.094,.067,i%2?0x285954:0x43756a,'cloth',0,0,-edge*.071);
            k.box(u,-.66,v,.069,.355,.069,i%2?0x285954:0x43756a,'cloth',0,0,edge*.19);
          }
          k.box(edge*.409,-.477,-depth-.142,.329,.059,.124,gold,'cloth');
        }
      }else{
        // A short Roman blind above the worktops.
        for(let i=0;i<4;i++)k.box(0,.483-i*.039,face*(depth+.052+.012*(i%2)),.936,.055,.054,i===3?0x996037:linen,'cloth');
      }
      k.finish();
    }
  }
  function loft(root,w,h){
    const tiles=collectWalls(MAP[1].grid,(x,y)=>
      x>=HOUSE.dx && x<HOUSE.dx+w && y>=HOUSE.dy && y<HOUSE.dy+h);
    dressLoft(root,tiles);
    const mat=new THREE.MeshStandardMaterial({color:0xbbab91,roughness:.91});
    SURFACE3.apply(mat,'loftWall');
    const wall=buildWallInstances(tiles,FLOOR1_Y,ATTIC_H,mat,true);
    root.add(wall);
    return {tiles,wall};
  }
  function sync({tiles,wall,base},grid,broken){
    for(let i=0;i<tiles.length;i++){
      const tile=tiles[i];
      if(tile.dead||isWallChar(grid[tile.y][tile.x]))continue;
      tile.dead=true;
      if(tile.parlour)tile.parlour.visible=false;
      hideWall(wall,tiles,i);
      if(tile.jambs!=null)for(let j=0;j<3;j++)hideWall(wall,tiles,i,tile.jambs+j);
      if(base)hideWall(base,tiles,i);
      broken(tile);
    }
  }
  const joint=new THREE.Box3();
  function prepareCover({tiles,wall}){
    if(!wall.visible||!wall.parent.visible||BuildingCuts.pierced(wall))return;
    for(const t of tiles){
      if(t.dead||t.window)continue;
      VISIBILITY3.wall(t.cover);
      // 两条边分开算，不能用拐角两块砖的外包矩形填上空缺的对角格。
      if(t.west&&!t.west.dead&&!t.west.window){
        joint.copy(t.cover).min.x-=.5;
        VISIBILITY3.wall(joint);
      }
      if(t.north&&!t.north.dead&&!t.north.window){
        joint.copy(t.cover).min.z-=.5;
        VISIBILITY3.wall(joint);
      }
    }
  }
  return {isWallChar,build,loft,sync,prepareCover};
}
