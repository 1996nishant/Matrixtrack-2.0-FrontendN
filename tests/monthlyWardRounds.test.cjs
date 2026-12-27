const {test}=require('node:test');
const assert=require('node:assert/strict');
const ts=require('typescript');
require.extensions['.ts']=(mod,file)=>mod._compile(ts.transpileModule(require('fs').readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,file);
const {monthlyWardRounds}=require('../src/services/monthlyWardRounds.ts');
const assets=['sweeping','toilets'].map(module=>({wardId:'6',module,id:'x'}));
assets.push({...assets[0],wardId:'7'});
const visit=(day,module='sweeping',status='SUBMITTED')=>({assetId:'x',module,wardId:'6',status,submittedAt:'2026-12-'+day+'T01:00:00Z'});
const count=(visits,extra={})=>monthlyWardRounds({assets,inventoryAvailable:true,failedModules:[],visits,...extra},'2026-12');
test('two rounds across different days, independent of input order and other wards',()=>{
 const r=count([visit('08','toilets'),visit('01'),visit('04','toilets'),visit('06')]);
 assert.equal(r.get('6'),2);
 assert.equal(r.get('7'),0);
 assert.equal(r.has('8'),false);
});
test('same-day duplicates and early repeats never carry to next round',()=>{
 assert.equal(count([visit('01'),visit('02'),visit('02','toilets'),visit('02'),visit('03','toilets')]).get('6'),1);
});
test('IST month boundary, drafts, and unavailable inventory',()=>{
 const v={...visit('01'),submittedAt:'2026-11-30T18:30:00Z'};
 assert.equal(count([v,visit('01','toilets')]).get('6'),1);
 assert.equal(count([{...v,submittedAt:'2026-11-30T18:29:59Z'},visit('01','toilets'),visit('01','sweeping','DRAFT')]).get('6'),0);
 assert.equal(count([],{inventoryAvailable:false}),null);
 assert.equal(count([],{failedModules:['toilets']}),null);
});
