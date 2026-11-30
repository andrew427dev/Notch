// Run with Node 22: node --experimental-strip-types docs/qa/reproductions/reaudit-20261201.mjs
// Read-only diagnostic for candidate d272e1e; all round data is synthetic and in memory.
import { calculate, defaults, ENGINE, matchProgress } from '../../../src/engine.ts';
import { empty, exportBackup, finalize, parseBackup, setScore } from '../../../src/records.ts';
import { readBackupSelection } from '../../../src/import-files.ts';

function round(players, holes) {
  return {
    id: 'qa-synthetic', title: '8인 합성 라운드', date: '2026-12-01', environment: 'field',
    engine: ENGINE, revision: 0, events: [], rules: defaults(),
    players: Array.from({ length: players }, (_, i) => ({ id: 'p'+i, name: '선수'+i, handicap: 0 })),
    holes: Array.from({ length: holes }, (_, i) => ({ par: 4, si: i+1 })),
    scores: Array.from({ length: holes }, () => Array(players).fill(null))
  };
}
function failure(fn) {
  try { fn(); return null; } catch (error) { return error.message; }
}
function result(check, expected, actual, passes) {
  console.log(JSON.stringify({ check, expected, actual, passes }));
}

const high = round(2, 18);
high.rules.games[0].unit = 1_000_000;
high.rules.rate = 1_000_000;
high.rules.maxFactor = 100;
high.rules.factors = [{
  id: 'chosen-hole', trigger: 'manual', basis: 'gross', timing: 'current',
  factor: 100, holes: high.holes.map((_, i) => i+1)
}];
for (let h=0; h<15; h++) {
  setScore(high,h,0,7); setScore(high,h,1,4);
}
const throughBefore = calculate(high).through;
const acceptError = failure(() => { setScore(high,15,0,7); setScore(high,15,1,4); });
const lib = { ...empty(), rounds: [high] };
const recalc = failure(() => calculate(high));
const reimport = failure(() => parseBackup(exportBackup(lib)));
result('score write and backup remain consistent', 'reject the unsafe change while keeping a readable round, or calculate and restore it',
  { throughBefore, acceptError, row16: high.scores[15], recalc, reimport }, !recalc && !reimport);

const match = round(2,9);
match.rules.games = [{ id: 'm', type: 'match', pair: [0,1], unit: 7 }];
match.concessions = { m: { 1:0, 2:0, 3:0, 4:0, 5:0 } };
const baseline = calculate(match);
Object.assign(match.rules.bonus, { targets: [], birdie: 1 });
const report = calculate(match);
const actualMatch = { control: [baseline.complete, baseline.totals], progress: matchProgress(match,match.rules.games[0]), complete: report.complete, totals: report.totals };
result('empty bonus target on already won match', {complete:true,totals:[7,-7]}, actualMatch,
  report.complete && report.totals[0]===7 && report.totals[1]===-7);

const full = round(8,18);
for (let h=0; h<18; h++) for (let s=0; s<8; s++) setScore(full,h,s,3+(s+h)%8);
finalize(full);
const makeBackup = count => exportBackup({
  ...empty(), rounds: Array.from({length:count}, (_,i)=>({...full,id:'round-'+i}))
});
const restoreFile = raw => readBackupSelection({size:Buffer.byteLength(raw),text:async()=>raw},empty(),()=>true);
const one = makeBackup(1);
const smallRestored = (await restoreFile(one)).rounds.length;
const large = makeBackup(145);
let restoreError = null, largeRestored;
try { largeRestored = (await restoreFile(large)).rounds.length; } catch(e) { restoreError = e.message; }
result('self-exported backup can be reimported', {largeRestored:145}, {
  oneBytes:Buffer.byteLength(one), smallRestored, roundCount:145, bytes:Buffer.byteLength(large), largeRestored:largeRestored??null, restoreError
}, largeRestored===145);
