function facadeMaterials(state){
  const {mixHex} = ColorHex;
  function makeMaterials(){
    const mats = {
      wall: new THREE.MeshStandardMaterial({
        color: 0x5e5e5e, vertexColors: true, roughness: 0.93, metalness: 0.02
      }),
      glass: new THREE.MeshStandardMaterial({
        color: 0x66727c, vertexColors: true, roughness: 0.3, metalness: 0.38
      }),
      metal: new THREE.MeshStandardMaterial({
        color: 0x505050, vertexColors: true, roughness: 0.62, metalness: 0.35
      }),
      win: windowGlass(),
      neon: new THREE.MeshBasicMaterial({
        vertexColors: true, fog: true, toneMapped: false, color: 0xffffff
      }),
      beacon: new THREE.MeshBasicMaterial({
        color: 0xff3b2f, fog: true, toneMapped: false
      }),
      sign: [],
      bill: [],
      lod1: {}
    };
    mats.brick=mats.wall.clone();
    SURFACE3.group(mats,{wall:'plaster',brick:'stone',metal:'metal',glass:'glass'});
    for (const a of state.signAtlases){
      mats.sign.push(new THREE.MeshBasicMaterial({
        map: a.tex, transparent: true, alphaTest: 0.02, depthWrite: true,
        side: THREE.FrontSide, fog: true, toneMapped: false
      }));
    }
    for (const a of state.billAtlases){
      mats.bill.push(new THREE.MeshBasicMaterial({
        map: a.tex, transparent: true, alphaTest: 0.02, depthWrite: true,
        side: THREE.FrontSide, fog: true, toneMapped: false
      }));
    }
    for (const type of ['glass', 'brick', 'stone', 'concrete', 'metal', 'neon']){
      for (let v = 0; v < 4; v++){
        const lc = type==='glass'?0xabbabd:0xc4c3bd;
        const m = new THREE.MeshStandardMaterial({
          color: lc, emissive: 0xffffff,
          emissiveIntensity: .86, vertexColors: true,
          roughness: type === 'glass' ? 0.62 : 0.86,
          metalness: type === 'metal' ? 0.24 : (type === 'glass' ? 0.08 : 0.02)
        });
        // 中景窗格的材质响应与近景幕墙、金属板和砌体一致。
        const finish=type==='glass'?'glass':type==='metal'?'metal':(type==='brick'||type==='stone')?'stone':'plaster';
        SURFACE3.apply(m,finish);
        m.tideSurface.facade={pitch:0,strip:v};
        mats.lod1[type + ':' + v] = m;
      }
    }
    return mats;
  }

  function lod1Tint(b){
    let t = mixHex(b.style.base, 0xffffff, b.style.facade === 'glass' ? 0.34 : 0.26);
    if (b.districtKind === 'residential') t = mixHex(t, 0xd8b090, 0.2);
    return t;
  }
  return {lod1Tint, makeMaterials};
}
