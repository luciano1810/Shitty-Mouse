// Static analysis for Tide's shared classic-script scope. Consumers only need
// Node to check a release. Regenerating after a source change uses npm ci --prefix tools.
'use strict';
const acorn = require('acorn');
const walk = require('acorn-walk');
const {analyze} = require('eslint-scope');
const globals = new Set(('undefined Infinity NaN globalThis Boolean Number String BigInt Object Date Math ' +
  'Array ArrayBuffer BigInt64Array BigUint64Array Int8Array Int16Array Int32Array Uint8Array Uint16Array Uint32Array ' +
  'Uint8ClampedArray Float32Array Float64Array DataView Error RangeError TypeError SyntaxError ReferenceError ' +
  'Function Proxy Reflect Symbol RegExp JSON Map Set WeakMap WeakSet Promise WeakRef FinalizationRegistry ' +
  'Intl parseInt parseFloat isNaN isFinite encodeURIComponent decodeURIComponent decodeURI encodeURI ' +
  '__bridge __ink').split(' '));

function inspect(file, source) {
  if (file.endsWith('/three.min.js')) return {exports: ['THREE'], uses: []};
  const tree = acorn.parse(source,{ecmaVersion:2023,ranges:true});
  const scope = analyze(tree,{ecmaVersion:2023,sourceType:'script',optimistic:true,ignoreEval:true}).globalScope;
  const exports = new Set(scope.variables.map(v=>v.name));
  const references = new Set(scope.through.map(r=>r.identifier));
  const uses = new Map();
  const parents = new WeakMap(), eager = new Set([tree]), calls = new Map(), bindings = new Map();
  const frames = new WeakMap([[tree,tree]]);
  const functions=new Map();
  const isFunction = n => n && (/Function(Expression|Declaration)$/.test(n.type));
  // Discover direct calls to locally declared initializers as well as IIFEs.
  for (const s of collectScopes(scope)) for (const variable of s.variables) {
    const def = variable.defs[0]?.node;
    const fn = def?.type === 'VariableDeclarator' ? def.init : def;
    if (isFunction(fn)) {
      if (s===scope) functions.set(variable.name,fn);
      for (const ref of variable.references) bindings.set(ref.identifier,fn);
    }
  }
  function* collectScopes(s) {
    yield s;
    for (const child of s.childScopes) yield* collectScopes(child);
  }
  function visit(node, parent, frame, type=node.type) {
    if (node !== parent) {
      parents.set(node,parent);
      if (isFunction(node)) frame = node;
      frames.set(node,frame);
      if (node.type==='CallExpression') {
        const fn = isFunction(node.callee) ? node.callee : bindings.get(node.callee);
        // A UMD entry passes its factory as a parameter, then invokes it.
        if (isFunction(node.callee)) node.arguments.forEach((arg,i)=>{
          if (isFunction(arg) && node.callee.params[i]?.name==='factory') {
            if (!calls.has(frame)) calls.set(frame,[]);
            calls.get(frame).push(arg);
          }
        });
        // The encounter director runs its content factory during registration.
        const registration = node.callee.type==='MemberExpression' &&
          node.callee.object.name==='Encounters' && node.callee.property.name==='register';
        const init = registration ? node.arguments[1] : fn;
        if (isFunction(init)) {
          if (!calls.has(frame)) calls.set(frame,[]);
          calls.get(frame).push(init);
        }
      }
    }
    walk.base[type](node,null,(child,_,override)=>visit(child,node,frame,override));
  }
  visit(tree,null,tree);
  function reachable(start) {
    for (const frame of start) for (const callee of calls.get(frame)||[]) start.add(callee);
    return start;
  }
  reachable(eager);
  // Capture direct calls into another file. Only the factory body runs at
  // construction. References inside returned methods stay deferred.
  const frameRefs=new Map();
  function dependencies(frames) {
    const deps=new Set(),called=new Set();
    for (const frame of frames) for (const {name,call} of frameRefs.get(frame)||[]) {
      deps.add(name);
      if (call) called.add(name);
    }
    return {deps:[...deps].sort(),calls:[...called].sort()};
  }

  function use(name, node) {
    if (globals.has(name)) return;
    const parent = parents.get(node);
    const check = parent?.type==='UnaryExpression' && parent.operator==='typeof';
    if (!check) {
      const frame=frames.get(node);
      if (!frameRefs.has(frame)) frameRefs.set(frame,[]);
      frameRefs.get(frame).push({name,call:parent?.callee===node});
    }
    const weight = check ? 0 : eager.has(frames.get(node)) ? 2 : 1;
    if ((uses.get(name) ?? -1) < weight) uses.set(name,weight);
  }
  for (const node of references) {
    const p=parents.get(node);
    if (!p) continue;
    // A lexical binding is visible to the following scripts, but need not be a
    // property of the host object. Reject a stale global lookup during sync.
    if (['window','globalThis','self'].includes(node.name) &&
        p.type==='MemberExpression' && p.object===node) {
      throw new Error(file+': use a declared dependency instead of '+source.slice(p.start,p.end));
    }
    use(node.name,node);
  }
  const factories={};
  for (const [name,fn] of functions) {
    const refs=dependencies(reachable(new Set([fn])));
    if (refs.deps.length) factories[name]=refs;
  }
  return {exports:[...exports].sort(),uses:[...uses].filter(([n])=>!exports.has(n)).sort(),
    calls:dependencies(eager).calls,factories};
}
module.exports={inspect};
