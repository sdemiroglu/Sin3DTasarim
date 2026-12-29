'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const G=require('../geometry.js'),C=require('../core.js');
const source=name=>fs.readFileSync(__dirname+'/../'+name,'utf8');
const file=name=>new File([fs.readFileSync(__dirname+'/../assets/model/'+name)],name);
const defaults={material:'PLA',qty:1,price:459,watts:150,kwh:5,machine:12,failure:10,work:20,wage:480,pack:40,setup:20,margin:30,tax:20,sale:'',speed:18,density:1.24};

// Tarayıcı dışı testler için anahtar ve nesne kopyalama davranışını taklit eder.
function fixtureDB(){
  const tables={},queue=fn=>queueMicrotask(fn);
  let next=1;
  const db={
    createObjectStore(name){tables[name]=new Map()},
    transaction(names,mode){
      let active=0,aborted=false;
      function request(fn){
        active++;
        const r={};
        queue(()=>{
          if(aborted)return;
          r.result=structuredClone(fn());
          r.onsuccess?.();
          if(!--active&&!aborted)tx.oncomplete();
        });
        return r;
      }
      const tx={
        abort(){aborted=true;queue(()=>tx.onabort())},
        objectStore(name){
          assert.ok(names.includes(name));
          const table=tables[name];
          function put(value,id=value.id??next++){
            assert.equal(mode,'readwrite');
            const copy=structuredClone(value);
            if(name==='models')copy.id=id;
            return request(()=>{table.set(id,copy);return id});
          }
          return {get:key=>request(()=>table.get(key)),getAll:()=>request(()=>[...table.values()]),
            put,add:put,delete:key=>request(()=>table.delete(key))};
        }
      };
      return tx;
    }
  };
  return {tables,open(){
    const r={result:db};
    queue(()=>{if(!tables.models)r.onupgradeneeded();r.onsuccess()});
    return r;
  }};
}
function fixture(indexedDB=fixtureDB()){
  const els=new Map();
  function $(id){
    if(!els.has(id))els.set(id,{hidden:true,value:'',dataset:{},setAttribute(){},replaceChildren(){},hasAttribute(){return true}});
    return els.get(id);
  }
  const env={indexedDB,location:{protocol:'file:'},Blob,URL,ArrayBuffer,TextDecoder,Uint8Array,AbortController,atob,setTimeout,clearTimeout,
    TSGeometry:G,calculate:C.calculate,MeshView:{poster:solids=>'data:image/png;base64,'+solids.length},
    cleanText:(s,n)=>s.slice(0,n),freshValues:()=>({...defaults}),currentRate:()=>459,rateMode:()=>'auto',
    window:{addEventListener(){}},$,all:()=>[],set:(id,v)=>{$(id).textContent=v},on:(id,fn)=>{$(id).onclick=fn},
    tr:String,esc:String,icon:String,duration:String,money:x=>x+' kuruş',dateText:String,notify(){},ask:(t,m,b,fn)=>fn()};
  vm.createContext(env);
  vm.runInContext(source('models.js')+'\n'+source('archive.js')+'\nthis.api=ModelArchive',env);
  const api=env.api;api.init();
  const action=(id,archive)=>$('archiveGrid').onclick({target:{closest:()=>({dataset:{archive},closest:()=>({dataset:{model:id}})})}});
  return {api,indexedDB,$,action};
}
const ingest=(api,f)=>api.ingest(f,new AbortController().signal);
test('Arşiv asıl dosyayı, önizlemeyi ve geometri özetini ayrı saklar. Yeniden açınca model ve liste korunur',async()=>{
  const {api,indexedDB,action}=fixture(),f=file('disli.stl');
  const {row}=await ingest(api,f);
  const {models,files,posters}=indexedDB.tables;
  assert.equal(row.format,'STL');assert.equal(models.size,1);
  assert.deepEqual(await files.get(row.id).arrayBuffer(),await f.arrayBuffer());
  assert.ok(posters.has(row.id));assert.equal(row.parts[0].solids[0].tri,undefined);
  await api.refresh();await action(row.id,'add');
  const next=fixture(indexedDB);
  next.$('arsiv').hidden=false;
  await next.api.refresh();
  assert.match(next.$('archiveGrid').innerHTML,/disli.stl/);
  assert.match(next.$('archiveGrid').innerHTML,/data-poster/);
  next.$('showPrices').onclick();
  assert.equal(next.$('listCount').textContent,1);
  assert.equal(next.$('listTotal').textContent,api.quote(row).calc.gross+' kuruş');
  await next.action(row.id,'unlist');
  assert.equal(models.get(row.id).item,null);assert.ok(files.has(row.id));
  await next.action(row.id,'delete');
  assert.equal(models.size+files.size+posters.size,0);
});
test('3MF parça seçimi, fiyat ve miktar hesabı asıl geometriyle tutarlıdır',async()=>{
  const {api}=fixture(),{row,data}=await ingest(api,file('disli-seti.3mf'));
  const set=api.quote(row);
  assert.equal(row.parts.length,2);
  const custom={...set.params,choice:1,scale:120,fill:37,rateMode:'manual',price:789.25};
  const item=await api.saveItem(row,custom,4),q=api.quote(item);
  const solids=data.parts[1].solids,precise=G.estimate(solids,G.bounds(solids),custom);
  assert.equal(q.result.weight,precise.weight);
  assert.equal(q.calc.gross,C.calculate({...defaults,qty:4,price:789.25,grams:precise.weight,hours:Math.floor(precise.time/60),minutes:precise.time%60}).gross);
  assert.equal(q.cfg.price,789.25);assert.equal(q.cfg.qty,4);
  assert.equal(api.quote(await api.saveItem(row,{...custom,rateMode:'auto'})).cfg.price,459);
});
test('Geçersiz modeller fiyat oluşturmaz, aynı adlı dosyalar birbirinin üzerine yazılmaz',async()=>{
  const {api,indexedDB}=fixture(),bad=new File(['broken'],'disli.stl');
  await assert.rejects(ingest(api,bad),/STL/);
  const valid=await ingest(api,file('disli.stl'));
  const records=[...indexedDB.tables.models.values()];
  assert.equal(records.length,2);assert.ok(api.quote(records[0]).error);assert.ok(api.quote(valid.row).calc.gross>0);
  await assert.rejects(ingest(api,new File(['x'],'yanlis.txt')),/STL/);
  await assert.rejects(ingest(api,new File([],'bos.3mf')),/STL/);
  assert.equal(indexedDB.tables.models.size,2);
});
test('Depolama engellenirse hesaplayıcı yine model okur ve arşiv uyarısı verir',async()=>{
  const {api}=fixture({open(){throw Object.assign(Error(),{name:'QuotaExceededError'})}});
  const r=await ingest(api,file('disli.stl'));assert.equal(r.row,null);
  assert.match(r.warning,/boş alan/);assert.equal(r.data.format,'STL');
});
test('Silinmiş bir arşiv kaydı geç gelen bir güncelleme ile geri oluşturulmaz',async()=>{
  const {api,indexedDB,action}=fixture(),{row}=await ingest(api,file('disli.stl'));
  await api.refresh();await action(row.id,'delete');
  await assert.rejects(api.saveItem(row,null),/arşivde yok/);
  assert.equal(indexedDB.tables.models.size,0);
});
test('Liste iki modelin KDV dahil tutarını doğru toplar ve miktar değişince yenilenir',async()=>{
  const {api,action,$}=fixture();
  const a=await ingest(api,file('disli.stl')),b=await ingest(api,file('disli-seti.3mf'));
  $('arsiv').hidden=false;await api.refresh();
  await action(a.row.id,'add');await action(b.row.id,'add');$('showPrices').onclick();
  const expected=n=>api.quote({...a.row,item:{qty:n}}).calc.gross+api.quote(b.row).calc.gross+' kuruş';
  assert.equal($('listTotal').textContent,expected(1));
  const input={matches:()=>true,closest:()=>({dataset:{model:a.row.id}}),value:'3'};
  await $('priceRows').onchange({target:input});assert.equal($('listTotal').textContent,expected(3));
  input.value='0';await $('priceRows').onchange({target:input});assert.equal(input.value,3);
  assert.equal($('listTotal').textContent,expected(3));
});
test('Hesaplayıcıdaki özel giderler ve KDV, adet değiştiğinde de satırda korunur',async()=>{
  const {api}=fixture(),{row}=await ingest(api,file('disli.stl'));
  const item=await api.saveItem(row,null,1,{tax:8,setup:99.99});
  const qty=await api.saveItem(item,null,2);
  const q=api.quote(qty);
  assert.equal(q.cfg.tax,8);assert.equal(q.cfg.setup,99.99);
  assert.equal(q.calc.rows[6],9999);assert.equal(q.calc.tax,Math.round(q.calc.net*.08));
});
