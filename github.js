'use strict';
// Genel okuma kimliksizdir. Yayıncı bilgileri arşivden ve yedeklerden ayrıdır.
const TaiGitHub=(()=>{
  const repo='sdemiroglu/Sin3DTasarim',branch='taisoft-arsiv',index='taisoft-arsiv.json';
  const api='https://api.github.com/repos/'+repo;
  const raw='https://raw.githubusercontent.com/'+repo+'/';
  const chunkSize=8*1024*1024;
  const check=(ok,m='GitHub arşiv kaydı geçersiz.')=>{if(!ok)throw Error(m)};
  const oid=s=>typeof s==='string'&&/^[a-f0-9]{40}$/.test(s);
  const modelId=s=>typeof s==='string'&&/^[a-f0-9]{32}$/.test(s);
  const randomKey=()=>hex(crypto.getRandomValues(new Uint8Array(16)));
  function hex(bytes){return Array.from(bytes,n=>n.toString(16).padStart(2,'0')).join('')}
  const digest=async data=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',data)));
  function encode(bytes){
    const s=[];
    for(let i=0;i<bytes.length;i+=24576)s.push(btoa(String.fromCharCode(...bytes.subarray(i,i+24576))));
    return s.join('');
  }
  // Fiyat dizininde yalnızca satış tutarı (kuruş), kapsam, miktar ve tarih yer alır.
  function publicPrice(value){
    if(!value)return null;
    const {gross,qty,kind,part,updated}=value;
    if(!Number.isSafeInteger(gross)||gross<0||gross>99999999999999||
      !Number.isInteger(qty)||qty<1||qty>9999||
      !['unit','set','part'].includes(kind)||
      !(kind==='part'?Number.isInteger(part)&&part>=1&&part<=1500:part===0)||
      !Number.isSafeInteger(updated)||updated<=0||updated>=8.64e15)return null;
    return {gross,qty,kind,part,updated};
  }
  function parse(doc){
    check(doc?.version===1&&Array.isArray(doc.models));
    const keys=new Set();
    return doc.models.map(row=>{
      check(row&&modelId(row.key)&&!keys.has(row.key));keys.add(row.key);
      check(typeof row.name==='string'&&row.name.length<=512&&/\.(stl|3mf|zip)$/i.test(row.name)&&!/[\x00-\x1F/\\]/.test(row.name));
      check(Number.isSafeInteger(row.size)&&row.size>0&&Number.isSafeInteger(row.created)&&row.created>0&&row.created<8.64e15);
      check(Array.isArray(row.hashes)&&row.hashes.length===Math.ceil(row.size/chunkSize)&&row.hashes.every(h=>typeof h==='string'&&/^[a-f0-9]{64}$/.test(h)));
      check(typeof row.poster==='boolean');
      const title=row.title??'',cover=row.cover??'',edition=row.edition??'';
      check(typeof title==='string'&&title.length<=72&&!/[\x00-\x1f\x7f]/.test(title));
      check(['','print','photo'].includes(cover)&&(!cover||row.poster));
      check(edition===''||modelId(edition));
      let bundle=null;
      if(/\.zip$/i.test(row.name)){
        const meta=row.bundle;
        check(meta&&Number.isInteger(meta.files)&&meta.files>=1&&Number.isInteger(meta.count)&&
          meta.count>=meta.files&&meta.count<=1500&&Number.isInteger(meta.extras)&&meta.extras>=0&&meta.extras<=10000);
        check(Array.isArray(meta.formats)&&meta.formats.length>0&&meta.formats.length<=2&&
          meta.formats.every(f=>f==='STL'||f==='3MF'));
        bundle={files:meta.files,count:meta.count,formats:meta.formats,extras:meta.extras};
      }
      return {key:row.key,name:row.name,size:row.size,created:row.created,hashes:row.hashes,poster:row.poster,
        title:title.trim(),cover,edition,bundle,publicPrice:publicPrice(row.publicPrice)};
    });
  }
  function path(row,i){
    const base='models/'+row.key+'/model.'+row.name.split('.').pop().toLowerCase();
    return row.hashes.length===1?base:base+'.part-'+String(i+1).padStart(6,'0');
  }
  const posterPath=key=>'models/'+key+'/preview.png';
  function statusError(res){
    const rate=res.status===429||res.headers?.get('x-ratelimit-remaining')==='0';
    const message=rate?'GitHub istek sınırına ulaşıldı. Daha sonra tekrar deneyin.':
      res.status===401?'GitHub anahtarı geçersiz veya süresi dolmuş.':
      res.status===403?'GitHub işlemi reddetti. Depo ve Contents izinlerini kontrol edin.':
      res.status===404?'GitHub deposu veya arşiv kaydı bulunamadı.':
      res.status===409||res.status===422?'GitHub değişikliği kabul etmedi. Dal kurallarını ve depoyu kontrol edin.':
      'GitHub yanıt vermedi (HTTP '+res.status+').';
    return Object.assign(Error(message),{status:res.status});
  }
  async function request(url,options={},as='json'){
    const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),120000);
    const abort=()=>ctl.abort();
    if(options.signal?.aborted)ctl.abort();
    options.signal?.addEventListener('abort',abort,{once:true});
    try{
      const r=await fetch(url,{...options,signal:ctl.signal,cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'});
      if(!r.ok)throw statusError(r);
      if(as==='bytes')return await r.arrayBuffer();
      return await r.json();
    }catch(e){
      if(e.status)throw e;
      if(options.signal?.aborted)throw Error('İşlem durduruldu.');
      throw Error('GitHub bağlantısı tamamlanamadı. İnterneti kontrol edip yeniden deneyin.');
    }finally{clearTimeout(timer);options.signal?.removeEventListener('abort',abort)}
  }
  function snapshot(models,revision){
    check(oid(revision)||revision===branch);
    return models.map(m=>({...m,revision}));
  }
  // Okuyucular için yalnızca liste ve resimler alınır. Model seçilince indirilir.
  async function browse(signal){
    let revision=branch;
    try{
      const ref=await request(api+'/git/ref/heads/'+branch,{signal});
      check(oid(ref?.object?.sha));revision=ref.object.sha;
    }catch(e){
      if(signal?.aborted)throw e;
      // Anonim API kotası tükendiğinde genel statik dizin hâlâ kullanılabilir.
    }
    try{
      const doc=await request(raw+revision+'/'+index+(revision===branch?'?v='+Math.floor(Date.now()/60000):''),{signal});
      return snapshot(parse(doc),revision);
    }catch(e){
      if(e.status===404&&revision===branch){
        const info=await request(api,{signal});
        check(info?.private===false&&info.full_name?.toLowerCase()===repo.toLowerCase(),'Herkese açık depo doğrulanamadı.');
        return [];
      }
      throw e;
    }
  }
  function publicUrl(row,relative){
    check(modelId(row.key)&&(oid(row.revision)||row.revision===branch));
    return raw+row.revision+'/'+relative;
  }
  const picture=row=>publicUrl(row,posterPath(row.key));
  async function download(row,signal,progress=()=>{}){
    check(globalThis.crypto?.subtle,'Model doğrulaması için uygulamayı HTTPS üzerinden açın.');
    const m=parse({version:1,models:[row]})[0],buffers=[];
    for(let i=0;i<m.hashes.length;i++){
      progress(i+1,m.hashes.length);
      const bytes=await request(publicUrl(row,path(m,i)),{signal},'bytes');
      check(bytes.byteLength===Math.min(chunkSize,m.size-i*chunkSize)&&await digest(bytes)===m.hashes[i],
        'Dosyanın bütünlüğü doğrulanamadı. Arşivi yenileyip tekrar deneyin.');
      buffers.push(new Blob([bytes]));
    }
    return new File(buffers,m.name,{type:'application/octet-stream',lastModified:m.created});
  }
  // Git nesneleri hazırlanır, tüm dosya tek dal güncellemesiyle görünür olur.
  async function authorize(secret,signal){
    check(globalThis.crypto?.subtle,'Yayınlamak için uygulamayı HTTPS üzerinden açın.');
    check(typeof secret==='string'&&/^github_pat_[a-zA-Z0-9_]+$/.test(secret),'Yalnızca bu depo için oluşturulmuş fine-grained GitHub anahtarını girin.');
    let lastWrite=0;
    const abort=()=>{if(signal.aborted)throw Error('Yayın oturumu kapatıldı.')};
    async function call(route,method='GET',body){
      abort();
      if(method!=='GET'){
        const pause=1000-(Date.now()-lastWrite);
        if(pause>0)await new Promise(resolve=>setTimeout(resolve,pause));
        abort();lastWrite=Date.now();
      }
      const headers={Accept:'application/vnd.github+json',Authorization:'Bearer '+secret};
      if(body)headers['Content-Type']='application/json';
      return request(api+route,{signal,headers,method,body:body?JSON.stringify(body):undefined});
    }
    let admin=false;
    async function checkRepo(){
      const info=await call('');
      admin=false;
      check(info?.full_name?.toLowerCase()===repo.toLowerCase()&&info.private===false,
        'Yayın için sdemiroglu/Sin3DTasarim deposu herkese açık olmalıdır.');
      if(info.archived||!(info.permissions?.push===true||info.permissions?.admin===true)){
        throw Object.assign(Error('Yayıncı yetkisi doğrulanamadı. GitHub depo yazma izninizi kontrol edin.'),{publisherDenied:true});
      }
      check(typeof info.default_branch==='string'&&info.default_branch!==branch,'Arşiv dalı sitenin varsayılan dalı olamaz.');
      admin=info.permissions?.admin===true;
    }
    await checkRepo();
    async function state(){
      let ref;
      try{ref=await call('/git/ref/heads/'+branch)}catch(e){
        if(e.status===404)return {head:null,tree:null,models:[]};
        throw e;
      }
      const head=ref.object?.sha;check(oid(head));
      const commit=await call('/git/commits/'+head),tree=commit.tree?.sha;check(oid(tree));
      const root=await call('/git/trees/'+tree);
      const entry=root.tree?.find(t=>t.path===index);
      check(!root.truncated&&entry?.type==='blob'&&oid(entry.sha),'Mevcut arşiv dalının dizini tanınmadı. Üzerine yazılmadı.');
      const doc=await call('/git/blobs/'+entry.sha);
      check(doc.encoding==='base64'&&typeof doc.content==='string');
      const json=new TextDecoder().decode(Uint8Array.from(atob(doc.content),c=>c.charCodeAt(0)));
      return {head,tree,models:parse(JSON.parse(json))};
    }
    async function blob(content){
      const obj=await call('/git/blobs','POST',{encoding:'base64',content});check(oid(obj.sha));return obj.sha;
    }
    async function upload(record,file,poster,progress=()=>{}){
      const row={key:record.key,name:record.name,size:file.size,created:record.created,poster:!!poster,hashes:[],
        title:record.title||'',cover:poster?(record.cover||''):'',edition:'',bundle:record.bundle||null,publicPrice:publicPrice(record.publicPrice)};
      check(modelId(row.key)&&row.size>0&&row.size===record.size&&/\.(stl|3mf|zip)$/i.test(row.name)&&!/[\x00-\x1F/\\]/.test(row.name)&&row.name.length<=512);
      const files=[],count=Math.ceil(file.size/chunkSize);
      for(let i=0;i<count;i++){
        abort();progress(i+1,count,'dosya');
        const data=await file.slice(i*chunkSize,(i+1)*chunkSize).arrayBuffer();
        row.hashes.push(await digest(data));
        files.push(await blob(encode(new Uint8Array(data))));
      }
      parse({version:1,models:[row]});
      const entries=files.map((sha,i)=>({path:path(row,i),type:'blob',mode:'100644',sha}));
      if(poster){
        check(/^data:image\/png;base64,[a-zA-Z0-9+/]+=*$/.test(poster),'Önizleme PNG biçiminde değil.');
        entries.push({path:posterPath(row.key),type:'blob',mode:'100644',sha:await blob(poster.split(',')[1])});
      }
      progress(count,count,'dizin');
      return changeArchive('Arşive model ekle',models=>{
        const present=models.find(m=>m.key===row.key);
        if(present){
          check(present.size===row.size&&present.name===row.name&&present.hashes.join()===row.hashes.join(),'Aynı kayıt numarası başka bir modele ait. Değişiklik yapılmadı.');
          return null;
        }
        return {next:[row,...models],entries};
      });
    }
    async function editModel(selected,title,poster,cover){
      const wanted=parse({version:1,models:[selected]})[0];
      const updated=parse({version:1,models:[{...wanted,title,edition:randomKey(),
        ...(poster?{poster:true,cover}:{})}]})[0];
      const entries=[];
      if(poster){
        check(/^data:image\/png;base64,[a-zA-Z0-9+/]+=*$/.test(poster)&&['photo','print'].includes(cover),
          'Önizleme kaydedilemedi.');
        entries.push({path:posterPath(wanted.key),type:'blob',mode:'100644',sha:await blob(poster.split(',')[1])});
      }
      return changeArchive('Ürün kartını güncelle',models=>{
        const current=models.find(m=>m.key===wanted.key);
        check(current&&JSON.stringify(current)===JSON.stringify(wanted),
          'Bu ürün başka bir oturumda değişmiş veya silinmiş. Arşivi yenileyin.');
        return {next:models.map(m=>m.key===wanted.key?updated:m),entries};
      });
    }
    async function publishPrices(changes){
      check(Array.isArray(changes)&&changes.length,'Yayınlanacak fiyat yok.');
      const pending=new Map();
      for(const change of changes){
        const model=parse({version:1,models:[change.model]})[0],price=publicPrice(change.price);
        check(price&&!pending.has(model.key),'Satış fiyatı geçersiz.');
        pending.set(model.key,{model,price});
      }
      return changeArchive('Satış fiyatlarını yayınla',models=>{
        const current=new Map(models.map(m=>[m.key,m]));
        for(const [key,entry] of pending){
          check(JSON.stringify(current.get(key))===JSON.stringify(entry.model),
            'Bir model veya fiyat başka bir oturumda değişti. Arşivi yenileyip tekrar deneyin.');
        }
        return {next:models.map(m=>pending.has(m.key)?{...m,publicPrice:pending.get(m.key).price}:m),entries:[]};
      });
    }
    async function removeModel(selected){
      const wanted=parse({version:1,models:[selected]})[0];
      return changeArchive('Modeli arşivden sil',async models=>{
        // Her denemede yetkiyi GitHub'dan doğrula. Aynı adlı diğer ürünlere dokunma.
        await checkRepo();
        check(admin,'GitHub’dan silmek için depo yöneticisi yetkisi gerekir.');
        const row=models.find(m=>m.key===wanted.key);
        check(row&&JSON.stringify(row)===JSON.stringify(wanted),
          'Seçilen model GitHub’da değişmiş veya kaldırılmış. Arşivi yenileyin.');
        const paths=row.hashes.map((_,i)=>path(row,i));
        if(row.poster)paths.push(posterPath(row.key));
        return {next:models.filter(m=>m.key!==row.key),
          entries:paths.map(path=>({path,mode:'100644',type:'blob',sha:null}))};
      });
    }
    // Dosya parçaları, önizleme ve dizin tek commit ile birlikte değişir.
    async function changeArchive(message,plan){
      for(let attempt=0;attempt<3;attempt++){
        const {head,tree,models}=await state();
        const change=await plan(models);
        if(!change)return snapshot(models,head);
        const {next,entries}=change;
        const changed=await call('/git/trees','POST',{...(tree?{base_tree:tree}:{}),tree:[...entries,
          {path:index,mode:'100644',type:'blob',content:JSON.stringify({version:1,models:next})}]});
        check(oid(changed.sha));
        const commit=await call('/git/commits','POST',{message:'Tai_Soft 3D · '+message,tree:changed.sha,parents:head?[head]:[]});
        check(oid(commit.sha));
        try{
          const ref=head?await call('/git/refs/heads/'+branch,'PATCH',{sha:commit.sha,force:false}):
            await call('/git/refs','POST',{ref:'refs/heads/'+branch,sha:commit.sha});
          check(ref.object?.sha===commit.sha,'GitHub yayın sonucu doğrulanamadı. Listeyi yenileyin.');
          return snapshot(next,commit.sha);
        }catch(e){
          if(![409,422].includes(e.status)||attempt===2)throw e;
          if((await state()).head===head)throw e;
        }
      }
    }
    return {upload,editModel,removeModel,publishPrices,get admin(){return admin},
      latest:async()=>{const s=await state();return snapshot(s.models,s.head||branch)}};
  }
  // localStorage yalnızca sekmelerin çıkışı hemen algılaması için rastgele bir
  // kayıt kimliği tutar. Erişim anahtarı, URL ve yedeklere hiç eklenmez.
  const saved=(()=>{
    const scope=()=>'taisoft.3d.publisher.1:'+repo+':'+
      (location.protocol==='file:'?location.pathname:location.pathname.replace(/\/index\.html$/,'/'));
    const current=()=>localStorage.getItem(scope());
    const context=()=>new TextEncoder().encode(scope());
    function record(mode,run){
      return new Promise((resolve,reject)=>{
        const req=indexedDB.open('taisoft.3d.publisher.1',1);
        req.onupgradeneeded=()=>req.result.createObjectStore('sessions');
        req.onerror=()=>reject(req.error);
        req.onsuccess=()=>{
          const db=req.result;
          try{
            const tx=db.transaction(['sessions'],mode);
            tx.onabort=()=>reject(tx.error);
            const op=run(tx.objectStore('sessions'),scope());
            tx.oncomplete=()=>resolve(op.result);
          }catch(e){reject(e)}
          finally{db.close()}
        };
      });
    }
    function remove(id){
      return record('readwrite',(store,key)=>{
        const op=store.get(key);
        op.onsuccess=()=>{if(op.result?.id===id)store.delete(key)};
        return op;
      });
    }
    async function forget(id){
      // Sekme silme işlemi bitmeden yenilenirse eski kaydı geri yükleme.
      try{if(current()===id)localStorage.removeItem(scope())}
      finally{await remove(id)}
    }
    async function remember(secret,signal){
      const id=randomKey(),iv=crypto.getRandomValues(new Uint8Array(12));
      const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
      const bytes=new TextEncoder().encode(secret);
      const data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:context()},key,bytes);
      bytes.fill(0);
      if(signal.aborted)return null;
      await record('readwrite',(store,path)=>store.put({id,key,iv,data},path));
      if(signal.aborted){await remove(id);return null}
      try{localStorage.setItem(scope(),id)}
      catch(e){await remove(id);throw e}
      return id;
    }
    async function restore(signal){
      const id=current();
      if(!id)return null;
      const row=await record('readonly',(store,path)=>store.get(path));
      if(!row||row.id!==id||signal.aborted)return null;
      const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:row.iv,additionalData:context()},row.key,row.data);
      const secret=new TextDecoder().decode(plain);
      new Uint8Array(plain).fill(0);
      if(signal.aborted||current()!==id)return null;
      // Çevrimdışı açılışta kimliği kaybetme. İlk GitHub isteğinde yetkiyi
      // tekrar denetle ve geçici hatalarda bir sonraki istekle yeniden dene.
      let pending=null,actor=null;
      function verified(){
        if(!pending)pending=authorize(secret,signal).then(value=>actor=value).catch(e=>{pending=null;throw e});
        return pending;
      }
      return {id,actor:{
        get admin(){return actor?.admin===true},
        latest:async()=>(await verified()).latest(),
        publishPrices:async changes=>(await verified()).publishPrices(changes),
        editModel:async(...args)=>(await verified()).editModel(...args),
        removeModel:async row=>(await verified()).removeModel(row),
        upload:async(...args)=>(await verified()).upload(...args)
      }};
    }
    return {remember,restore,forget,current,scope};
  })();
  return {repo,branch,randomKey,browse,picture,download,authorize,saved};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=TaiGitHub;
