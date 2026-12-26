"""Measure the production submission bridge inside an isolated art capture only."""
import re


def meter(dest, labels):
    if not any(name.startswith(('stress-', 'rush-', 'panorama-', 'salvage-', 'stampede-')) for name in labels):
        return

    def instrument(file, edits):
        path = dest / file
        src = path.read_text()
        for anchor, replacement in edits:
            if src.count(anchor) != 1:
                raise ValueError(f"Moved measurement point in {file}: {anchor}")
            src = src.replace(anchor, replacement)
        path.write_text(src)

    # Counters live outside the scene tree and hold no strong model, node or texture references.
    globals_js = """globalThis.fieldMeter={made:[0,0,0,0,0],freed:[0,0,0,0,0],uploads:0,
      cold:0,instances:0,shadows:0,shadowOnly:0,obscured:0,lookups:0,
      rooms:{placed:0,reused:0,discarded:0,built:0,peak:0},
      atlases:{},decodes:{},parts:{},decodedBytes:0,textureSizes:{},uploadPixels:0};
    """
    path = dest / 'src/render/assets/library.js'
    source = path.read_text()
    if not re.search(r'function modelLibrary\(library\)', source):
        raise ValueError("Model library function moved")
    source = re.sub(r'=modelLibrary\((\w+Library)\)', r"=modelLibrary(\1,'\1')", source)
    source = source.replace('function modelLibrary(library){', globals_js + """
function modelLibrary(library,book){
    const log=fieldMeter;
    function record(level,id,n){
      const k=book+'/'+id+'/'+n;
      log.decodes[k]=(log.decodes[k]||0)+1;
      const geo=decode(level);
      log.decodedBytes+=geo.index.array.byteLength+
        Object.values(geo.attributes).reduce((a,b)=>a+b.array.byteLength,0);
      return geo;
    }
    """).replace('if(models.has(id))return models.get(id);', """
    const k=book+'/'+id;
    log.parts[k]=(log.parts[k]||0)+1;
    if(models.has(id))return models.get(id);""").replace('const geometry=decode(levels[0]);',
        'const geometry=record(levels[0],id,0);').replace('cached??=decode(level);',
        'cached??=record(level,id,i);').replace('t.flipY=false;',
        "t._fieldPage=book+(color?'/color':'/surface');t.flipY=false;")
    path.write_text(source)
    instrument('src/render/submit.js', [
        ('records.register(entry,{kind,id:entry.id});', 'fieldMeter.made[kind]++;records.register(entry,{kind,id:entry.id});'),
        ('__bridge(15,new Uint32Array(retired));',
         'for(let i=0;i<retired.length;i+=2)fieldMeter.freed[retired[i]]++;__bridge(15,new Uint32Array(retired));'),
        ('const we=world.elements;', '''
    if(castShadow)fieldMeter.shadows++;
    if(o._shadowOnly||o._boxFlags===5)fieldMeter.shadowOnly++;
    fieldMeter.instances+=instCount;
    const we=world.elements;'''),
        ('__bridge(5,queue,count,frustum);', '''
    fieldMeter.cold=gpu.coldUploadMs;fieldMeter.submits=count/20;fieldMeter.triangles=tri;
    __bridge(5,queue,count,frustum);''')
    ])
    instrument('src/render/submit/visibility.js', [
        ('function covered(box,eye){', """
  function covered(box,eye){
    fieldMeter.lookups++;
    const hidden=visibilityResult(box,eye);
    if(hidden)fieldMeter.obscured++;
    return hidden;
  }
  function visibilityResult(box,eye){""")
    ])
    instrument('src/render/submit/materials.js', [
        ('__bridge(3,a.id,img.width,img.height,data,+t.flipY,+!!img.png,+!!mip);', '''
      fieldMeter.uploads++;
      if(a.version<0){
        const tag=img.width+'x'+img.height;
        fieldMeter.textureSizes[tag]=(fieldMeter.textureSizes[tag]||0)+1;
        fieldMeter.uploadPixels+=img.width*img.height;
      }
      if(t._fieldPage){
        const v=fieldMeter.atlases[t._fieldPage]??={uploads:0,w:img.width,h:img.height};
        v.uploads++;
      }
      __bridge(3,a.id,img.width,img.height,data,+t.flipY,+!!img.png,+!!mip);''')
    ])
    instrument('src/app/world/rooms.js', [
        ('entry.built.dispose();', 'fieldMeter.rooms.discarded++;entry.built.dispose();'),
        ('if(room.sig===sig){', 'if(room.sig===sig){fieldMeter.rooms.reused++;'),
        ('if(cache.size>capacity)discard(cache.keys().next().value);',
         'if(cache.size>capacity)discard(cache.keys().next().value);fieldMeter.rooms.placed++;fieldMeter.rooms.peak=Math.max(fieldMeter.rooms.peak,cache.size);'),
        ('room.advance=null;', 'fieldMeter.rooms.built++;room.advance=null;')
    ])
    instrument('src/app/buildings/ruins.js', [
        ('return {collapse,chip,broken,reset};', 'return {collapse,chip,broken,reset,sites};')
    ])
    if any(k.startswith('panorama-') for k in labels):
        # Skip the storyline prerequisites only. Start the ordinary wave and camera,
        # then let its own tick perform every impact, settlement and game-over.
        instrument('src/content/powerplant.js', [
            ('return {tick,reset,staffPost,drop,', 'return {startWave,tick,reset,staffPost,drop,')
        ])
