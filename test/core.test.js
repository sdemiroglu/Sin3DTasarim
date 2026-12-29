'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const {calculate,parseSlicer,number,segment,estimate}=require('../core.js');
const example={qty:1,grams:320,hours:18,minutes:0,price:800,watts:150,kwh:5,machine:12,failure:10,
  work:20,wage:480,setup:0,margin:30,sale:'',density:1.24,speed:18};
const price=patch=>calculate({...example,...patch});
test('Spiral vazo · para birimi kuruş',()=>{
  assert.deepEqual(price({}),{cost:69944,net:99921,gross:99921,unit:99921,
    profit:29977,rows:[25600,1350,21600,5394,16000,0],atSale:null});
  assert.equal(price({}).net-71200,28721);
  assert.equal(price({sale:600}).atSale,-9944);
});
test('Adet ve hazırlık ücreti',()=>{
  const one=price({setup:80}),ten=price({qty:10,setup:80});
  assert.equal(ten.rows[5],8000);assert.equal(ten.rows[0],256000);
  assert.ok(one.unit>ten.unit);assert.equal(ten.net,ten.gross);
});
test('Yarım saat, firesiz',()=>{
  const p=price({hours:0,minutes:30,margin:0,failure:0});
  assert.equal(p.profit,0);assert.equal(p.rows[1],38);assert.equal(p.rows[2],600);assert.equal(p.cost,p.gross);
});
test('Sıfır, ondalık virgül ve nokta',()=>{
  for(const a of ['3,14','3.14'])assert.equal(number(a),3.14);
  for(const a of ['','-1','14 dk','1.500,23','Infinity','3e6'])assert.ok(Number.isNaN(number(a)));
  assert.equal(price({price:0,watts:0,machine:0,work:0}).gross,0);
});
test('Geçersiz girişler fiyat oluşturmaz',()=>{
  for(const [key,v] of [['failure',100],['grams',0],['qty',1.2],['qty',0],['minutes',60],['hours',-1],['margin',100],['wage',NaN],['price',Infinity],['sale',-4]])assert.equal(price({[key]:v}).error,key);
  assert.equal(price({hours:0,minutes:0}).error,'time');
});
const cases=[
  ['Katman yüksekliği 0,20 mm\nToplam filament 320 g\nToplam süre 18 saat',320,1080],
  ['Total filament 120.80 g\nPrinting time 1d 2h 35m 30s',120.8,1596],
  ['Filament used [g] = 64.1\nEstimated printing time: 01:07:20',64.1,67],
  ['Toplam 0,51 kg\nBaskı süresi 2 sa 12 dk',510,132],
  ['45g\n3h40m',45,220],
  ['15 m 58 g\nToplam süre 1,5 saat',58,90],
  ['Model 30 g\nToplam filament 35g\nSupport 5 g\nTotal time 25m',35,25],
  ['Filament 14.8 m\nWeight 13,75 g\n15m',13.75,15],
  ['15:20\nLayer height 0.2 mm\nFilament length 30 m',null,null],
  ['Okunamayan alan',null,null]
];
for(const [raw,weight,time] of cases)test('OCR · '+raw.slice(0,28).replace(/\n/g,' '),()=>assert.deepEqual(parseSlicer(raw),{weight,time}));
const w=200,h=150;
function block(){
  const px=new Uint8ClampedArray(w*h*4).fill(255);
  for(let y=25;y<125;y++)for(let x=50;x<150;x++){
    px[4*(y*w+x)+1]=0;px[4*(y*w+x)+2]=0;
  }
  return px;
}
const shape=segment(block(),w,h,50);
test('Görüntüde nesne ve seçim alanı',()=>{
  assert.equal(shape.area,10000);assert.equal(shape.pxWidth,100);assert.equal(shape.pxHeight,100);
  assert.equal(segment(block(),w,h,45,[40,20,100,140]).area,5000);
  assert.equal(segment(new Uint8ClampedArray(w*h*4),w,h,20),null);
});
const data={width:100,height:100,depth:100,density:1,speed:20,wall:1,fill:100,kind:'prism'};
test('1 litre dolu küp ve silindir',()=>{
  assert.equal(estimate(shape,data).weight,1000);
  assert.equal(estimate(shape,data).time,3000);
  assert.equal(estimate(shape,{...data,kind:'round'}).weight,785.4);
});
test('Vazo, kabuk ve iç dolgu tahmini',()=>{
  const vase=estimate(shape,{...data,kind:'vase'});
  const shell=estimate(shape,{...data,kind:'round',fill:0});
  assert.ok(vase.weight>0&&vase.weight<shell.weight);
  assert.ok(shell.weight<estimate(shape,{...data,kind:'round',fill:15}).weight);
  assert.equal(estimate(shape,{...data,depth:0}),null);
  assert.equal(estimate(shape,{...data,speed:0}),null);
  assert.equal(estimate(shape,{...data,height:0}),null);
});
test('Tutarlar her kombinasyonda tutarlı',()=>{
  for(const qty of [1,2,3,10,50,200]){
    for(const margin of [0,5,30,70])for(const failure of [0,10,22.5])for(const tax of [0,1,20]){
      const r=price({qty,margin,failure,tax,grams:101.5,minutes:59});
      assert.equal(r.rows.reduce((a,b)=>a+b,0),r.cost);
      assert.equal(r.cost+r.profit,r.net);assert.equal(r.net,r.gross);
    }
  }
});

test('Eski ayarlardan gelen paket ve vergi alanları hiçbir yeni fiyata eklenmez',()=>{
  for(const qty of [1,2,13])for(const sale of ['',450]){
    const prior=price({qty,sale,tax:20,pack:200});
    assert.deepEqual(prior,price({qty,sale}));
    assert.equal(prior.rows.length,6);
    assert.ok(!('tax' in prior));
    if(sale)assert.equal(prior.atSale,sale*100*qty-prior.cost);
  }
});
