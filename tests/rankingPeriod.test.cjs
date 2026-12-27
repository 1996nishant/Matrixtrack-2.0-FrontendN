const {test}=require('node:test');
const assert=require('node:assert/strict');
const ts=require('typescript');
require.extensions['.ts']=(mod,file)=>mod._compile(ts.transpileModule(require('fs').readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,file);
const {rankingRange}=require('../src/services/rankingPeriod.ts');
const today='2026-12-27';
for(const [months,from,previousStart,previousEnd] of [
  [1,'2026-12-01','2026-11-01','2026-11-30'],
  [3,'2026-10-01','2026-07-01','2026-09-30'],
  [6,'2026-07-01','2026-01-01','2026-06-30'],
  [12,'2026-01-01','2025-01-01','2025-12-31']
])test(months+' month calendar ranking window and navigation',()=>{
  assert.deepEqual(rankingRange(today,months,today),{from,to:today});
  assert.deepEqual(rankingRange(from,months,today,-1),{from:previousStart,to:previousEnd});
  assert.deepEqual(rankingRange(previousStart,months,today,1),{from,to:today});
});
test('leap day and year boundary',()=>{
  assert.equal(rankingRange('2024-02-10',1,today).to,'2024-02-29');
  assert.deepEqual(rankingRange('2025-01-01',3,today,-1),{from:'2024-10-01',to:'2024-12-31'});
});
