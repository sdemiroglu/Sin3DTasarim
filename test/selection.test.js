'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const M=require('../mask.js'),C=require('../core.js'),P=require('../prices.js');
const w=400,h=300;
function sample(big=true){
  const p=new Uint8ClampedArray(w*h*4).fill(255);
  function rect(x1,y1,x2,y2,color){
    for(let y=y1;y<y2;y++)for(let x=x1;x<x2;x++)p.set(color,(y*w+x)*4);
  }
  rect(30,30,70,100,[255,80,0,255]);
  if(big)rect(110,25,375,270,[15,85,200,255]);
  return p;
}
test('Çoklu nesnede otomatik seçim engellenir',()=>{
  assert.equal(M.detect(sample(),w,h,40).issue,'many');
  assert.equal(C.segment(sample(),w,h,40),null);
});
test('Küçük nesneye dokunmak, aynı nesnenin tek başına ölçümünü verir',()=>{
  const selected=C.segment(sample(),w,h,40,null,[45,40]),only=C.segment(sample(false),w,h,40);
  assert.equal(selected.area,2800);assert.deepEqual(selected.box,[30,30,70,100]);
  assert.deepEqual(selected,only);
  const obj={width:40,height:70,depth:10,wall:1,fill:100,density:1.25,speed:17.5,kind:'prism'};
  assert.equal(C.estimate(selected,obj).weight,35);assert.equal(C.estimate(selected,obj).time,120);
  const cut=M.cut(sample(),w,h,selected);
  assert.equal(cut.length,2800*4);assert.equal(cut.filter((x,i)=>i%4===2&&x>0).length,0);
});
test('Boş alana dokunulduğunda büyük nesneye dönülmez',()=>{
  assert.equal(M.detect(sample(),w,h,40,null,[85,20]).issue,'miss');
  assert.equal(M.detect(sample(),w,h,40,null,[0,0],'color').issue,'edge');
});
test('Dikdörtgen alanın dışı yok sayılır',()=>{
  assert.equal(C.segment(sample(),w,h,40,[15,12,91,105]).area,2800);
});
test('Bitişik iki parça renk seçimiyle ayrılır',()=>{
  const p=sample();for(let x=70;x<110;x++)p.set([15,85,200,255],(x+w*50)*4);
  assert.equal(M.detect(p,w,h,40,null,[44,46],'color').shape.area,2800);
});
test('Serbest çizimde silinen boşluklar ağırlığa, satır genişliğine veya küçük resme girmez',()=>{
  const mask=M.polygon(w,h,[[20,30],[180,30],[180,190],[20,190]]);
  const before=M.measure(mask.slice(),w,h);
  M.brush(mask,w,h,[61,90],[101,90],8,0);
  const after=M.measure(mask,w,h),cut=M.cut(sample(),w,h,after);
  assert.ok(after.spans[60]<before.spans[60]);assert.ok(after.area<before.area);
  assert.equal(cut[((90-30)*160+61-20)*4+3],0);
  for(const kind of ['round','vase','prism']){
    const args={height:100,width:100,depth:100,wall:1,speed:12,density:1,kind,fill:100};
    assert.ok(C.estimate(after,args).weight<C.estimate(before,args).weight);
  }
  M.brush(mask,w,h,[61,90],[101,90],8,1);assert.deepEqual(M.measure(mask,w,h),before);
});
const stamp='2026-12-27T07:00:00Z',now=Date.parse(stamp);
const row=(id,cents,kind='PLA')=>({id,cents,kind,status:'ok',checked:stamp,attempt:stamp,label:'Kayıtlı',url:'https://example.test/'});
const book={version:1,currency:'TRY',grams:1000,offers:[row('x',54000),row('y',62000),row('z',16000,'TPU')]};
test('Aynı türdeki en düşük stoklu fiyat kullanılır',()=>{
  assert.equal(P.pick(book,'PLA').cents,54000);
  const changed=P.merge(book,{...book,offers:[{...row('x',null),status:'out'}]},now).book;
  assert.equal(P.pick(changed,'PLA').cents,62000);
  assert.equal(P.pick(book,'Özel'),null);
});
test('Yeni fiyat gelirken ürün adı ve satıcı bağlantısı değiştirilemez',()=>{
  const newer={...row('y',41990),label:'Yabancı kayıt',url:'http://different.test'};
  const updated=P.merge(book,{...book,offers:[newer]},now).book;
  assert.equal(P.pick(updated,'PLA').cents,41990);
  assert.equal(P.pick(updated,'PLA').label,'Kayıtlı');assert.equal(P.pick(updated,'PLA').url,'https://example.test/');
});
test('Para birimi, tarih, ağırlık, tutar ve yinelenen satırlar doğrulanır',()=>{
  for(const patch of [{currency:'USD'},{grams:750},{offers:[row('x',1)]},{offers:[row('x',-10)]},{offers:[row('x',60000),row('x',59900)]},{offers:[{...row('y',56000),attempt:'2100-10-01T00:00:00Z'}]}]){
    assert.throws(()=>P.merge(book,{...book,...patch},now));
  }
});
test('Daha eski dosya yeni fiyatın üzerine yazılmaz',()=>{
  const old='2026-11-20T01:00:00Z';
  const stale={...row('x',70000),attempt:old,checked:old};
  assert.equal(P.merge(book,{...book,offers:[stale]},now).count,0);
  assert.equal(P.expired(stale,now),true);
});
test('Fiyat çekilemediğinde eski kaydın tarihi korunur',()=>{
  const failed={...row('x',50000),checked:null,status:'error'};
  const m=P.merge(book,{...book,offers:[failed]},now).book;
  assert.equal(m.offers[0].checked,stamp);assert.equal(m.offers[0].cents,54000);assert.ok(P.expired(m.offers[0],now));
  assert.equal(P.pick(m,'PLA').id,'y');
});

test('Seçilen makara başka bir ürüne geçmez, elle girilen ve kaydedilen fiyatlar sabittir',()=>{
  assert.equal(P.resolve(book,'PLA','y').cents,62000);
  assert.equal(P.resolve(book,'PLA','auto').cents,54000);
  assert.equal(P.resolve(book,'PLA','manual'),null);
  assert.equal(P.resolve(book,'PLA','saved'),null);
  assert.equal(P.resolve(book,'TPU','y'),null);
  const newer=P.merge(book,{...book,offers:[{...row('y',null),status:'out'}]},now).book;
  assert.equal(P.resolve(newer,'PLA','y').status,'out');
  assert.equal(P.resolve(newer,'PLA','auto').id,'x');
});
test('320 g ve 459 TL/kg örneğinde kuruşlar ve satış tutarı tutarlıdır',()=>{
  const r=C.calculate({qty:1,grams:320,hours:18,minutes:0,price:459,watts:150,kwh:5,machine:12,failure:10,work:20,wage:480,pack:40,setup:0,margin:30,tax:20,sale:'',density:1.24,speed:18});
  assert.deepEqual(r.rows,[14688,1350,21600,4182,16000,4000,0]);
  assert.deepEqual([r.cost,r.net,r.tax,r.gross,r.profit],[61820,88314,17663,105977,26494]);
});
