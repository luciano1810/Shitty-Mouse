// Explain the first divergence instead of printing a multi-megabyte deep diff.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {gunzipSync} = require('node:zlib');
const base = path.resolve(__dirname, '../../tests/fixtures');

function compare(expected, actual, location = '$') {
  if (Object.is(expected,actual)) return;
  if (expected && actual && typeof expected === 'object' && typeof actual === 'object' &&
      Array.isArray(expected) === Array.isArray(actual)) {
    for (const key of new Set([...Object.keys(expected),...Object.keys(actual)])) {
      compare(expected[key],actual[key],location+(Array.isArray(expected)?'['+key+']':'.'+key));
    }
    return;
  }
  throw new Error(location+' changed from '+JSON.stringify(expected)?.slice(0,220)+' to '+JSON.stringify(actual)?.slice(0,220));
}

function reference(out,isolateGraphics=false) {
  for (const name of ['buildings','boot',isolateGraphics?'trace-game':'trace']) {
    // 仅逐帧玩法对照使用同户型的原版。建筑与开机快照仍来自未改的 83dccef。
    const layout=name==='trace-game'?'home':'p0';
    const expected = JSON.parse(gunzipSync(fs.readFileSync(path.join(base,layout,name+'.json.gz'))));
    const actual = JSON.parse(fs.readFileSync(path.join(out,name+'.json')));
    compare(expected,actual,name);
    console.log('PASS',name,'against 83dccef',layout);
  }
  compare([],JSON.parse(fs.readFileSync(path.join(out,'diagnostics.json'))),'diagnostics');
}
if (require.main === module) reference(process.argv[2] || 'verification/replay',process.argv.includes('--game-rng'));
module.exports = {compare,reference};
