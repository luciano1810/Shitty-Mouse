// Replay the recorded crossing samples without advancing the simulation.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const Tide = {};
const read = name => fs.readFileSync(path.resolve(__dirname, name), 'utf8');
require('node:vm').runInNewContext(read('flight_checks.js'), {Tide, TIDE_SITE:{terminal:{}}});
const file = process.argv[2];
assert(file, 'Usage: node tools/checks/check_doors.cjs <boarding-report.json>');
const record = JSON.parse(fs.readFileSync(file, 'utf8'));
assert.equal(record.failures, 0);
assert.equal(record.samples.travelers.length, 6);
const seen = new Set();
const evidence = [];
for (const person of record.samples.travelers) {
  const {gate, seat, doors, ticket, events} = person;
  assert(['01','02'].includes(gate));
  assert.equal(ticket, gate);
  assert.deepEqual(events, ['ticket', 'screen', 'verified', 'cabin', 'sit']);
  assert(!seen.has(gate + seat));
  seen.add(gate + seat);
  for (const [name, sample] of Object.entries(doors)) {
    const boarding = name === 'reader';
    const center = boarding ? (gate === '01' ? 12.5 : 44.5) : (gate === '01' ? 18.5 : 42.5);
    const {from:[x0,z0],to:[x1,z1]} = sample;
    assert(Math.abs(sample.z - (boarding ? 41.415 : 22.5)) < .001);
    assert(z0 < sample.z && sample.z <= z1 && Math.hypot(x1-x0,z1-z0) < .24);
    assert(Math.abs((sample.x-x0)*(z1-z0) - (sample.z-z0)*(x1-x0)) < 1e-6);
    assert(Tide.clearsDoor(sample, boarding, center, sample.x));
    assert(!Tide.clearsDoor({...sample, green:false}, boarding, center, sample.x));
    assert(!Tide.clearsDoor({...sample, width:sample.width*.5}, boarding, center, sample.x));
    assert(!Tide.clearsDoor(sample, boarding, center, center+sample.width*.5));
    evidence.push({gate,seat,door:name,...sample,center});
  }
}
assert.equal(evidence.length,12);
for (const gate of ['01','02']) {
  for (const door of ['security','reader']) assert.equal(evidence.filter(s=>s.gate===gate && s.door===door).length,3);
}
console.log(JSON.stringify({source:path.basename(file),passengers:seen.size,
  openDoorCrossings:evidence.length,rejectedNegativeControls:evidence.length*3,failures:0,evidence},null,2));
