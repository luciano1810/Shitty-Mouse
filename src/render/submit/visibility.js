// Keep the unsplit model for sight rays, interaction and damage. Only the
// render adapter needs spatial ranges. A street full of props must not be
// visible just because one kerb near the camera intersects the frustum.
const VISIBILITY3=(()=>{
  function register(mesh,parts,finish){
    const g=mesh.geometry;
    if(!g.index||g.index.count<12288||parts.size<8)return;
    const buckets=new Map(),owners=new Map(),pos=g.attributes.position.array;
    let indices=0,vertices=0;
    // A balcony may be indexed separately from the wall below it.
    const size=g.index.count>180000?14:23;
    for(const [owner,list] of parts){
      let cell;
      for(const r of list){
        if(r.fin!==finish)continue;
        if(!cell){
          const loc=owner.tile||owner.o||owner;
          const x=Number.isFinite(loc.x)?loc.x:pos[3*r.start];
          const z=Number.isFinite(loc.y)?loc.y:pos[3*r.start+2];
          const key=Math.floor(x/size)+':'+Math.floor(z/size);
          cell=buckets.get(key);
          if(!cell){
            cell={bounds:new THREE.Box3(),runs:[],n:0,count:0,last:0,dirty:0};
            buckets.set(key,cell);
          }
          owners.set(owner,cell);
        }
        // Each primitive is indexed only within its own vertex range.
        const prev=cell.runs.at(-1);
        if(prev&&prev.start+prev.count===r.start&&prev.index+prev.length===r.index){
          prev.count+=r.count;prev.length+=r.length;
        }else cell.runs.push({start:r.start,count:r.count,index:r.index,length:r.length});
        cell.n+=r.count;cell.count+=r.length;
        vertices+=r.count;indices+=r.length;
      }
    }
    // Never drop unowned details if a painter adds decoration outside a range.
    if(indices!==g.index.count||vertices!==g.attributes.position.count||buckets.size<2)return;
    const cells=Array.from(buckets.values());
    const superMap=new Map();
    for(const c of cells){
      const {min,max}=c.bounds;
      for(const r of c.runs){
        for(let i=r.start*3,end=(r.start+r.count)*3;i<end;i+=3){
          const x=pos[i],y=pos[i+1],z=pos[i+2];
          if(x<min.x)min.x=x;if(x>max.x)max.x=x;
          if(y<min.y)min.y=y;if(y>max.y)max.y=y;
          if(z<min.z)min.z=z;if(z>max.z)max.z=z;
        }
      }
      c.bounds.expandByScalar(.035);
      const gx=Math.floor((min.x+max.x)*.5/(size*4)),gz=Math.floor((min.z+max.z)*.5/(size*4));
      const gkey=gx+':'+gz;
      let grp=superMap.get(gkey);
      if(!grp){grp={bounds:new THREE.Box3(),cells:[]};superMap.set(gkey,grp);}
      grp.bounds.union(c.bounds);
      grp.cells.push(c);
    }
    const groups=superMap.size>=2&&cells.length>=12?Array.from(superMap.values()):null;
    mesh._tideSplit={cells,groups,owners,source:g,p:g.attributes.position.version,c:g.attributes.color.version};
  }
  function changed(mesh,owner,attr){
    const split=mesh._tideSplit;
    if(!split)return;
    const c=split.owners.get(owner);
    if(!c)return;
    const field=attr==='position'?'p':'c',mask=field==='p'?1:2;
    const version=mesh.geometry.attributes[attr].version;
    if(version!==split[field]+1)for(const other of split.cells)other.dirty|=mask;
    c.dirty|=mask;split[field]=version;
  }
  function compact(c,source){
    const fresh=!c.g;
    if(!fresh&&!c.dirty)return c.g;
    if(fresh){
      const indices=c.n<65535?new Uint16Array(c.count):new Uint32Array(c.count);
      const attributes={};
      for(const k of ['position','normal','color','uv']){
        const n=source.attributes[k].itemSize;
        attributes[k]=new THREE.BufferAttribute(new Float32Array(n*c.n),n);
      }
      c.g={attributes,index:new THREE.BufferAttribute(indices,1)};
    }
    const a=c.g.attributes,idx=c.g.index.array,src=source.index.array;
    let base=0,at=0;
    const keys=fresh?['position','normal','color','uv']:c.dirty===3?['position','color']:c.dirty===2?['color']:['position'];
    for(const r of c.runs){
      for(const k of keys){
        const n=a[k].itemSize,d=source.attributes[k].array;
        a[k].array.set(d.subarray(r.start*n,(r.start+r.count)*n),base*n);
      }
      if(fresh){
        const delta=base-r.start;
        for(let i=r.index,end=i+r.length;i<end;i++)idx[at++]=src[i]+delta;
      }
      base+=r.count;
    }
    // The source's off-map sentinel must not inflate the shadow caster AABB.
    if(fresh||c.dirty&1){
      const p=a.position.array,lo=c.bounds.min;
      for(let i=1;i<p.length;i+=3)if(p[i]===-420){p[i-1]=lo.x;p[i]=lo.y;p[i+1]=lo.z;}
    }
    if(!fresh)for(const k of keys)a[k].needsUpdate=true;
    c.dirty=0;
    return c.g;
  }
  return {register,changed,compact};
})();
