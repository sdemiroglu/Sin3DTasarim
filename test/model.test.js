'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {deflateRawSync}=require('node:zlib'),{readFileSync}=require('node:fs');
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
function zip(entries,store=false){
  const locals=[],central=[];let offset=0,cs=0;
  for(const [file,text] of Object.entries(entries)){
    const raw=Buffer.from(text),data=store?raw:deflateRawSync(raw),name=Buffer.from(file);
    let crc=-1;
    for(const byte of raw){crc^=byte;for(let j=0;j<8;j++)crc=(crc&1)?0xedb88320^(crc>>>1):crc>>>1}
    crc=(crc^-1)>>>0;
    const h=Buffer.alloc(30),dir=Buffer.alloc(46);
    h.writeUInt32LE(0x04034b50);h.writeUInt16LE(20,4);h.writeUInt16LE(store?0:8,8);h.writeUInt32LE(crc,14);
    h.writeUInt32LE(data.length,18);h.writeUInt32LE(raw.length,22);h.writeUInt16LE(name.length,26);
    dir.writeUInt32LE(0x02014b50);h.copy(dir,6,4,30);dir.writeUInt32LE(offset,42);
    locals.push(h,name,data);central.push(dir,name);offset+=30+name.length+data.length;cs+=46+name.length;
  }
  const e=Buffer.alloc(22);e.writeUInt32LE(0x06054b50);e.writeUInt16LE(central.length/2,8);e.writeUInt16LE(central.length/2,10);
  e.writeUInt32LE(cs,12);e.writeUInt32LE(offset,16);
  return Buffer.concat([...locals,...central,e]);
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

