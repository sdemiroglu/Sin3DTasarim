'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const G=require('../geometry.js'),C=require('../core.js');
const source=name=>fs.readFileSync(__dirname+'/../'+name,'utf8');
const file=name=>new File([fs.readFileSync(__dirname+'/../assets/model/'+name)],name);
const defaults={material:'PLA',qty:1,price:459,watts:150,kwh:5,machine:12,failure:10,work:20,wage:480,setup:20,margin:30,sale:'',speed:18,density:1.24};

// Tarayıcı dışı testler için anahtar ve nesne kopyalama davranışını taklit eder.
function fixtureDB(){
  const tables={},queue=fn=>queueMicrotask(fn);
  let next=1;
  const db={
    close(){},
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
    queue(()=>{if(!Object.keys(tables).length)r.onupgradeneeded();r.onsuccess()});
    return r;
  }};
}
function fixture(indexedDB=fixtureDB(),options={}){
  const els=new Map();
  function $(id){
    if(!els.has(id))els.set(id,{hidden:true,value:'',dataset:{},setAttribute(){},replaceChildren(){},hasAttribute(){return true},focus(){}});
    return els.get(id);
  }
  const env={indexedDB,location:{protocol:'file:'},Blob,URL,ArrayBuffer,TextDecoder,Uint8Array,AbortController,atob,setTimeout,clearTimeout,
    TSGeometry:G,calculate:C.calculate,MeshView:{poster:solids=>'data:image/png;base64,'+solids.length},
    cleanText:(s,n)=>s.slice(0,n),freshValues:()=>({...defaults}),currentRate:()=>459,rateMode:()=>'auto',
    window:{addEventListener(){}},$,all:()=>[],set:(id,v)=>{$(id).textContent=v},on:(id,fn)=>{$(id).onclick=fn},
    tr:String,esc:String,icon:String,duration:String,money:x=>x+' kuruş',dateText:String,notify(){},ask:(t,m,b,fn)=>fn()};
  // Yerel kayıt testleri, oturumu geri yüklenen ve ağa yazmayan bir yayıncıyla çalışır.
  env.TaiGitHub={saved:{current:()=>1,restore:async()=>({actor:{latest:async()=>[]},id:1})}};
  Object.assign(env,options);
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
test('Liste iki modelin satış tutarını doğru toplar ve miktar değişince yenilenir',async()=>{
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
test('Adet güncellenirken özel hazırlık bedeli korunur ve eski alanlar temizlenir',async()=>{
  const {api}=fixture(),{row}=await ingest(api,file('disli.stl'));
  const item=await api.saveItem(row,null,1,{tax:8,pack:50,setup:99.99});
  const qty=await api.saveItem(item,null,2);
  const q=api.quote(qty);
  assert.equal(q.cfg.tax,undefined);assert.equal(q.cfg.pack,undefined);assert.equal(q.cfg.setup,99.99);
  assert.equal(q.calc.rows[5],9999);assert.equal(q.calc.gross,q.calc.net);
});

// Her açılış ayrı bir JavaScript bağlamı kullanır. Yalnızca cihaz verileri paylaşılır.
function publisherDevice(){
  const db=fixtureDB(),archive=fixtureDB(),values=new Map(),calls=[];
  const device={status:200,blocked:false,db,archive,values,calls,push:true};
  const secret='github'+'_pat_'+'fixture';
  device.open=async(pathname='/Sin3DTasarim/')=>{
    const events={};
    const localStorage={
      getItem:k=>values.get(k)??null,
      setItem(k,v){if(device.blocked)throw Error('blocked');values.set(k,v)},
      removeItem:k=>values.delete(k)
    };
    const env={localStorage,location:{protocol:'https:',pathname,href:'https://example.test'+pathname},indexedDB:db,
      crypto:require('node:crypto').webcrypto,AbortController,TextEncoder,TextDecoder,setTimeout,clearTimeout,
      async fetch(url,o){
        const auth=o.headers?.Authorization;
        calls.push({url,auth:!!auth});
        if(device.status===0)throw Error('offline');
        if(device.status!==200)return new Response('{}',{status:device.status});
        if(auth&&auth!=='Bearer '+secret)return new Response('{}',{status:401});
        if(url.endsWith('/Sin3DTasarim'))return Response.json({full_name:'sdemiroglu/Sin3DTasarim',private:false,default_branch:'main',permissions:{push:device.push}});
        return new Response('{}',{status:404});
      }};
    vm.createContext(env);vm.runInContext(source('github.js')+'\nthis.gh=TaiGitHub',env);
    let cleanup=null;
    const page=fixture(archive,{TaiGitHub:env.gh,location:env.location,
      window:{addEventListener(k,fn){events[k]=fn}},
      showDialog(t,b,l,fn){cleanup=fn},closeDialog(){cleanup?.();cleanup=null}});
    const {$}=page;
    page.login=async(value=secret)=>{
      $('githubConnect').onclick();$('githubToken').value=value;await $('githubLogin').onclick();
      assert.equal($('githubToken').value,'');
    };
    page.events=events;
    page.refresh=()=>$('githubRefresh').onclick();
    await page.refresh();
    return page;
  };
  return device;
}
test('Yayıncı oturumu Yenile ve sayfa açılışında korunur, çıkış tüm sekmelerde kalıcıdır',async()=>{
  const device=publisherDevice(),a=await device.open();
  assert.equal(a.api.publishing(),false);
  const local=fixture(device.archive);
  const {row}=await ingest(local.api,file('disli.stl'));
  await local.api.saveItem(row,null,2);
  await a.login();
  assert.equal(a.api.publishing(),true);
  assert.equal(device.values.size,1);
  const [[scope,id]]=device.values;
  const saved=device.db.tables.sessions.get(scope);
  assert.ok(/^[a-f0-9]{32}$/.test(id));
  assert.equal(saved.id,id);assert.equal(saved.key.extractable,false);
  assert.equal(saved.key.algorithm.name,'AES-GCM');assert.equal(saved.iv.byteLength,12);
  assert.ok(saved.data.byteLength>16);
  assert.ok(!JSON.stringify(saved).includes('github_pat_'));
  await a.refresh();assert.equal(a.api.publishing(),true);
  const b=await device.open('/Sin3DTasarim/index.html');
  assert.equal(b.api.publishing(),true);
  assert.match(b.$('githubConnect').innerHTML,/Yayıncı çıkışı/);
  assert.equal(b.$('publisherNotice').hidden,false);
  const c=await device.open('/baska-site/');
  assert.equal(c.api.publishing(),false);
  await b.$('githubConnect').onclick();
  a.events.storage({key:scope});
  assert.equal(a.api.publishing(),false);assert.equal(b.api.publishing(),false);
  assert.equal(device.values.size,0);assert.equal(device.db.tables.sessions.size,0);
  assert.equal(device.archive.tables.models.get(row.id).item.qty,2);
  assert.equal((await device.open()).api.publishing(),false);
});
test('İnternet kesintisi, istek sınırı ve sunucu hatası oturumu kapatmaz',async()=>{
  const d=publisherDevice(),a=await d.open();await a.login();
  for(const status of [0,403,429,500]){
    d.status=status;
    const b=await d.open();
    assert.equal(b.api.publishing(),true);
    assert.equal(b.$('githubError').hidden,false);
    d.status=200;await b.refresh();
    assert.equal(b.api.publishing(),true);assert.equal(b.$('githubError').hidden,true);
    assert.ok(d.calls.at(-1).auth);
  }
});
test('Hatalı giriş kaydedilmez, geçersiz kılınan oturum yeniden açılmaz',async()=>{
  const d=publisherDevice(),a=await d.open();
  await a.login('github'+'_pat_'+'invalid');
  assert.equal(d.values.size,0);assert.equal(a.api.publishing(),false);
  await a.login();d.status=401;
  const b=await d.open();
  assert.equal(b.api.publishing(),false);assert.match(b.$('githubError').textContent,/geçersiz/);
  assert.equal(d.db.tables.sessions.size,0);
  d.status=200;assert.equal((await d.open()).api.publishing(),false);
});
test('Depolama engellendiğinde geçici giriş uyarısı görünür, anahtar saklanmaz',async()=>{
  const d=publisherDevice();d.blocked=true;
  const a=await d.open();await a.login();
  assert.equal(a.api.publishing(),true);assert.match(a.$('githubNote').textContent,/saklayamadı/);
  assert.equal(d.values.size,0);assert.equal(d.db.tables.sessions.size,0);
  assert.equal((await d.open()).api.publishing(),false);
});

async function removalPage({admin=true,remoteOnly=false,fail=false}={}){
  const db=fixtureDB(),local=fixture(db);
  const model={key:'a'.repeat(32),name:'disli.stl',created:Date.now(),size:123,poster:true};
  let id;
  if(!remoteOnly){
    const {row}=await ingest(local.api,file(model.name));id=row.id;
    await local.api.saveItem(row,null,2);
    db.tables.models.get(id).cloudKey=model.key;
  }
  const calls=[];
  const actor={admin,latest:async()=>[model],removeModel:async m=>{
    calls.push(m.key);if(fail)throw Error('İşlem reddedildi.');return [];
  }};
  const dialogs=[];
  const page=fixture(db,{
    TaiGitHub:{saved:{current:()=>1,restore:async()=>({actor,id:1})},picture:()=>'/resim.png'},
    showDialog(title){dialogs.push(title)},closeDialog(){dialogs.push('closed')}
  });
  page.$('arsiv').hidden=false;
  await page.$('githubRefresh').onclick();
  return {...page,calls,dialogs,id:id||'gh-'+model.key};
}
test('Silme onay gerektirir, iptal verileri korur. Onay dosya, önizleme ve fiyat satırını temizler',async()=>{
  const p=await removalPage(),{$,id,calls,dialogs}=p;
  const {models,files,posters}=p.indexedDB.tables;
  assert.equal($('githubBadge').textContent,'Yönetici');
  assert.match($('archiveGrid').innerHTML,/Cihazdan ve GitHub’dan sil/);
  await p.action(id,'delete-cloud');
  assert.equal(dialogs[0],'Cihazdan ve GitHub’dan sil');
  await $('cancelRemoval').onclick();
  assert.equal(calls.length,0);assert.equal($('listCount').textContent,1);
  assert.equal(models.size+files.size+posters.size,3);
  await p.action(id,'delete-cloud');await $('confirmRemoval').onclick();
  assert.deepEqual(calls,['a'.repeat(32)]);
  assert.equal(models.size+files.size+posters.size,0);
  assert.equal($('listCount').textContent,0);assert.equal($('archiveCount').textContent,0);
});
test('GitHub hatası sırasında fiyat satırı, önizleme ve yerel model korunur',async()=>{
  const p=await removalPage({fail:true}),{$,id}=p;
  await p.action(id,'delete-cloud');await $('confirmRemoval').onclick();
  const {files,models,posters}=p.indexedDB.tables;
  assert.ok(files.has(id)&&posters.has(id));assert.equal(models.get(id).item.qty,2);
  assert.equal($('archiveCount').textContent,1);assert.equal($('listCount').textContent,1);
  assert.match($('githubError').textContent,/korundu/);
  assert.equal($('githubRefresh').disabled,false);
});
test('Yönetici yalnız GitHub’daki modeli indirmeden silebilir. Yayıncı bu işlemi başlatamaz',async()=>{
  const p=await removalPage({remoteOnly:true}),{$,id}=p;
  assert.match($('archiveGrid').innerHTML,/GitHub’dan sil/);
  await p.action(id,'delete-cloud');await $('confirmRemoval').onclick();
  assert.equal(p.calls.length,1);assert.equal($('archiveCount').textContent,0);
  const guest=await removalPage({remoteOnly:true,admin:false});
  assert.doesNotMatch(guest.$('archiveGrid').innerHTML,/delete-cloud/);
  await guest.action(guest.id,'delete-cloud');
  assert.equal(guest.dialogs.length+guest.calls.length,0);
});
test('Yönetici sadece yerel kopyayı kaldırdığında GitHub’daki ürün eskisi gibi listelenir',async()=>{
  const p=await removalPage();
  await p.action(p.id,'delete-cloud');await p.$('deleteOnlyLocal').onclick();
  assert.equal(p.calls.length,0);
  assert.equal(p.indexedDB.tables.files.size,0);
  assert.equal(p.$('archiveCount').textContent,1);assert.equal(p.$('listCount').textContent,0);
  assert.match(p.$('archiveGrid').innerHTML,/data-model="gh-/);
});
test('Yerel ad kartta, aramada ve listede kalır. Özgün dosya adı değişmez',async()=>{
  const db=fixtureDB(),p=fixture(db,{showDialog(){},closeDialog(){}});
  p.$('arsiv').hidden=false;
  const {row}=await ingest(p.api,file('disli.stl'));await p.api.refresh();
  assert.match(p.$('archiveGrid').innerHTML,/Ürün adı ver/);
  assert.equal(row.cover,'print');
  await p.action(row.id,'edit');
  p.$('cardTitle').value='  Büyük   Dişli  ';
  await p.$('saveCard').onclick();
  assert.equal(db.tables.models.get(row.id).title,'Büyük Dişli');
  assert.equal(db.tables.models.get(row.id).name,'disli.stl');
  const again=fixture(db);again.$('arsiv').hidden=false;await again.api.refresh();
  assert.match(again.$('archiveGrid').innerHTML,/Büyük Dişli/);
  for(const key of ['büyük','disli','yok']){
    again.$('archiveSearch').value=key;again.$('archiveSearch').oninput();
    assert.equal(again.$('archiveGrid').innerHTML.includes('Büyük Dişli'),key!=='yok');
  }
  await again.action(row.id,'add');again.$('showPrices').onclick();
  assert.match(again.$('priceRows').innerHTML,/Büyük Dişli/);
});
test('Eski yerel baskı görünümü yenilenir. Kullanıcının seçtiği fotoğraf değiştirilmez',async()=>{
  const db=fixtureDB(),p=fixture(db);
  const {row}=await ingest(p.api,file('disli.stl'));
  const photo=(await ingest(p.api,file('disli-seti.3mf'))).row;
  delete db.tables.models.get(row.id).cover;
  db.tables.posters.set(row.id,'eski');
  db.tables.models.get(photo.id).cover='photo';db.tables.posters.set(photo.id,'özel');
  p.$('arsiv').hidden=false;
  await p.api.refresh();
  for(let i=0;i<100&&!db.tables.models.get(row.id).cover;i++)await new Promise(r=>setTimeout(r,30));
  assert.equal(db.tables.models.get(row.id).cover,'print');
  assert.notEqual(db.tables.posters.get(row.id),'eski');
  assert.equal(db.tables.models.get(photo.id).cover,'photo');assert.equal(db.tables.posters.get(photo.id),'özel');
  assert.equal(db.tables.files.size,2);
});

test('ZIP · tek kayıt, tüm set ve parça fiyatı, tür ve alt klasör araması',async()=>{
  const {api,indexedDB,$}=fixture();
  const f=new File([require('./zip-fixture.js').mixed()],'Parçalar.ZIP');
  const {row}=await ingest(api,f);
  const {files,posters,models}=indexedDB.tables;
  assert.equal(files.size,1);assert.equal(posters.size,1);assert.equal(models.size,1);
  assert.deepEqual(await files.get(row.id).arrayBuffer(),await f.arrayBuffer());
  assert.equal(row.bundle.files,2);assert.equal(row.bundle.count,3);
  const set=api.quote(row);assert.equal(set.choice,-1);assert.ok(set.calc.gross>0);
  const part=api.quote(await api.saveItem(row,{...set.params,choice:2},1));
  assert.ok(part.result.weight>0&&part.result.weight<set.result.weight);
  $('arsiv').hidden=false;await api.refresh();
  for(const kind of ['ZIP','STL','3MF']){
    $('archiveType').value=kind;api.render();assert.match($('archiveGrid').innerHTML,/3 parça/);
  }
  $('archiveSearch').value='alt/tek';api.render();assert.match($('archiveGrid').innerHTML,/Parçalar.ZIP/);
  $('archiveSearch').value='bulunmayan';api.render();assert.match($('archiveGrid').innerHTML,/Eşleşen model yok/);
});
test('ZIP · bozuk model bulunan sete fiyat, görsel veya eksik kayıt eklenmez',async()=>{
  const {api,indexedDB}=fixture(),{zip}=require('./zip-fixture.js');
  await api.refresh();
  const src=await file('disli.stl').arrayBuffer();
  const f=new File([zip({'tek.stl':src,'parça.3mf':'broken'})],'Hatalı.zip');
  await assert.rejects(ingest(api,f),/parça.3mf/);
  const {models,files,posters}=indexedDB.tables;
  assert.equal(models.size+files.size+posters.size,0);
});

test('Ziyaretçi genel modelleri ve fiyatları inceler. Dosya seçme, sürükleme ve fiyat düzenleme kapalıdır',async()=>{
  const db=fixtureDB(),local=fixture(db);
  const {row}=await ingest(local.api,file('disli.stl'));
  await local.api.saveItem(row,null);
  const model={key:'b'.repeat(32),name:'zip1.zip',title:'Genel set',created:Date.now(),size:222,poster:true,
    bundle:{files:2,count:3,formats:['STL','3MF'],extras:0}};
  const guest=fixture(db,{TaiGitHub:{saved:{restore:async()=>null},browse:async()=>[model],picture:()=>'/poster.png'}});
  const {$,api}=guest;
  $('arsiv').hidden=false;
  await $('galleryRefresh').onclick();
  assert.equal(api.publishing(),false);
  assert.equal($('githubConnect').disabled,false);
  assert.equal($('galleryStatus').hidden,false);
  for(const id of ['archiveAdd','archiveDrop','githubPanel','archiveHelp','publishPriceBar','privateTotal','archiveMeta','archivePrices'])assert.equal($(id).hidden,true,id);
  for(const id of ['archiveAdd','archiveDrop','archiveInput','modelFile'])assert.equal($(id).disabled,true,id);
  assert.equal($('archiveCount').textContent,1);
  assert.equal($('listCount').textContent,0);
  assert.equal($('archiveSwitch').hidden,false);
  assert.equal($('selectFile').accept,'image/*');
  const html=$('archiveGrid').innerHTML;
  assert.match(html,/Fiyat listeme ekle/);
  assert.match(html,/Genel set/);assert.match(html,/3 parça/);
  assert.match(html,/İncele/);assert.match(html,/poster.png/);
  assert.doesNotMatch(html,/disli.stl|data-archive="(?!(?:open|guest-add)")|Listeye ekle|Ürün adı ver|₺/);
  const files=[file('disli.stl')];
  $('archiveInput').click=()=>assert.fail('Dosya seçici açılmamalı');
  $('archiveAdd').onclick();$('archiveDrop').onclick();
  $('archiveInput').files=files;$('archiveInput').onchange();
  $('archiveDrop').classList={remove(){}};
  $('archiveDrop').ondrop({preventDefault(){},dataTransfer:{files}});
  await api.importMany(files);
  await assert.rejects(ingest(api,files[0]),/yayıncı girişi/);
  await assert.rejects(api.saveItem(row,null),/yayıncı girişi/);
  await guest.action(row.id,'delete');await guest.action(row.id,'unlist');
  $('showPrices').onclick();
  assert.equal($('archivePrices').hidden,false);
  assert.match($('priceRows').innerHTML,/Genel set/);
  assert.match($('priceRows').innerHTML,/Fiyat henüz yayınlanmadı/);
  assert.doesNotMatch($('priceRows').innerHTML,/disli.stl|data-qty-input|Listeden çıkar|Hesaba aktar/);
  assert.equal(db.tables.models.size,1);assert.ok(db.tables.models.get(row.id).item);
});

test('Yükleme araçları girişle açılır. Çıkışta liste gizlenir ve tekrar girişte yerel bilgiler korunur',async()=>{
  const device=publisherDevice(),local=fixture(device.archive);
  const {row}=await ingest(local.api,file('disli.stl'));
  await local.api.saveItem(row,null,2);
  const a=await device.open(),{$}=a;
  $('arsiv').hidden=false;
  await a.refresh();
  assert.equal($('archiveCount').textContent,0);
  await a.login('github_pat_invalid');
  assert.equal($('archiveDrop').hidden,true);
  await a.login();
  for(const id of ['archiveAdd','archiveDrop','archiveSwitch','githubPanel','archiveMeta','archiveHelp'])assert.equal($(id).hidden,false,id);
  for(const id of ['archiveAdd','archiveDrop','archiveInput','modelFile'])assert.equal($(id).disabled,false,id);
  assert.equal($('galleryStatus').hidden,true);
  assert.equal($('archiveCount').textContent,1);
  $('showPrices').onclick();
  assert.equal($('archivePrices').hidden,false);
  await $('githubConnect').onclick();
  for(const id of ['archiveAdd','archiveDrop','archivePrices','privateTotal'])assert.equal($(id).hidden,true,id);
  assert.equal($('archiveCount').textContent,0);
  assert.equal($('archiveGrid').innerHTML.includes('disli.stl'),false);
  await a.login();
  assert.equal($('listCount').textContent,1);
  assert.equal(device.archive.tables.models.get(row.id).item.qty,2);
});

test('Yazma yetkisi doğrulanamayan kullanıcı ve yetkisi kaldırılan kayıtlı oturum galeriye döner',async()=>{
  const d=publisherDevice(),p=await d.open();
  d.push=false;
  await p.login();
  assert.equal(p.api.publishing(),false);
  assert.equal(p.$('archiveAdd').hidden,true);
  assert.match(p.$('githubLoginError').textContent,/yetkisi doğrulanamadı/);
  d.push=true;await p.login();assert.equal(p.api.publishing(),true);
  d.push=undefined;
  const next=await d.open();
  assert.equal(next.api.publishing(),false);
  assert.equal(next.$('archiveDrop').hidden,true);
  assert.equal(next.$('galleryStatus').hidden,false);
  assert.equal(d.db.tables.sessions.size,0);
});

test('Genel liste aramayı ve türü korur, satış fiyatı yayıncıya aittir ve tablo salt okunurdur',async()=>{
  const data=[{key:'c'.repeat(32),name:'Teker.zip',title:'Dişli Çark',created:12345,size:222,poster:true,
    publicPrice:{gross:25051,qty:2,updated:Date.now(),kind:'part',part:3},
    bundle:{files:3,count:4,formats:['STL','3MF'],extras:0}},
    {key:'d'.repeat(32),name:'Mil.stl',title:'Mil',size:20,created:12346,poster:false}];
  const page=fixture(fixtureDB(),{TaiGitHub:{saved:{restore:async()=>null},browse:async()=>data,picture:()=>'/p.png'},
    freshValues(){throw Error('Ziyaretçinin maliyetleri kullanılmamalı')}});
  const {$}=page;
  $('arsiv').hidden=false;await $('galleryRefresh').onclick();
  $('archiveSearch').value='DISLI';$('archiveSearch').oninput();
  assert.match($('archiveGrid').innerHTML,/Dişli Çark/);
  $('showPrices').onclick();
  assert.equal($('archiveFilters').hidden,false);assert.equal($('privateTotal').hidden,true);
  const list=$('priceRows').innerHTML;
  assert.match(list,/25051 kuruş/);assert.match(list,/12526 kuruş/);
  assert.match(list,/Parça 3 · 2 adet/);assert.match(list,/3D incele/);
  assert.doesNotMatch(list,/Mil|<input|data-archive="(?!(?:open|guest-add)")|Ayarla|indir|Hesaba aktar/);
  $('archiveSearch').value='';$('archiveType').value='3MF';$('archiveType').onchange();
  assert.doesNotMatch($('priceRows').innerHTML,/Mil/);
  $('showModels').onclick();assert.doesNotMatch($('archiveGrid').innerHTML,/Mil/);
  $('archiveType').value='';$('showPrices').onclick();assert.match($('priceRows').innerHTML,/Mil/);
  await page.action('gh-'+data[0].key,'add');assert.equal($('publishPrices').disabled,true);
});

function guestCatalog(){
  const make=(c,title,gross)=>({key:c.repeat(32),title,name:title+'.stl',created:1000,size:10,poster:false,
    publicPrice:gross===null?null:{kind:'unit',qty:1,part:0,gross,updated:Date.now()}});
  const data=[make('a','Somun',2510),make('b','Vida',4080),make('c','Kapak',null)];
  const values=new Map(),storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
  const open=async(store=storage)=>{
    const events={},messages=[];
    const p=fixture(fixtureDB(),{localStorage:store,notify:t=>messages.push(t),
      window:{addEventListener(k,cb){events[k]=cb}},
      TaiGitHub:{saved:{restore:async()=>null,scope:()=>'session'},browse:async()=>data}});
    p.$('arsiv').hidden=false;await p.$('galleryRefresh').onclick();
    return {...p,events,messages};
  };
  return {open,data,storage,values};
}
test('Ziyaretçi fiyat listesi · seçme, tekrarı önleme, tam toplam ve tarayıcıda kalıcılık',async()=>{
  const {open,data,values}=guestCatalog(),p=await open(),{$}=p;
  const [a,b]=data.map(m=>'gh-'+m.key);
  assert.equal($('listCount').textContent,0);
  await p.action(a,'guest-add');await p.action(a,'guest-add');
  assert.equal($('listCount').textContent,1);assert.match($('archiveGrid').innerHTML,/Listemde · Gör/);
  $('archiveSearch').value='Vida';$('archiveSearch').oninput();
  $('showPrices').onclick();
  assert.equal($('guestSummary').hidden,false);
  assert.equal($('guestTotal').textContent,'2510 kuruş');
  assert.match($('priceRows').innerHTML,/Somun/);assert.doesNotMatch($('priceRows').innerHTML,/Vida|Kapak/);
  $('guestAll').onclick();assert.match($('priceRows').innerHTML,/Vida/);
  await p.action(b,'guest-add');await p.action(b,'guest-view');
  assert.equal($('guestTotalLabel').textContent,'Toplam');assert.equal($('guestTotal').textContent,'6590 kuruş');
  assert.equal($('listCount').textContent,2);assert.equal(values.size,1);
  assert.deepEqual(JSON.parse([...values.values()][0]),[data[0].key,data[1].key]);
  const q=await open();q.$('showPrices').onclick();assert.equal(q.$('guestTotal').textContent,'6590 kuruş');
  await q.action(a,'guest-remove');assert.equal(q.$('guestTotal').textContent,'4080 kuruş');
  assert.equal(data.length,3);assert.equal(data[0].publicPrice.gross,2510);
  p.events.storage({key:[...values.keys()][0]});
  assert.equal($('listCount').textContent,1);
  await q.action(b,'guest-remove');assert.equal(q.$('guestSummary').hidden,true);
  assert.match(q.$('priceRows').innerHTML,/Listeniz boş/);
  assert.equal(values.size,0);
  const other=await open();assert.equal(other.$('listCount').textContent,0);
});
test('Ziyaretçi · fiyat bekleyen, fiyatı değişen ve yayından kaldırılan ürünler',async()=>{
  const {open,data}=guestCatalog(),p=await open(),{$}=p;
  const [a,b,c]=data.map(m=>'gh-'+m.key);
  await p.action(c,'guest-add');$('showPrices').onclick();
  assert.equal($('guestTotal').textContent,'—');assert.match($('guestTotalInfo').textContent,/1 model/);
  await p.action(a,'guest-add');await p.action(b,'guest-add');
  assert.equal($('guestTotalLabel').textContent,'Ara toplam');
  assert.equal($('guestTotal').textContent,'6590 kuruş');
  data[0].publicPrice.gross=9000;data.splice(1,1);await $('galleryRefresh').onclick();
  assert.equal($('listCount').textContent,2);assert.equal($('guestTotal').textContent,'9000 kuruş');
  assert.doesNotMatch($('priceRows').innerHTML,/Vida/);
  await p.action(b,'guest-add');assert.equal($('listCount').textContent,2);
  data[1].publicPrice={kind:'set',qty:2,part:0,updated:Date.now(),gross:4500};
  await $('galleryRefresh').onclick();assert.equal($('guestTotal').textContent,'13500 kuruş');
  assert.equal($('guestTotalLabel').textContent,'Toplam');
  assert.doesNotMatch($('priceRows').innerHTML,/data-qty-input|data-archive="(?:add|edit|delete|transfer|publish|unlist)"/);
});
test('Ziyaretçi · depolama engelliyken sekmedeki liste çalışır ve uyarı verir',async()=>{
  const {open,data}=guestCatalog(),bad=()=>{throw Error('blocked')};
  const p=await open({getItem:bad,setItem:bad,removeItem:bad});
  await p.action('gh-'+data[0].key,'guest-add');
  await p.action('gh-'+data[1].key,'guest-add');
  p.$('showPrices').onclick();
  assert.equal(p.$('guestTotal').textContent,'6590 kuruş');
  assert.match(p.messages.at(-1),/bu sekmede/);
  assert.equal((await open()).$('listCount').textContent,0);
});
