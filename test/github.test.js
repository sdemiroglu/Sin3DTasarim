'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),{webcrypto}=require('node:crypto');
const script=fs.readFileSync(__dirname+'/../github.js','utf8');
const target='sdemiroglu/Sin3DTasarim',branch='taisoft-arsiv';
const api='https://api.github.com/repos/'+target,raw='https://raw.githubusercontent.com/'+target+'/';
const example='github'+'_pat_'+'test';
const fake=()=>{
  const objects=new Map(),calls=[],errors=[];
  const permissions={push:true,admin:true};
  let next=0,head=null;
  const add=obj=>{const sha=(++next).toString(16).padStart(40,'0');objects.set(sha,obj);return sha};
  const response=(value,status=200)=>new Response(Buffer.isBuffer(value)?value:JSON.stringify(value),{status});
  const none=()=>response({},404);
  async function fetch(url,opts){
    try{
      const path=url.split('?')[0],auth=opts.headers?.Authorization;
      calls.push({url,method:opts.method||'GET',auth:!!auth});
      assert.equal(opts.credentials,'omit');assert.equal(opts.redirect,'error');
      assert.ok(!url.includes(example));
      if(path.startsWith(raw)){
        assert.ok(!auth);
        const [revision,...route]=path.slice(raw.length).split('/');
        const commit=objects.get(revision===branch?head:revision);
        if(!commit)return none();
        const tree=objects.get(commit.tree),body=objects.get(tree[route.join('/')]);
        return body?response(body):none();
      }
      assert.ok(path.startsWith(api));
      const route=path.slice(api.length),body=opts.body?JSON.parse(opts.body):null;
      if(auth)assert.equal(auth,'Bearer '+example);
      if(body)assert.ok(auth);
      if(!route)return response({private:false,full_name:target,default_branch:'main',permissions});
      if(route==='/git/ref/heads/'+branch)return head?response({object:{sha:head}}):none();
      if(route==='/git/blobs')return response({sha:add(Buffer.from(body.content,'base64'))},201);
      if(route.startsWith('/git/blobs/'))return response({encoding:'base64',content:objects.get(route.split('/').pop()).toString('base64')});
      if(route==='/git/trees'){
        const tree={...objects.get(body.base_tree)};
        for(const row of body.tree){
          if(row.sha===null){
            if(!Object.hasOwn(tree,row.path))return response({},422);
            delete tree[row.path];
          }else tree[row.path]=row.sha||add(Buffer.from(row.content));
        }
        return response({sha:add(tree)},201);
      }
      if(route.startsWith('/git/trees/')){
        const tree=objects.get(route.split('/').pop());
        return response({tree:Object.entries(tree).map(([path,sha])=>({path,sha,type:'blob'})),truncated:false});
      }
      if(route==='/git/commits')return response({sha:add(body)},201);
      if(route.startsWith('/git/commits/'))return response({tree:{sha:objects.get(route.split('/').pop()).tree}});
      if(route==='/git/refs'){
        assert.equal(body.ref,'refs/heads/'+branch);
        if(head)return response({},422);
      }else{
        assert.equal(route,'/git/refs/heads/'+branch);
        assert.equal(opts.method,'PATCH');assert.equal(body.force,false);
        if(objects.get(body.sha).parents[0]!==head)return response({},409);
      }
      head=body.sha;return response({object:{sha:head}});
    }catch(e){errors.push(e);throw e}
  }
  return {calls,fetch,errors,permissions,
    paths:()=>Object.keys(objects.get(objects.get(head).tree))};
};
function client(fetch){
  let time=100000;
  const ctx={fetch,crypto:webcrypto,AbortController,Blob,File,TextDecoder,Uint8Array,atob,btoa,clearTimeout,setTimeout,Date:{now:()=>time+=2000}};
  vm.createContext(ctx);vm.runInContext(script+'\nthis.gh=TaiGitHub',ctx);
  return ctx.gh;
}
const owner=gh=>gh.authorize(example,new AbortController().signal);
const model=(gh,name,size)=>({key:gh.randomKey(),name,size,created:Date.now()});
const bytes=name=>fs.readFileSync(__dirname+'/../assets/model/'+name);
test('İki cihaz · yetkili yükleme, kimliksiz önizleme ve özgün dosyanın alınması',async()=>{
  const s=fake(),a=client(s.fetch),writer=await owner(a);
  assert.equal((await writer.latest()).length,0);
  const data=bytes('disli.stl'),row=model(a,'Dişli ü.stl',data.length);
  await writer.upload(row,new Blob([data]),'data:image/png;base64,AQID');
  const split=s.calls.length,b=client(s.fetch),all=await b.browse();
  assert.equal(all.length,1);assert.equal(all[0].name,row.name);
  assert.match(b.picture(all[0]),/preview\.png$/);
  const downloaded=await b.download(all[0]);
  assert.ok(data.equals(Buffer.from(await downloaded.arrayBuffer())));
  assert.equal(downloaded.name,row.name);
  assert.ok(s.calls.slice(split).every(r=>!r.auth&&r.method==='GET'));
  assert.equal(s.errors.length,0);
  await writer.upload(row,new Blob([data]),null);
  assert.equal((await b.browse()).length,1);
});
test('Çok parçalı model tekrar birleştirilir, bozuk parça algılanır',async()=>{
  const s=fake(),a=client(s.fetch),writer=await owner(a);
  const data=Buffer.alloc(8*1024*1024+53,61);data[0]=49;data[data.length-1]=6;
  const row=model(a,'Büyük.3mf',data.length);
  await writer.upload(row,new Blob([data]));
  const [m]=await a.browse();assert.equal(m.hashes.length,2);
  const result=await a.download(m);
  assert.ok(Buffer.from(await result.arrayBuffer()).equals(data));
  m.hashes[0]='0'.repeat(64);await assert.rejects(a.download(m),/bütünlüğü/);
  assert.equal(s.errors.length,0);
});
test('İki yayıncı aynı adla eşzamanlı model eklediğinde her ikisi de korunur',async()=>{
  const s=fake(),a=client(s.fetch),b=client(s.fetch),x=await owner(a),y=await owner(b);
  const d=bytes('disli-seti.3mf'),f=new Blob([d]),make=()=>model(a,'Set.3mf',d.length);
  await Promise.all([x.upload(make(),f),y.upload(make(),f)]);
  assert.equal((await a.browse()).length,2);
  await Promise.all([x.upload(make(),f),y.upload(make(),f)]);
  const publicList=await b.browse();
  assert.equal(new Set(publicList.map(m=>m.key)).size,4);
  assert.equal(s.errors.length,0);
});
test('İzin verilmemiş depo, geçersiz dizin ve yanlış kimlik bilgileri reddedilir',async()=>{
  const gh=client(async()=>new Response(JSON.stringify({private:true,full_name:target})));
  await assert.rejects(owner(gh),/herkese açık/);
  await assert.rejects(gh.authorize('none',new AbortController().signal),/fine-grained/);
  const blocked=client(async()=>new Response('{}',{status:401}));
  await assert.rejects(owner(blocked),/geçersiz/);
  const wrong=client(async()=>new Response(JSON.stringify({version:1,models:[{key:'../x'}]})));
  await assert.rejects(wrong.browse(),/geçersiz/);
});
test('Yarım yükleme dizine eklenmez, çıkış yapıldıktan sonra yazılamaz',async()=>{
  const s=fake(),gh=client((url,opts)=>url===api+'/git/trees'?Promise.resolve(new Response('{}',{status:403})):s.fetch(url,opts));
  const ctl=new AbortController(),writer=await gh.authorize(example,ctl.signal),data=bytes('disli.stl'),f=new Blob([data]);
  const row=model(gh,'Model.stl',data.length);
  await assert.rejects(writer.upload(row,f),/reddetti/);assert.equal((await gh.browse()).length,0);
  ctl.abort();await assert.rejects(writer.upload(row,f),/kapatıldı/);
  assert.equal(s.errors.length,0);
});
test('Yönetici parçalı modeli, önizlemesini ve genel kaydını tek işlemde siler. Aynı adlı ürün korunur',async()=>{
  const s=fake(),gh=client(s.fetch),actor=await owner(gh);
  const file=new Blob([Buffer.alloc(8*1024*1024+8,32)]);
  const row=model(gh,'Dişli.3mf',file.size);
  await actor.upload(row,file,'data:image/png;base64,AQID');
  const other=model(gh,row.name,9);
  await actor.upload(other,new Blob(['other one']),'data:image/png;base64,AQID');
  assert.equal(s.paths().filter(p=>p.includes(row.key)).length,3);
  const selected=(await actor.latest()).find(m=>m.key===row.key);
  const split=s.calls.length;
  const next=await actor.removeModel(selected);
  assert.equal(next.length,1);assert.equal(next[0].key,other.key);
  assert.equal(s.calls.slice(split).filter(r=>r.method==='PATCH').length,1);
  assert.equal(s.paths().filter(p=>p.includes(row.key)).length,0);
  assert.equal(s.paths().filter(p=>p.includes(other.key)).length,2);
  const remaining=await client(s.fetch).browse();
  assert.equal(remaining.length,1);
  assert.equal(await (await gh.download(remaining[0])).text(),'other one');
  await actor.removeModel(remaining[0]);
  assert.deepEqual(s.paths(),['taisoft-arsiv.json']);
  assert.equal((await gh.browse()).length,0);assert.equal(s.errors.length,0);
});
test('Silme sırasında yönetici yetkisi yeniden denetlenir. Değişen kayda ve doğrulanmamış yetkiye yazılmaz',async()=>{
  const s=fake(),gh=client(s.fetch),actor=await owner(gh);
  const [m]=await actor.upload(model(gh,'Ürün.stl',3),new Blob(['ABC']));
  assert.equal(actor.admin,true);
  const split=s.calls.length;
  await assert.rejects(actor.removeModel({...m,name:'başka.stl'}),/değişmiş/);
  await assert.rejects(actor.removeModel({...m,hashes:['a'.repeat(64)]}),/değişmiş/);
  s.permissions.admin=false;
  await assert.rejects(actor.removeModel(m),/yöneticisi/);
  assert.equal(actor.admin,false);
  delete s.permissions.admin;
  const writer=await owner(gh);
  assert.equal(writer.admin,false);
  await assert.rejects(writer.removeModel(m),/yöneticisi/);
  assert.ok(s.calls.slice(split).every(r=>r.method==='GET'));
  assert.equal((await gh.browse()).length,1);assert.equal(s.errors.length,0);
});
test('Silme sırasında eşzamanlı eklenen kayıt korunur ve dal zorlanmaz',async()=>{
  const s=fake(),other=client(s.fetch),second=await owner(other);
  let conflict=false;
  const gh=client(async(url,opts)=>{
    if(conflict&&opts.method==='PATCH'){
      conflict=false;
      await second.upload(model(other,'Yeni.stl',1),new Blob(['X']));
    }
    return s.fetch(url,opts);
  });
  const admin=await owner(gh);
  const [selected]=await admin.upload(model(gh,'Eski.stl',1),new Blob(['Y']));
  conflict=true;
  await admin.removeModel(selected);
  const after=await other.browse();
  assert.equal(after.length,1);assert.equal(after[0].name,'Yeni.stl');
  assert.equal(s.paths().some(p=>p.includes(selected.key)),false);
  assert.equal(s.errors.length,0);
});
test('Dal değişikliği reddedilirse genel model ve önizleme silinmez',async()=>{
  const s=fake(),gh=client(async(url,o)=>o.method==='PATCH'?new Response('{}',{status:403}):s.fetch(url,o));
  const actor=await owner(gh);
  const [m]=await actor.upload(model(gh,'Korunan.stl',1),new Blob(['K']),'data:image/png;base64,AQID');
  await assert.rejects(actor.removeModel(m),/reddetti/);
  assert.equal((await gh.browse())[0].key,m.key);
  assert.equal(s.paths().filter(p=>p.includes(m.key)).length,2);
  assert.equal(s.errors.length,0);
});
test('Ad ve kapak diğer cihazda görünür. Özgün model ve dosya adı değişmez',async()=>{
  const s=fake(),gh=client(s.fetch),writer=await owner(gh),guest=client(s.fetch);
  const f=new Blob(['MODEL']);
  const [start]=await writer.upload({...model(gh,'ABC_57.stl',5),title:'Masa ayağı',cover:'print'},f,'data:image/png;base64,AQID');
  const [first]=await guest.browse();
  assert.equal(first.title,'Masa ayağı');assert.equal(first.cover,'print');
  const split=s.calls.length;
  await writer.editModel(start,'Yedek ayak',null);
  assert.equal(s.calls.slice(split).filter(r=>r.url.endsWith('/git/blobs')&&r.method==='POST').length,0);
  const [renamed]=await guest.browse();
  assert.equal(renamed.title,'Yedek ayak');assert.equal(renamed.cover,'print');
  await assert.rejects(writer.editModel(first,'Eski görünüm',null),/değişmiş/);
  await writer.editModel(renamed,'Ayak · Kırmızı','data:image/png;base64,BAUG','photo');
  const [final]=await guest.browse();
  assert.equal(final.title,'Ayak · Kırmızı');assert.equal(final.cover,'photo');
  const original=await guest.download(final);
  assert.equal(original.name,'ABC_57.stl');assert.equal(await original.text(),'MODEL');
  assert.equal(s.paths().length,3);assert.equal(s.errors.length,0);
  await assert.rejects(writer.editModel(final,'X'.repeat(73),null),/geçersiz/);
  await assert.rejects(writer.editModel(final,'Y','data:text/html;base64,QWI=','photo'),/Önizleme/);
  assert.equal((await guest.browse())[0].title,final.title);
  await writer.removeModel(final);assert.equal((await gh.browse()).length,0);
});
test('Önceki GitHub kataloğunda başlıksız ürünler okunabilir',async()=>{
  const row={key:'a'.repeat(32),name:'Eski.3mf',size:1,created:1,poster:true,hashes:['d'.repeat(64)]};
  const gh=client(async url=>Response.json(url.startsWith(api)?{object:{sha:'a'.repeat(40)}}:{version:1,models:[row]}));
  const [m]=await gh.browse();assert.equal(m.title,'');assert.equal(m.cover,'');assert.equal(m.name,row.name);
});

test('ZIP tek ürün olarak paylaşılır, misafir özgün baytları alır, yönetici tüm seti siler',async()=>{
  const s=fake(),gh=client(s.fetch),writer=await owner(gh);
  const data=require('./zip-fixture.js').mixed(),bundle={files:2,count:3,formats:['STL','3MF'],extras:0};
  const row={...model(gh,'Set.ZIP',data.length),bundle,title:'Motor takımı',cover:'print'};
  await writer.upload(row,new Blob([data]),'data:image/png;base64,AQID');
  const split=s.calls.length,guest=client(s.fetch),all=await guest.browse();
  assert.equal(all.length,1);
  assert.deepEqual(JSON.parse(JSON.stringify(all[0].bundle)),bundle);
  assert.equal(all[0].title,row.title);
  const f=await guest.download(all[0]);
  assert.equal(f.name,row.name);
  assert.ok(data.equals(Buffer.from(await f.arrayBuffer())));
  assert.ok(s.calls.slice(split).every(r=>!r.auth&&r.method==='GET'));
  await writer.removeModel(all[0]);
  assert.equal((await guest.browse()).length,0);
  assert.ok(!s.paths().some(p=>p.includes(row.key)));
});

test('Ziyaretçi satış tutarını görür, maliyet ve müşteri verileri genel dizine yazılmaz',async()=>{
  const s=fake(),gh=client(s.fetch),writer=await owner(gh);
  const publicPrice={gross:54321,qty:2,kind:'set',part:0,updated:Date.now()};
  const f=new Blob(['3mf']);
  const [m]=await writer.upload({...model(gh,'set.3mf',f.size),publicPrice:{...publicPrice,
    margin:40,customer:'Gizli',costs:{wage:200}}},f);
  const guest=client(s.fetch),[seen]=await guest.browse();
  assert.deepEqual(JSON.parse(JSON.stringify(seen.publicPrice)),publicPrice);
  assert.equal(guest.publishPrices,undefined);
  const updated={...publicPrice,gross:34870,kind:'part',part:2};
  const split=s.calls.length;
  await writer.publishPrices([{model:m,price:updated}]);
  assert.equal(s.calls.slice(split).filter(c=>c.method==='PATCH').length,1);
  assert.ok(!s.calls.slice(split).some(c=>c.method==='POST'&&c.url.endsWith('/git/blobs')));
  const [fresh]=await guest.browse();assert.equal(fresh.publicPrice.gross,34870);
  await assert.rejects(writer.publishPrices([{model:m,price:publicPrice}]),/değişti/);
  await assert.rejects(writer.publishPrices([{model:fresh,price:{...updated,qty:0}}]),/geçersiz/);
  await writer.editModel(fresh,'Yeni ürün adı');
  const [renamed]=await guest.browse();
  assert.equal(renamed.publicPrice.gross,34870);
  await writer.removeModel(renamed);assert.equal((await guest.browse()).length,0);
});
test('Eski modellerin fiyatı tek güncellemede yayınlanır, bozuk fiyat galeriye engel olmaz',async()=>{
  const s=fake(),gh=client(s.fetch),writer=await owner(gh),f=new Blob(['ABC']);
  await writer.upload(model(gh,'Eski.stl',3),f);
  const records=await writer.upload({...model(gh,'Diğer.stl',3),publicPrice:{gross:-100}},f);
  assert.ok(records.every(m=>m.publicPrice===null));
  const split=s.calls.length;
  await writer.publishPrices(records.map((model,i)=>({model,price:{gross:10000+i,qty:1,kind:'unit',part:0,updated:Date.now()}})));
  assert.equal(s.calls.slice(split).filter(c=>c.method==='PATCH').length,1);
  assert.equal((await client(s.fetch).browse()).filter(m=>m.publicPrice).length,2);
});
