const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
require.extensions['.ts']=(module,file)=>module._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,file);
const {cityKml}=require('../src/services/cityKml.ts');
const ring=[[75,23],[76,23],[76,24]];
const nodes=[{level:'ZONE',name:'A & B',boundary:{type:'Polygon',coordinates:[ring,ring]}},
 {level:'WARD',name:'Ward <1>',boundary:{type:'MultiPolygon',coordinates:[[ring],[ring]]}}];
const beats=[{cityId:'a',name:'Road',geometry:{type:'MultiLineString',coordinates:[ring,ring]}},{cityId:'b',name:'Excluded',geometry:{type:'LineString',coordinates:ring}}];
const output=cityKml({id:'a',name:'City'},nodes,beats);
test('KML preserves rings, closes polygons and keeps separate beat paths',()=>{
 assert.equal(output.count,3);
 assert.equal(output.kml.match(/<LineString>/g).length,2);
 assert.equal(output.kml.match(/<Polygon>/g).length,3);
 assert.match(output.kml,/<innerBoundaryIs>/);
 assert.match(output.kml,/75,23,0 76,23,0 76,24,0 75,23,0/);
 assert.match(output.kml,/A &amp; B/);
 assert.match(output.kml,/Ward &lt;1&gt;/);
 assert.doesNotMatch(output.kml,/Excluded/);
});
test('missing or invalid geography is skipped',()=>{
 const result=cityKml({id:'a',name:'A'},[{level:'WARD',name:'Empty'}],[{cityId:'a',geometry:{type:'LineString',coordinates:[[0,100],[1,20]]}}]);
 assert.equal(result.count,0);
 assert.equal(result.skipped,2);
});
test('Google Earth ward export uses one styled placemark per mapped beat',()=>{
 const {wardBeatKml}=require('../src/services/cityKml.ts');
 const result=wardBeatKml('a','Ward 23',[
  {...beats[0],name:'Beat 01',assignedEmployeeIds:['e']},
  {cityId:'a',name:'Beat 02',geometry:nodes[0].boundary},
  beats[1],{cityId:'a',name:'Missing'}
 ],new Map([['e','A & B']]));
 assert.equal(result.count,2);
 assert.equal(result.skipped,1);
 assert.match(result.kml,/<name>Ward 23<\/name>/);
 assert.match(result.kml,/<name>Beat 01 A &amp; B<\/name>/);
 assert.equal(result.kml.match(/<LookAt>/g).length,2);
 assert.equal(result.kml.match(/<styleUrl>#beat<\/styleUrl>/g).length,2);
 assert.match(result.kml,/<color>ff2dc0fb<\/color>/);
 assert.doesNotMatch(result.kml,/Excluded|<Folder>/);
});
test('download uses a KML extension and Google Earth MIME type',t=>{
 const {downloadKml}=require('../src/services/cityKml.ts');
 const link={click(){},remove(){}};
 t.mock.method(URL,'createObjectURL',blob=>{assert.match(blob.type,/^application\/vnd.google-earth.kml\+xml/);return 'blob:test'});
 t.mock.method(URL,'revokeObjectURL',()=>{});
 t.mock.method(global,'setTimeout',fn=>fn());
 global.document={createElement:()=>link,body:{appendChild(){}}};
 t.after(()=>{delete global.document});
 downloadKml('<kml/>','Ward 23');
 assert.equal(link.download,'Ward 23.kml');
});
