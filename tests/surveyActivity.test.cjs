const {test}=require('node:test');
const assert=require('node:assert/strict');
const ts=require('typescript');
require.extensions['.ts']=(mod,file)=>mod._compile(ts.transpileModule(require('fs').readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,file);
const {surveyActivity}=require('../src/services/surveyActivity.ts');
test('count distinct submission dates across beats, preserving separate surveyor IDs',()=>{
  const r={id:'a',submittedByUserId:'1',submittedByName:'Test',inspectionDate:'2026-12-01',status:'submitted'};
  const people=surveyActivity([r,r,{...r,id:'b',assetId:'new'},{...r,id:'c',inspectionDate:'2026-12-02'},
    {...r,id:'d',submittedByUserId:'2'},{...r,id:'e',status:'DRAFT'}]);
  assert.deepEqual(people.map(p=>[p.id,p.days.size,p.reports.size]),[['1',2,3],['2',1,1]]);
});
