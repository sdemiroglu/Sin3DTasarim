'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {zip}=require('./zip-fixture.js'),{readFileSync}=require('node:fs');
const M=require('../assets/model/mesh.js'),G=require('../geometry.js');
const V=[[0,0,0],[10,0,0],[10,10,0],[0,10,0],[0,0,10],[10,0,10],[10,10,10],[0,10,10]];
const F=[[0,2,1],[0,3,2],[4,5,6],[4,6,7],[0,1,5],[0,5,4],[1,2,6],[1,6,5],[2,3,7],[2,7,6],[3,0,4],[3,4,7]];
const settings={unit:1,scale:100,fill:100,wall:1,support:0,density:1.24,speed:12.4};
function ascii(faces=F){
  return Buffer.from('solid cube\n'+faces.map(tri=>' facet normal 0 0 0\n outer loop\n'+tri.map(i=>' vertex '+V[i].join(' ')).join('\n')+'\n endloop\n endfacet\n').join('')+'endsolid cube');
}
function binary(){
  const buf=Buffer.alloc(84+F.length*50);
  buf.write('solid binary');buf.writeUInt32LE(F.length,80);
  for(const [i,tri] of F.entries())for(const [j,x] of tri.flatMap(k=>V[k]).entries())buf.writeFloatLE(x,96+50*i+4*j);
  return buf;
}
const cube='<object id="1" name="Küp"><mesh><vertices>'+V.map(([x,y,z])=>'<vertex x="'+x+'" y="'+y+'" z="'+z+'"/>').join('')+'</vertices><triangles>'+F.map(([a,b,c])=>'<triangle v1="'+a+'" v2="'+b+'" v3="'+c+'"/>').join('')+'</triangles></mesh></object>';
const model=(objects,items='<item objectid="1"/>',unit='millimeter')=>'<model unit="'+unit+'"><resources>'+objects+'</resources><build>'+items+'</build></model>';
function measure(buf,format='STL',options={}){
  const {parts}=M.parse(buf,format),solids=parts.flatMap(p=>p.solids),b=G.bounds(solids);
  return {b,parts,r:G.estimate(solids,b,{...settings,...options})};
}
for(const [name,buffer] of [['ASCII',ascii()],['Başlığı solid olan ikili',binary()]]){
  test(name+' STL küp · kenar 10 mm, hacim 1 cm³, yüzey 6 cm²',()=>{
    const {r,b}=measure(buffer);assert.equal(b.open+b.flipped,0);
    assert.deepEqual(r.dims,[10,10,10]);assert.equal(r.volume,1);assert.equal(r.area,6);
    assert.equal(r.weight,1.24);assert.equal(r.time,6);
  });
}
test('STL ölçü birimi ve ölçek · uzunluk, yüzey ve hacim farklı üslerle büyür',()=>{
  const {r}=measure(binary(),'STL',{unit:10,scale:20});
  assert.deepEqual(r.dims,[20,20,20]);assert.equal(r.area,24);assert.equal(r.volume,8);
});
test('Duvar, doluluk ve destek payı yüzdeleri ayrı hesaplanır',()=>{
  const {r}=measure(ascii(),'STL',{fill:0,support:10});
  assert.ok(Math.abs(r.cc-.488*1.1)<1e-9);
  assert.equal(measure(binary(),'STL',{wall:0,fill:25}).r.cc,.25);
  assert.equal(measure(binary(),'STL',{fill:10,wall:6}).r.cc,1);
});
test('Geçersiz girişlerde tutar üretilmez',()=>{
  for(const patch of [{scale:NaN},{unit:0},{fill:-1},{support:550},{density:0},{speed:0},{wall:NaN}]){
    assert.ok(measure(binary(),'STL',patch).r.error);
  }
});
test('Açık kenar ve ters üçgen hacim hatası verir',()=>{
  assert.ok(measure(ascii(F.slice(1))).r.error);
  assert.ok(measure(ascii([[0,1,2],...F.slice(1)])).r.error);
});
test('Eksik, bozuk ve sayısal olmayan STL engellenir',()=>{
  for(const bad of [binary().subarray(0,135),Buffer.from('solid broken'),Buffer.from(ascii().toString().replace('vertex 0','vertex NaN'))])
    assert.throws(()=>M.parse(bad,'STL'));
});
test('Sıkıştırılmış 3MF · birim, ad, baskı dışı parça ve aynı nesnenin iki kopyası',()=>{
  const file=zip({'3D/3dmodel.model':model(cube,'<item objectid="1"/><item objectid="1" transform="1 0 0 0 1 0 0 0 1 12 0 0"/><item objectid="1" printable="0"/>','centimeter')});
  const {parts,r}=measure(file,'3MF');
  assert.equal(parts.length,2);assert.equal(parts[0].name,'Küp');
  assert.deepEqual(r.dims,[220,100,100]);assert.equal(r.volume,2000);
});
test('3MF üretim bileşeni, kök ilişki, döndürme, yansıtma ve iç içe ölçekler',()=>{
  const root=model('<object id="4"><components><component objectid="1" p:path="/3D/Objects/cube.model" transform="-2 0 0 0 3 0 0 0 1 23 0 0"/></components></object>',
    '<item objectid="4" transform="0 1 0 -1 0 0 0 0 1 100 7 20"/>');
  const file=zip({'_rels/.rels':'<Relationships><Relationship Type="abc/3dmodel" Target="/3D/main.model"/></Relationships>',
    '3D/Objects/cube.model':model(cube,''),'3D/main.model':root},true);
  const {b,r}=measure(file,'3MF');assert.deepEqual(r.dims,[30,20,10]);assert.deepEqual(b.lo,[70,10,20]);
  assert.equal(r.volume,6);assert.equal(r.area,22);
});
test('3MF yalnızca üretim listesinde yer alan parçayı kullanır',()=>{
  const file=zip({'3D/3dmodel.model':model(cube+cube.replace('id="1"','id="2"'))});
  assert.equal(measure(file,'3MF').r.volume,1);
});
test('Döngü, dosya dışı bağlantı, DTD, eksik model ve hasarlı üçgenler engellenir',()=>{
  for(const xml of [model('<object id="1"><components><component objectid="1"/></components></object>'),
    model(cube,'<item objectid="1" p:path="https://example.test/3D/a.model"/>'),
    '<!DOCTYPE model>'+model(cube),model(cube.replace('v1="0"','v1="121"')),model(cube,''),model(cube,undefined,'invalid')]){
    assert.throws(()=>M.parse(zip({'3D/a.model':xml}),'3MF'));
  }
  assert.throws(()=>M.parse(zip({'test.txt':'empty'}),'3MF'));
  assert.throws(()=>M.parse(Buffer.from('bad'),'3MF'));
});
test('Bozuk ZIP sağlama toplamı ve aşırı boyut reddedilir',()=>{
  const file=zip({'3D/3dmodel.model':model(cube)},true);
  const i=file.indexOf(Buffer.from('PK\x01\x02'));
  file[i+16]^=255;assert.throws(()=>M.parse(file,'3MF'),/bozuk/);
  file.writeUInt32LE(999999999,i+24);assert.throws(()=>M.parse(file,'3MF'),/uzunluğu/);
});
test('Örnek dişlinin STL ve 3MF hacimleri uyumludur',()=>{
  const buf=f=>readFileSync(__dirname+'/../assets/model/'+f);
  const one=measure(buf('disli.stl')),two=measure(buf('disli-seti.3mf'),'3MF');
  assert.equal(two.parts.length,2);assert.equal(one.b.open+two.b.open,0);assert.equal(one.b.flipped+two.b.flipped,0);
  assert.ok(Math.abs(one.b.volume-two.parts[0].solids[0].volume)<.002);
  assert.ok(two.r.weight>one.r.weight);
});


test('ZIP · alt klasör, karışık biçimler, çok öğeli 3MF ve tek set hacmi',()=>{
  const items='<item objectid="1"/><item objectid="1" transform="1 0 0 0 1 0 0 0 1 12 0 0"/>';
  const input=zip({'Alt/Büyük.STL':binary(),'set.3mf':zip({'3D/3dmodel.model':model(cube,items)}),
    'readme.txt':'data','__MACOSX/._bad.stl':'skip'});
  const {parts,bundle}=M.parse(input,'ZIP');
  assert.deepEqual(bundle,{files:2,count:3,formats:['STL','3MF'],extras:2});
  assert.equal(parts[0].source,'Alt/Büyük.STL');
  assert.equal(parts[2].type,'3MF');
  const solids=parts.flatMap(p=>p.solids),bounds=G.bounds(solids);
  assert.equal(G.estimate(solids,bounds,settings).volume,3);
  const original=solids.map(s=>s.origin.slice());
  const viewer=new Function('TSGeometry',readFileSync(__dirname+'/../viewer.js','utf8')+';return MeshView')(G);
  const scene=viewer.stage(solids,bounds);
  assert.equal(new Set(scene.solids.map(s=>s.group)).size,3);
  assert.equal(new Set(scene.solids.map(s=>s.origin.join())).size,3);
  assert.equal(scene.solids[0].tri,solids[0].tri);
  assert.deepEqual(solids.map(s=>s.origin),original);
  assert.equal(viewer.stage(solids,bounds,false).solids,solids);
  assert.equal(G.estimate(scene.solids,scene.bounds,settings).volume,3);
});
test('ZIP · sıkıştırmasız STL, 3MF birimi, farklı dizinlerde aynı ad',()=>{
  const buf=zip({'A/sol.stl':ascii(),'B/sol.stl':binary(),
    'C.3MF':zip({'3D/3dmodel.model':model(cube,undefined,'centimeter')})},true);
  assert.equal(measure(buf,'ZIP').r.volume,1002);
  assert.deepEqual(M.parse(buf,'ZIP').parts.map(p=>p.name),['A/sol','B/sol','C']);
});
test('ZIP · bozuk parça, hatalı yol, şifre, bozuk CRC ve modelsiz arşiv reddedilir',()=>{
  const error=buf=>M.read(buf,'ZIP').error;
  assert.match(error(zip({'file.txt':'test','other.zip':zip({'1.stl':ascii()})})),/STL veya 3MF/);
  assert.match(error(zip({'../to.stl':binary()})),/geçersiz/);
  assert.match(error(zip({'good.stl':binary(),'alt/kirik.3mf':'broken'})),/alt\/kirik.3mf/);
  const buf=zip({'test.stl':binary()},true);
  const offset=buf.indexOf(Buffer.from([80,75,1,2]));
  buf.writeUInt16LE(1,offset+8);assert.match(error(buf),/Şifreli/);
  buf.writeUInt16LE(0,offset+8);buf[55]^=1;
  assert.match(error(buf),/test.stl.*bozuk/);
});
