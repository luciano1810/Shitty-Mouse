"""Bake the viewer's text panels into the static GLB, including CJK lettering."""
import base64
import gzip
import json
import struct


def write_model(page, destination):
    # Always begin with the embedded geometry. This keeps partial rerenders idempotent.
    raw=gzip.decompress(base64.b64decode(page.evaluate('source')))
    size=struct.unpack_from('<I',raw,12)[0]
    doc=json.loads(raw[20:20+size])
    binary=bytearray(raw[28+size:])
    signs=page.evaluate("""texts.map((t,i)=>{
        t.updateMatrix()
        const geo=t.geometry.clone().applyMatrix4(t.matrix)
        const a=geo.attributes
        return {layer:labels[i].key,title:labels[i].text,vertices:[...a.position.array],
                normals:[...a.normal.array],uv:[...a.uv.array].map((v,j)=>j%2?1-v:v),
                indices:[...geo.index.array],png:t.material.map.image.toDataURL().split(',')[1]}
    })""")
    def add(key,entry):
        table=doc.setdefault(key,[])
        table.append(entry)
        return len(table)-1
    def view(data,**kw):
        start=len(binary)
        binary.extend(data)
        binary.extend(bytes(-len(binary)%4))
        return add('bufferViews',dict(buffer=0,byteOffset=start,byteLength=len(data),**kw))
    def attribute(array,dim=3,bounds=False):
        buf=struct.pack('<'+('I' if dim==1 else 'f')*len(array),*array)
        rec=dict(bufferView=view(buf,target=34963 if dim==1 else 34962),componentType=5125 if dim==1 else 5126,
                 count=len(array)//dim,type=['','SCALAR','VEC2','VEC3'][dim])
        if bounds:
            rec.update(min=[min(array[j::dim]) for j in range(dim)],max=[max(array[j::dim]) for j in range(dim)])
        return add('accessors',rec)
    meshes={m['name']:m for m in doc['meshes']}
    ink={}
    doc['extensionsUsed']=['KHR_materials_unlit']
    for s in signs:
        if s['png'] not in ink:
            image=add('images',dict(bufferView=view(base64.b64decode(s['png'])),mimeType='image/png',name=s['title']))
            tex=add('textures',dict(source=image))
            ink[s['png']]=add('materials',dict(name=s['title'],doubleSided=True,alphaMode='MASK',alphaCutoff=.35,
                extensions={'KHR_materials_unlit':{}},pbrMetallicRoughness=dict(baseColorTexture=dict(index=tex),metallicFactor=0)))
        attrs=dict(POSITION=attribute(s['vertices'],bounds=True),NORMAL=attribute(s['normals']),TEXCOORD_0=attribute(s['uv'],2))
        meshes[s['layer']]['primitives'].append(dict(attributes=attrs,indices=attribute(s['indices'],1),material=ink[s['png']]))
    doc['buffers'][0]['byteLength']=len(binary)
    text=json.dumps(doc,separators=(',',':'),ensure_ascii=False).encode()
    text+=b' '*(-len(text)%4)
    head=struct.pack('<4sIII4s',b'glTF',2,28+len(text)+len(binary),len(text),b'JSON')
    destination.write_bytes(head+text+struct.pack('<I4s',len(binary),b'BIN\0')+binary)
