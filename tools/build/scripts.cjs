// manifest.json owns the order. Never topologically sort side-effectful scripts.
// Edit path/late in that file; --sync derives the other fields and list.
// The fast check (default) needs only built-in Node modules, even in a clean tree.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const root = path.resolve(__dirname,'../..');
const manifestPath = path.join(__dirname,'manifest.json');
const read = () => JSON.parse(fs.readFileSync(manifestPath,'utf8'));
const requireOk = (condition, reason) => { if (!condition) throw new Error(reason); };
const all = m => [...m.scripts,...m.diagnostics];
const digest = src => createHash('sha256').update(src).digest('hex');

function validate(m) {
  const records = all(m);
  const paths = new Set(), providers = new Map(), index = new Map();
  requireOk(m.bootstrap === m.scripts[0]?.path, 'First script must be '+m.bootstrap+' before preference injection');
  for (const [i,record] of records.entries()) {
    const file = record.path;
    requireOk(!paths.has(file),'Duplicate script '+file);
    paths.add(file);
    index.set(record,i);
    for (const name of record.provides) {
      requireOk(!providers.has(name),'Duplicate provider of '+name+': '+providers.get(name)?.path+' and '+file);
      providers.set(name,record);
    }
  }
  function provider(record,name,chain) {
    const dep = providers.get(name);
    const label = chain.map(d=>d.path).concat(name).join(' -> ');
    requireOk(dep, 'Missing dependency '+label);
    requireOk(index.get(record)>=m.scripts.length || index.get(dep)<m.scripts.length,
      'Release depends on editor diagnostic '+label+' ('+dep.path+')');
    return dep;
  }
  function checkCalls(record) {
    const visited=new Set();
    function call(name,chain) {
      if (visited.has(name) || m.external.includes(name)) return;
      visited.add(name);
      const source=provider(record,name,[record]);
      const factory=source.factories?.[name];
      if (!factory) return;
      const step=chain.concat(source.path+'#'+name);
      for (const ref of factory.deps) {
        if (m.external.includes(ref)) continue;
        const dep=provider(record,ref,[source]);
        requireOk(index.get(dep)<index.get(record),
          'Initialization order: '+step.concat(ref,dep.path).join(' -> '));
      }
      for (const ref of factory.calls) call(ref,step);
    }
    for (const name of record.calls||[]) call(name,[record.path]);
  }
  // Same-layer imports are allowed. Data goes into the app before world assembly.
  const layers = {
    core: ['core'],
    sim: ['core','sim'],
    worldgen: ['core','sim','worldgen'],
    audio: ['core','sim','audio'],
    render: ['core','sim','worldgen','render'],
    content: ['core','sim','worldgen','render','audio','content']
  };
  // Check deferred references as well as initializers, including typeof probes.
  for (const r of records) {
    const layer=r.path.split('/');
    if (index.get(r)<m.scripts.length) requireOk(
      layer[0]==='vendor'||layer[0]==='src'&&(layer[1]==='app'||Object.hasOwn(layers,layer[1])),
      'Script outside the production layers: '+r.path);
    if (layer[0]!=='src' || !layers[layer[1]]) continue;
    for (const name of [...r.deps,...r.runtime,...r.optional]) {
      if (name==='module' || r.path===m.bootstrap && name==='__canvas') continue;
      const dep=providers.get(name)?.path;
      if (name==='THREE' && dep?.endsWith('/three.min.js') && layers[layer[1]].includes('render')) continue;
      requireOk(layers[layer[1]].some(dir=>dep?.startsWith('src/'+dir+'/')),
        'Forbidden layer dependency '+r.path+' -> '+name+' ('+(dep||'external')+')');
    }
  }
  const visited = new Set(), stack = [];
  function visit(record) {
    if (visited.has(record)) return;
    requireOk(!stack.includes(record),'Initialization cycle: '+stack.concat(record).map(d=>d.path).join(' -> '));
    stack.push(record);
    for (const name of record.deps) visit(provider(record,name,stack));
    stack.pop();
    visited.add(record);
  }
  records.forEach(visit);
  for (const record of records) {
    for (const name of record.deps) {
      const dep = providers.get(name);
      requireOk(index.get(dep)<index.get(record),'Initialization order: '+record.path+' -> '+name+' -> '+dep.path);
    }
    checkCalls(record);
    for (const name of record.runtime) provider(record,name,[record]);
    for (const name of record.optional) {
      requireOk(m.external.includes(name)||providers.has(name),'Unclassified capability: '+record.path+' -> '+name);
    }
  }
  requireOk(providers.get('Tide')===m.scripts[0],'Bootstrap must provide Tide');
  for (const name of ['tideBoot','tideTick','tideMap','tidePrepare']) {
    requireOk(providers.has(name) && index.get(providers.get(name))<m.scripts.length,'Host -> missing '+name);
  }
  return paths;
}

function discover(dir) {
  const base = path.join(root,dir);
  if (!fs.existsSync(base)) return [];
  return fs.readdirSync(base,{withFileTypes:true}).flatMap(item=>{
    const file=dir+'/'+item.name;
    return item.isDirectory() ? discover(file) : file.endsWith('.js') ? [file] : [];
  });
}
function format(m) {
  const rows = items => '[\n    '+items.map(o=>JSON.stringify(o)).join(',\n    ')+'\n  ]';
  return '{\n  "bootstrap": '+JSON.stringify(m.bootstrap)+',\n  "external": '+JSON.stringify(m.external)+
    ',\n  "scripts": '+rows(m.scripts)+',\n  "diagnostics": '+rows(m.diagnostics)+'\n}\n';
}
function check({sync=false,refresh=false}={}) {
  const m=read();
  const {inspect}=sync ? require('./analyze.cjs') : {};
  for (const r of all(m)) {
    const file=path.join(root,r.path);
    requireOk(fs.existsSync(file),'Missing script '+r.path);
    const source=fs.readFileSync(file,'utf8').replace(/\r\n/g,'\n');
    const stamp=digest(source);
    if (sync && (refresh || r.sha256!==stamp)) {
      const {exports,uses,calls=[],factories={}}=inspect(r.path,source);
      if (calls.length) r.calls=calls;
      else delete r.calls;
      if (Object.keys(factories).length) r.factories=factories;
      else delete r.factories;
      r.provides=exports;
      r.deps=[];r.runtime=[];r.optional=[];
      for (const [name,weight] of uses) {
        if (r.provides.includes(name)) continue;
        if (!weight || m.external.includes(name)) r.optional.push(name);
        else if (weight===2&&!r.late?.[name]) r.deps.push(name);
        else r.runtime.push(name);
      }
      r.sha256=stamp;
    }
    requireOk(stamp===r.sha256,'Stale declarations for '+r.path+'; run node tools/build/scripts.cjs --sync');
  }
  const declared=validate(m);
  for (const file of ['game','runtime','src','vendor','tests/harness'].flatMap(discover)) {
    requireOk(declared.has(file),'Unregistered script '+file);
  }
  for (const [file,records] of [['runtime/scripts.lst',m.scripts],['tests/harness/scripts.lst',m.diagnostics]]) {
    const list = records.map(r=>r.path+'\n').join('');
    const output = path.join(root,file);
    if (sync) fs.writeFileSync(output,list);
    else requireOk(fs.readFileSync(output,'utf8').replace(/\r\n/g,'\n')===list,'Stale '+file);
  }
  if (sync) fs.writeFileSync(manifestPath,format(m));
  return m;
}
if (require.main===module) {
  const refresh=process.argv.includes('--refresh');
  const m=check({sync:refresh||process.argv.includes('--sync'),refresh});
  console.log(m.scripts.length+' scripts, '+m.diagnostics.length+' diagnostics. Bootstrap: '+m.bootstrap);
}
module.exports={root,read,check,validate};
