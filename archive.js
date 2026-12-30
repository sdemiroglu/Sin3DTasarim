'use strict';
// Yerel dosyalar çevrimdışı kullanılabilir. Genel dizin ham dosyaları yüklemez.
const ModelArchive=(()=>{
  const github=typeof TaiGitHub==='undefined'?null:TaiGitHub;
  let publisher=null,session=null,catalog=[],lastRead=0,listRequest=null,sending=false,progress='';
  let restoring=null,savedId=null,sessionNote='';
  let deletingKey=null;
  const jobs=new Map();
  const tables=['models','files','posters'];
  let pendingDB=null,rows=[],generation=0,limit=12,showList=false;
  const processing=new Set();
  let importing=false,importController=null;
  const signedOut='Model yüklemek için yayıncı girişi yapın.';
  const dbName=()=> 'taisoft.3d.archive.1:'+(location.protocol==='file:'?'local':new URL('.',location.href).pathname);
  const validFile=f=>/\.(stl|3mf|zip)$/i.test(f.name.trim())&&f.size>0;
  function database(){
    if(!pendingDB)pendingDB=new Promise((resolve,reject)=>{
      const request=indexedDB.open(dbName(),1);
      request.onupgradeneeded=()=>{
        const db=request.result;
        db.createObjectStore('models',{keyPath:'id',autoIncrement:true});
        db.createObjectStore('files');
        db.createObjectStore('posters');
      };
      request.onerror=()=>reject(request.error);
      request.onblocked=()=>reject(Error('Diğer Tai_Soft sekmelerini kapatıp yeniden deneyin.'));
      request.onsuccess=()=>{
        const db=request.result;
        db.onversionchange=()=>{db.close();pendingDB=null};
        db.onclose=()=>{pendingDB=null};
        resolve(db);
      };
    }).catch(e=>{pendingDB=null;throw e});
    return pendingDB;
  }
  async function transaction(names,mode,run){
    const db=await database();
    return new Promise((resolve,reject)=>{
      const tx=db.transaction(names,mode);
      let value,failure;
      tx.oncomplete=()=>resolve(value);
      tx.onabort=()=>reject(failure||tx.error||Error('Arşiv işlemi tamamlanamadı.'));
      tx.onerror=e=>{failure=e.target.error};
      const fail=e=>{failure=e;tx.abort()};
      try{run(key=>tx.objectStore(key),v=>{value=v},fail)}catch(e){fail(e)}
    });
  }
  function read(table,id){
    return transaction([table],'readonly',(store,done)=>{
      const req=id===undefined?store(table).getAll():store(table).get(id);
      req.onsuccess=()=>done(req.result);
    });
  }
  function insert(file,cloudKey=null,title=''){
    const name=file.name.trim(),format=name.split('.').pop().toUpperCase();
    const row={name,title,format,size:file.size,created:Date.now(),item:null,parts:null,error:'',cloudKey};
    return transaction(['models','files'],'readwrite',(store,done,fail)=>{
      const req=store('models').add(row);
      req.onsuccess=()=>{
        try{
          row.id=req.result;
          store('files').add(file.slice(0,file.size,'application/octet-stream'),row.id);
          done(row);
        }catch(e){fail(e)}
      };
    });
  }
  // Önizleme hesaplanırken silinmiş bir kaydı yeniden oluşturma.
  function update(id,patch,poster,onlyLegacy=false){
    return transaction(poster?['models','posters']:['models'],'readwrite',(store,done,fail)=>{
      const req=store('models').get(id);
      req.onsuccess=()=>{
        try{
          if(!req.result)throw Error('Bu kayıt artık arşivde yok.');
          if(onlyLegacy&&req.result.cover){done(req.result);return}
          const row={...req.result,...patch};
          store('models').put(row);
          if(poster)store('posters').put(poster,id);
          done(row);
        }catch(e){fail(e)}
      };
    });
  }
  function remove(id){
    return transaction(tables,'readwrite',store=>{for(const name of tables)store(name).delete(id)});
  }
  // Yalnızca aynı GitHub kaydına bağlı kopyaları ve fiyat satırlarını temizle.
  function removeLinked(key){
    return transaction(tables,'readwrite',(store,done,fail)=>{
      const req=store('models').getAll();
      req.onsuccess=()=>{
        try{
          const linked=req.result.filter(r=>r.cloudKey===key);
          for(const row of linked)for(const name of tables)store(name).delete(row.id);
          done(linked.length);
        }catch(e){fail(e)}
      };
    });
  }
  function storageError(e){
    if(e?.name==='QuotaExceededError')return 'Arşivde yeterli boş alan yok. Dosyanızı saklayın ve cihazda yer açın.';
    return 'Arşive erişilemedi. Tarayıcının site verisi iznini ve boş alanı kontrol edin.';
  }
  function alertText(text=''){
    set('archiveAlert',text);$('archiveAlert').hidden=!text;
  }
  function summary(data){
    return data.parts.map(part=>({name:part.name,type:part.type,source:part.source,solids:part.solids.map(s=>({
      lo:s.lo,hi:s.hi,faces:s.tri.length/9,volume:s.volume,area:s.area,open:s.open,flipped:s.flipped
    }))}));
  }
  function currentCosts(costs){
    const {pack,tax,...active}=costs||{};
    return active;
  }
  function config(row){
    const cfg={...freshValues(),...currentCosts(row.item?.costs),qty:row.item?.qty||1,sale:''},o=row.item?.options;
    if(o){
      cfg.material=o.material;cfg.density=o.density;cfg.speed=o.speed;
      cfg.price=o.rateMode==='auto'?currentRate(o.material):o.price;
    }
    return cfg;
  }
  function quote(row){
    if(!row.parts)return {error:row.error||'Önizleme henüz hazır değil.'};
    const cfg=config(row),o=row.item?.options,choice=o?.choice??-1;
    const parts=choice<0?row.parts:[row.parts[choice]];
    if(!parts[0])return {error:'Parça bulunamadı. Modeli tekrar açın.'};
    const solids=parts.flatMap(part=>part.solids),bounds=TSGeometry.bounds(solids);
    const params={unit:1,scale:100,wall:1.2,fill:15,support:0,choice,rateMode:rateMode(cfg.material),...o,
      material:cfg.material,price:cfg.price,density:cfg.density,speed:cfg.speed};
    const result=TSGeometry.estimate(solids,bounds,params);
    const calc=result.error?null:calculate({...cfg,grams:result.weight,hours:Math.floor(result.time/60),minutes:result.time%60});
    const error=result.error||(calc?.error==='price'?'Filament fiyatı girin.':calc?.error?'Baskı ayarlarını kontrol edin.':'');
    return {cfg,params,result,calc,error,choice,many:row.parts.length>1};
  }
  // Ziyaretçi fiyatı yalnız yayıncının hesapladığı sonuçtan oluşturulur.
  function salePrice(row){
    const q=quote(row);
    if(q.error||!Number.isSafeInteger(q.calc?.gross))return null;
    const kind=q.choice>=0?'part':q.many?'set':'unit';
    return {gross:q.calc.gross,qty:q.cfg.qty,kind,part:q.choice+1,updated:Date.now()};
  }
  function samePrice(a,b){
    return !!a&&!!b&&a.gross===b.gross&&a.qty===b.qty&&a.kind===b.kind&&a.part===b.part;
  }
  function priceScope(p){
    return (p.kind==='part'?'Parça '+p.part+' · ':'')+p.qty+(p.kind==='set'?' set':' adet');
  }
  async function ingest(file,signal,existing=null){
    if(restoring)await restoring;
    if(!publisher)throw Error(signedOut);
    const actor=publisher,remote=existing?.remoteOnly,auto=!existing&&typeof actor.upload==='function';
    let row=remote?null:existing,warning='',data;
    if(!row){
      if(!validFile(file))throw Error('Boş olmayan bir STL, 3MF veya ZIP dosyası seçin.');
      // Eksik veya bozuk bir seti fiyatlandırmamak için önce tüm parçaları doğrula.
      if(/\.zip$/i.test(file.name.trim())){
        data=await modelWorker(file,'ZIP',signal);
        if(signal.aborted)throw Error(cancelMeshMessage);
      }
      if(actor!==publisher||signal.aborted)throw Error(cancelMeshMessage);
      try{row=await insert(file,remote?existing.cloudKey:null,existing?.title||'')}catch(e){warning=storageError(e)}
    }
    if(row)processing.add(row.id);
    try{
      if(row&&!$('arsiv').hidden)refresh();
      if(signal.aborted)throw Error(cancelMeshMessage);
      const name=row?.name||file.name.trim(),format=name.split('.').pop().toUpperCase();
      if(!data)data=await modelWorker(file,format,signal);
      if(signal.aborted)throw Error(cancelMeshMessage);
      data.filename=cleanText(name,220);
      if(row&&(!row.parts||!row.hasPoster||!row.cover)){
        const solids=data.parts.flatMap(p=>p.solids),parts=summary(data);
        let poster;
        try{if(row.cover!=='photo')poster=MeshView.poster(solids,TSGeometry.bounds(solids))}
        catch{warning='Önizleme oluşturulamadı. Asıl dosya arşivde.'}
        try{row=await update(row.id,{parts,bundle:data.bundle||null,error:'',...(poster?{hasPoster:true,cover:'print'}:{})},poster)}
        catch(e){warning='Önizleme kaydedilemedi. '+storageError(e)}
      }
      if(row&&existing?.cloud)row={...row,cloud:existing.cloud,title:existing.cloud.title||''};
      data.title=row?.title||existing?.title||'';
      let notice='';
      if(auto&&actor===publisher&&row?.parts&&!signal.aborted&&data.bundle?.extras){
        notice='ZIP’te model dışında '+data.bundle.extras+' dosya var. Set cihazda saklandı. Tüm ZIP’i paylaşmak için GitHub’da yayınla düğmesini kullanın.';
      }else if(auto&&actor===publisher&&row?.parts&&!signal.aborted){
        enqueue([row]);
        notice='Bu cihaza kaydedildi. GitHub yayın durumunu arşivden takip edin.';
      }
      return {data,row,warning,notice};
    }catch(e){
      if(row&&!row.parts){
        try{await update(row.id,{error:signal.aborted?'İşlem durduruldu.':e.message})}catch{}
      }
      if(warning)throw Error(e.message+' '+warning);
      throw e;
    }finally{
      if(row)processing.delete(row.id);
      if(!$('arsiv').hidden)refresh();
    }
  }
  function bytes(size){
    const k=Math.min(4,Math.floor(Math.log2(Math.max(1,size))/10));
    return meshNumber.format(size/1024**k)+' '+['B','KB','MB','GB','TB'][k];
  }
  function priceLine(q){
    if(q.error)return '<span class="archive-problem">'+esc(q.error)+'</span>';
    const {cfg,result,calc,choice,many}=q;
    return '<div class="archive-price"><div><small>'+esc(cfg.material)+' · '+cfg.qty+(many&&choice===-1?' set':' adet')+
      '</small><span>'+tr(result.weight)+' g · '+duration(result.time)+(cfg.qty>1?' / birim':'')+'</span></div><strong>'+money(calc.gross)+'</strong></div>';
  }
  function action(act,ic,label,style='border',disabled=false){
    return '<button type="button" data-archive="'+act+'" class="'+(style==='icon'?'iconbtn':'btn small '+style)+'" title="'+esc(label)+'" aria-label="'+esc(label)+'"'+
      (disabled?' disabled':'')+'>'+icon(ic)+(style==='icon'?'':esc(label))+'</button>';
  }
  const productName=row=>row.title||'Adsız model';
  const canEdit=row=>!!publisher&&(!!row.cloud||!row.remoteOnly);
  const coverType=row=>row.cloud?.cover||row.cover||'';
  const publicPreview=row=>row.cloud?.poster&&(row.remoteOnly||!row.hasPoster||
    (row.cloud.cover&&(row.cover!==row.cloud.cover||row.cloud.edition!==(row.edition||''))));
  function productHeading(row){
    if(!canEdit(row))return '<h2>'+esc(productName(row))+'</h2>';
    const label=row.title||'Ürün adı ver';
    return '<h2><button type="button" data-archive="edit" class="product-title'+(row.title?'':' untitled')+
      '" aria-label="'+esc(label+' · Ürün adını ve görselini düzenle')+'" title="Ürün adını ve görselini düzenle"'+
      (processing.has(row.id)||jobs.has(row.id)||(row.cloud&&sending)?' disabled':'')+'><span>'+esc(label)+'</span>'+icon('pencil-line')+'</button></h2>';
  }
  function preview(row,small=false,locationLabel=''){
    const busy=processing.has(row.id),photo=coverType(row)==='photo';
    return '<button class="archive-preview'+(photo?' print-photo':'')+'" data-archive="open" aria-label="'+esc('3D görüntüleyicide aç · '+productName(row))+'"'+(busy?' disabled':'')+'>'+
      (publicPreview(row)?'<img src="'+esc(github.picture(row.cloud))+'" alt="" loading="lazy" referrerpolicy="no-referrer">':
        row.hasPoster?'<img data-poster="'+row.id+'" alt="" loading="lazy">':busy?'<span class="mesh-spin"></span>':icon('file-box'))+
      (small?'':(locationLabel?'<span class="mesh-badge">'+icon(row.cloud?'database':'hard-drive-download')+esc(locationLabel)+'</span>':'')+
        (row.bundle?'<span class="set-badge">'+icon('layers-3')+row.bundle.count+' parça</span>':'')+
        (coverType(row)?'<span class="cover-caption">'+(photo?'Baskı fotoğrafı':'Baskı simülasyonu')+'</span>':'')+
        '<span class="preview-hover">'+icon('rotate-3d')+'</span>')+'</button>';
  }
  function detail(row,q){
    const title=q.choice>=0?row.parts[q.choice].name||'Parça '+(q.choice+1):q.many?row.parts.length+' parça':'';
    return [title,q.result?.dims?mmText(q.result.dims):''].filter(Boolean).map(esc).join(' · ');
  }
  function formatsBar(row,ready=true,busy=false){
    const types=row.bundle?['ZIP',...row.bundle.formats]:[row.format];
    return '<div class="archive-formats">'+types.map(f=>'<span class="badge-'+esc(f)+'">'+esc(f)+'</span>').join('')+
      action('open','arrow-right',ready?'İncele':'Tekrar dene','inspect',busy)+'</div>';
  }
  // Yalnızca yayınlanmış modellerin kimlikleri bu siteye ait ziyaretçi listesinde saklanır.
  // İsim, kapsam ve tutar her zaman son alınan ortak katalogdan okunur.
  let guestKeys=new Set(),guestOnly=false,temporaryList=false;
  const guestStorageKey=()=>dbName()+':guest-picks';
  function readGuestList(){
    if(temporaryList)return;
    try{
      const data=JSON.parse(localStorage.getItem(guestStorageKey())||'[]');
      guestKeys=new Set(Array.isArray(data)?data.filter(k=>typeof k==='string'&&/^[a-f0-9]{32}$/.test(k)):[]);
    }catch{ /* Depolama kapalıysa mevcut sekmedeki seçimi koru. */ }
  }
  function publicRow(key){
    return publisher?null:rows.find(r=>r.remoteOnly&&r.cloud?.key===key);
  }
  function changeGuestList(key,add){
    if(!publicRow(key))return;
    readGuestList();
    if(add)guestKeys.add(key);else guestKeys.delete(key);
    try{
      if(guestKeys.size)localStorage.setItem(guestStorageKey(),JSON.stringify([...guestKeys]));
      else localStorage.removeItem(guestStorageKey());
      temporaryList=false;
    }catch{temporaryList=true}
    render();
    notify((add?'Fiyat listenize eklendi.':'Fiyat listenizden çıkarıldı.')+
      (temporaryList?' Tarayıcı kayda izin vermedi. Değişiklik yalnızca bu sekmede geçerli.':''));
  }
  function guestButton(row,personal=false){
    if(personal)return action('guest-remove','x','Listemden çıkar','border');
    return guestKeys.has(row.cloudKey)?action('guest-view','check','Listemde · Gör','border'):
      action('guest-add','plus','Fiyat listeme ekle','primary');
  }
  function openGuestList(){
    if(publisher)return;
    switchView(true,true);
    $('showPrices').scrollIntoView?.({block:'nearest'});
    $('showPrices').focus?.({preventScroll:true});
  }
  function paintGuestPicker(){
    const button=$('guestPick'),key=button?.dataset?.key;
    if(!key)return;
    const row=publicRow(key),p=row?.cloud?.publicPrice,picked=guestKeys.has(key);
    button.disabled=!row;
    button.innerHTML=icon(picked?'check':'plus')+(picked?'Listemde · Gör':'Fiyat listeme ekle');
    set('guestOffer',!row?'Model artık yayında değil.':p?'Yayınlanan fiyat · '+priceScope(p)+' · '+money(p.gross):'Fiyat henüz yayınlanmadı');
  }
  function bindGuestPicker(entry){
    const key=entry.cloudKey;
    $('guestPick').dataset.key=key;
    paintGuestPicker();
    on('guestPick',()=>{
      if(!publicRow(key))return;
      if(guestKeys.has(key)){closeDialog();openGuestList();return}
      changeGuestList(key,true);
    });
  }
  function renderGuestList(list,listed,filtered,selected){
    const visible=guestOnly?selected:filtered;
    $('guestAll').setAttribute('aria-pressed',String(!guestOnly));
    $('guestMine').setAttribute('aria-pressed',String(guestOnly));
    set('guestMineCount',selected.length);set('guestAllCount',listed.length);
    $('guestSummary').hidden=!guestOnly||!selected.length;
    const priced=visible.filter(r=>r.cloud.publicPrice),pending=visible.length-priced.length;
    if(guestOnly){
      const total=priced.reduce((sum,r)=>sum+r.cloud.publicPrice.gross,0);
      set('guestTotalLabel',pending?'Ara toplam':'Toplam');
      set('guestTotal',priced.length&&Number.isSafeInteger(total)?money(total):'—');
      set('guestTotalInfo',pending?pending+' modelin fiyatı henüz yayınlanmadı. Bu modeller toplama dahil edilmedi.':
        selected.length+' model · Yayınlanan miktarlar ve fiyatlar üzerinden hesaplandı.');
      set('guestPriceInfo',temporaryList?'Listeniz yalnızca bu sekmede geçerli.':'Listeniz bu tarayıcıda saklanır.');
    }else{
      set('guestPriceInfo',visible.length?priced.length+' / '+visible.length+' modelin fiyatı yayınlandı.':'');
    }
    const empty=guestOnly?'Listeniz boş':listed.length?'Eşleşen model yok':lastRead?'Henüz yayınlanan model yok':
      listRequest?'Modeller yükleniyor…':'Liste alınamadı. Yenile ile tekrar deneyin.';
    list.innerHTML=visible.map(publicPriceRow).join('')||
      '<div class="card empty"><h2>'+empty+'</h2>'+(guestOnly?
        '<p>Model kartındaki veya 3D görünümdeki Fiyat listeme ekle düğmesini kullanın.</p>'+action('models','layers-3','Modellere dön'):'')+'</div>';
  }
  function card(row){
    if(!publisher){
      return '<article class="card archive-card gallery-card" data-model="'+row.id+'">'+preview(row)+
        '<div class="archive-body"><h2>'+esc(productName(row))+'</h2>'+formatsBar(row)+
        '<div class="guest-card-action">'+guestButton(row)+'</div></div></article>';
    }
    const busy=processing.has(row.id),q=quote(row),queued=jobs.has(row.id);
    const adminDelete=publisher?.admin&&row.cloud,removing=deletingKey&&row.cloudKey===deletingKey;
    const label=removing?'Siliniyor…':row.cloud?(row.remoteOnly?'GitHub':'GitHub ve cihaz'):queued?'Gönderiliyor…':row.cloudKey?'Yayın kontrolü gerekli':'Bu cihaz';
    return '<article class="card archive-card" data-model="'+row.id+'"'+(removing?' inert aria-busy="true"':'')+'>'+preview(row,false,label)+
      '<div class="archive-body">'+productHeading(row)+
      '<p>'+(row.bundle?row.bundle.files+' dosya · ':'')+bytes(row.size)+' · '+dateText(row.created)+'</p><p>'+detail(row,q)+'</p>'+
      formatsBar(row,row.parts||row.remoteOnly,busy)+
      '<div class="archive-stats">'+(busy?'Model inceleniyor…':row.remoteOnly?'<p>Ölçüler ve fiyat, model açıldığında hesaplanır.</p>':priceLine(q))+'</div>'+
      '<div class="archive-actions">'+
      action(row.item?'list':'add',row.item?'check':'plus',row.item?'Listede · Gör':'Listeye ekle',row.item?'border':'primary',busy||(!row.remoteOnly&&!row.item&&!!q.error))+
      action('download','download',(row.bundle?'ZIP’i indir · ':'Dosyayı indir · ')+row.name,'icon')+(row.remoteOnly||adminDelete?'':action('delete','trash-2','Cihazdan sil','icon',busy||queued))+'</div>'+
      (publisher&&!row.cloud&&row.parts&&!queued?action('publish','upload','GitHub’da yayınla','border',busy):'')+
      (adminDelete?action('delete-cloud','trash-2',row.remoteOnly?'GitHub’dan sil':'Cihazdan ve GitHub’dan sil','danger',busy||queued||sending):'')+
      '</div></article>';
  }
  function publicPriceRow(row){
    const p=row.cloud.publicPrice;
    const info=[row.format,row.bundle?row.bundle.count+' parça':'',p?priceScope(p):''].filter(Boolean).join(' · ');
    return '<article class="card archive-row public-price-row" data-model="'+row.id+'">'+preview(row,true)+
      '<div class="archive-name"><h2>'+esc(productName(row))+'</h2><p>'+esc(info)+'</p></div>'+
      '<div class="archive-money">'+(p?'<strong>'+money(p.gross)+'</strong><p>'+
        (p.qty>1?money(Math.round(p.gross/p.qty))+' / '+(p.kind==='set'?'set':'adet')+' · ':'')+dateText(p.updated)+'</p>':
        '<span class="price-missing">Fiyat henüz yayınlanmadı</span>')+'</div>'+
      '<div class="guest-row-actions">'+action('open','rotate-3d','3D incele','border')+
        guestButton(row,guestOnly)+'</div></article>';
  }
  const searchKey=v=>String(v??'').toLocaleLowerCase('tr').replace(/ı/g,'i').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  function filterRows(input){
    const f=$('archiveType').value,term=searchKey($('archiveSearch').value.trim());
    return input.filter(r=>(!f||r.format===f||r.bundle?.formats.includes(f))&&
      (!term||[r.title,r.name].some(v=>searchKey(v).includes(term))||r.parts?.some(p=>searchKey(p.name).includes(term))));
  }
  function priceRow(row,q){
    return '<article class="card archive-row" data-model="'+row.id+'">'+preview(row,true)+
      '<div class="archive-name">'+productHeading(row)+'<p>'+detail(row,q)+'</p><p>'+
      (q.error?'<span class="error">'+esc(q.error)+'</span>':esc(q.cfg.material)+' · '+tr(q.result.weight)+' g · '+duration(q.result.time)+' / '+(q.many&&q.choice<0?'set':'adet'))+'</p></div>'+
      '<label class="field">'+(q.many&&q.choice<0?'Set':'Adet')+'<input type="number" data-qty-input min="1" max="9999" step="1" inputmode="numeric" value="'+row.item.qty+'"></label>'+
      '<div class="archive-money"><strong>'+(q.error?'—':money(q.calc.gross))+'</strong><p>'+(q.error?'':money(q.calc.unit)+' / birim')+'</p></div>'+
      '<div class="archive-actions">'+action('open','sliders-horizontal','Ayarla','border')+action('transfer','calculator','Hesaba aktar','primary',!!q.error)+
      action('unlist','x','Listeden çıkar','icon')+'</div></article>';
  }
  function render(){
    if($('arsiv').hidden)return;
    const listed=publisher?rows.filter(r=>r.item):rows.filter(r=>r.remoteOnly&&r.cloud);
    const selected=publisher?[]:listed.filter(r=>guestKeys.has(r.cloudKey));
    const personal=!publisher&&showList&&guestOnly;
    const filtered=personal?selected:filterRows(publisher?rows:listed);
    $('guestSummary').hidden=!personal||!selected.length;
    if(!publisher)paintGuestPicker();
    $('privateTotal').hidden=!publisher;
    $('publishPriceBar').hidden=!publisher||!catalog.length;
    $('guestPriceBar').hidden=!!publisher;
    $('showPrices').setAttribute('aria-pressed',String(showList));
    $('showModels').setAttribute('aria-pressed',String(!showList));
    $('archivePrices').hidden=!showList;$('archiveModels').hidden=showList;$('archiveFilters').hidden=personal||!!publisher&&showList;
    set('listCount',publisher?listed.length:selected.length);set('archiveCount',rows.length);
    const grid=$('archiveGrid'),list=$('priceRows');
    if(!publisher&&lastRead)set('galleryCount',filtered.length+' sonuç');
    if(showList&&!publisher){
      grid.replaceChildren();
      renderGuestList(list,listed,filtered,selected);
    }else if(showList){
      grid.replaceChildren();
      const published=catalog.filter(m=>m.publicPrice).length;
      set('publishPriceInfo',published+' / '+catalog.length+' modelin fiyatı yayında. Eksik fiyatları ve listenizdeki değişiklikleri kontrol edip paylaşın.');
      let total=0,problems=0;
      list.innerHTML=listed.map(row=>{
        const q=quote(row);
        if(q.error)problems++;else total+=q.calc.gross;
        return priceRow(row,q);
      }).join('')||'<div class="card empty">'+icon('calculator')+'<h2>Fiyat listeniz boş</h2><p>Arşivdeki modellerden fiyatını hesaplamak istediklerinizi ekleyin.</p>'+action('models','layers-3','Modellere dön')+'</div>';
      set('listInfo',problems?problems+' modelin ayarlarını kontrol edin.':listed.length+' model · Her satır ayrı iş olarak hesaplanır.');
      set('listTotal',listed.length&&!problems?money(total):'—');
    }else{
      list.replaceChildren();
      set('archiveUsage',filtered.length+' model · '+bytes(filtered.reduce((n,r)=>n+r.size,0)));
      set('archiveBasis','Tahmini satış fiyatı · STL birimi varsayılan olarak mm');
      const visible=filtered.slice(0,limit);
      grid.innerHTML=visible.map(card).join('')||(rows.length?
        '<div class="card empty"><h2>Eşleşen model yok</h2><p>Arama metnini veya tür filtresini değiştirin.</p></div>':
        !publisher&&lastRead?'<div class="card empty"><h2>Henüz yayınlanan model yok</h2></div>':'');
      if(publisher)migratePreview(visible);
      $('moreModels').hidden=filtered.length<=limit;
    }
    const imgs=all('img[data-poster]',showList?list:grid);
    if(imgs.length)transaction(['posters'],'readonly',store=>{
      for(const img of imgs){
        const req=store('posters').get(Number(img.dataset.poster));
        req.onsuccess=()=>{if(req.result&&img.isConnected)img.src=req.result};
      }
    }).catch(e=>alertText(storageError(e)));
  }
  // Eski kayıtları birer birer dönüştür. Yalnız cihazda bulunan modelleri oku.
  const attempted=new Set();
  let migrating=false;
  function migratePreview(visible){
    if(migrating||importing||sending)return;
    const row=visible.find(r=>r.parts&&!r.remoteOnly&&!r.cover&&!r.cloud?.cover&&
      !processing.has(r.id)&&!attempted.has(r.id));
    if(!row)return;
    migrating=true;
    setTimeout(async()=>{
      try{
        if(!publisher||$('arsiv').hidden||importing||sending||processing.has(row.id))return;
        attempted.add(row.id);
        const image=await printPreview(row,new AbortController().signal);
        await update(row.id,{cover:'print',hasPoster:true},image,true);
      }catch{
        // Hata halinde eski görseli koru. Kullanıcı karttan yeniden deneyebilir.
      }finally{migrating=false;await refresh()}
    },180);
  }
  async function refresh(){
    if(!publisher&&restoring)await restoring;
    const seq=++generation;
    // Ziyaretçi görünümüne cihazda bekleyen özel kayıtları ve fiyatları taşıma.
    if(!publisher){merge([]);return}
    try{
      const records=await read('models');
      if(seq!==generation)return;
      merge(records);
    }catch(e){
      if(seq!==generation)return;
      merge([]);alertText(storageError(e));
    }
  }
  function merge(records){
    const remote=new Map(catalog.map(file=>[file.key,file]));
    rows=(publisher?records:[]).map(r=>{
      const cloud=remote.get(r.cloudKey);
      if(cloud)remote.delete(r.cloudKey);
      return {...r,cloud,title:cloud?cloud.title||'':r.title||''};
    });
    for(const m of remote.values())rows.push({id:'gh-'+m.key,name:m.name,title:m.title||'',bundle:m.bundle||null,size:m.size,created:m.created,
      format:m.name.split('.').pop().toUpperCase(),cloudKey:m.key,cloud:m,remoteOnly:true});
    rows.reverse().sort((a,b)=>b.created-a.created);
    render();syncStatus();
  }
  function switchView(list,mine){
    showList=list;
    guestOnly=!publisher&&list&&(mine??rows.some(r=>r.remoteOnly&&r.cloud&&guestKeys.has(r.cloudKey)));
    render();
  }
  async function saveItem(row,options,qty=1,costs=row.item?.costs||{}){
    if(!publisher)throw Error('Fiyat listesi için yayıncı girişi yapın.');
    const result=await update(row.id,{item:{qty,options,costs:currentCosts(costs)}});
    await refresh();return result;
  }
  function importMany(files){
    if(!publisher){notify(signedOut);return}
    location.hash='arsiv';route();
    return batch(files);
  }
  async function batch(files){
    if(!publisher)return;
    const actor=publisher;
    if(importing){notify('Mevcut yüklemenin bitmesini bekleyin.');return}
    const selected=Array.from(files);
    if(!selected.length)return;
    const valid=selected.filter(validFile);
    if(!valid.length){alertText('Boş olmayan STL, 3MF veya ZIP dosyaları seçin.');return}
    importing=true;
    const controller=importController=new AbortController();
    $('archiveAdd').disabled=$('archiveDrop').disabled=true;
    $('archiveSearch').value=$('archiveType').value='';limit=12;
    switchView(false);alertText();
    const progress=$('archiveProgress');
    progress.hidden=false;
    progress.innerHTML='<div class="mesh-spin"></div><span id="archiveStep"></span><button id="cancelImport">Durdur</button>';
    on('cancelImport',()=>controller.abort());
    let ok=0,missed=selected.length-valid.length,failed=0,last='',notice='';
    try{
      for(const file of valid){
        if(controller.signal.aborted||publisher!==actor)break;
        set('archiveStep',(ok+failed+1)+' / '+valid.length+' · '+file.name);
        try{
          const {warning,notice:info,data}=await ingest(file,controller.signal);
          if(data.bundle?.extras&&info)notice=info;
          if(warning){last=warning;failed++}else ok++;
        }catch(e){if(!controller.signal.aborted){last=e.message;failed++}}
      }
    }finally{
      progress.hidden=true;progress.replaceChildren();
      importing=false;importController=null;
      syncStatus();await refresh();
      if(actor!==publisher)return;
      const info=[controller.signal.aborted?'İşlem durduruldu.':'',ok+' model hazır.',missed?missed+' geçersiz dosya atlandı.':'',failed?failed+' dosya işlenemedi. '+last:''].filter(Boolean).join(' ');
      if(missed||failed||controller.signal.aborted||notice)alertText(info+' '+notice);
      else if(!$('arsiv').hidden&&!$('modal').open)notify(info);
    }
  }
  async function handle(e){
    const b=e.target.closest('button[data-archive]');
    if(!b||b.disabled)return;
    const act=b.dataset.archive;
    if(act==='models'){switchView(false);return}
    if(!publisher&&!['open','guest-add','guest-view','guest-remove'].includes(act))return;
    if(publisher&&act.startsWith('guest-'))return;
    if(act==='list'){switchView(true);return}
    const ref=b.closest('[data-model]').dataset.model,row=rows.find(r=>String(r.id)===String(ref));
    if(!row||(deletingKey&&row.cloudKey===deletingKey))return;
    if(!publisher){
      if(!row.remoteOnly||!row.cloud)return;
      if(act==='guest-view'){openGuestList();return}
      if(act==='guest-add'||act==='guest-remove'){
        changeGuestList(row.cloudKey,act==='guest-add');return;
      }
    }
    const id=row.id;
    if(act==='edit'){editCard(row);return}
    if(act==='publish'){publishSelection([row]);return}
    if(act==='delete-cloud'){confirmRemoval(row);return}
    if(act==='delete'){
      if(row.remoteOnly||jobs.has(id)||processing.has(id))return;
      ask('Cihazdan sil','“'+row.name+'” dosyası, önizlemesi ve varsa fiyat satırı bu tarayıcıdan silinsin mi? GitHub’daki kopya korunur.','Cihazdan sil',()=>removeLocal(id));return;
    }
    if(row.remoteOnly){await fetchModel(row,act,b);return}
    try{
      b.disabled=true;
      if(act==='add'){await saveItem(row,null);notify('3D Fiyat Listesi’ne eklendi.');return}
      if(act==='unlist'){await update(id,{item:null});await refresh();notify('Listeden çıkarıldı. Dosya arşivde.');return}
      const file=await read('files',id);
      if(!file){await refresh();alertText('Dosya bulunamadı. Lütfen yeniden yükleyin.');return}
      if(act==='download'){download(file,row.name);return}
      if(!$('arsiv').hidden)await loadModel(file,false,row,act==='transfer');
    }catch(e){alertText(storageError(e))}
    finally{b.disabled=false}
  }
  async function printPreview(row,signal){
    const file=row.remoteOnly?await github.download(row.cloud,signal):await read('files',row.id);
    if(!file)throw Error('Model dosyası bulunamadı.');
    const data=await modelWorker(file,row.format,signal);
    const solids=data.parts.flatMap(p=>p.solids);
    return MeshView.poster(solids,TSGeometry.bounds(solids));
  }
  async function photoPreview(file){
    if(!/^image\/(jpeg|png|webp)$/i.test(file.type))throw Error('JPG, PNG veya WebP fotoğrafı seçin.');
    const url=URL.createObjectURL(file);
    try{
      const img=await loadImg(url);
      if(!img.width||!img.height)throw Error();
      return resizePhoto(img,img.width,img.height,720).toDataURL('image/png');
    }catch{throw Error('Fotoğraf açılamadı. Lütfen başka bir fotoğraf seçin.')}
    finally{URL.revokeObjectURL(url)}
  }
  function editCard(row){
    if(!canEdit(row)||processing.has(row.id)||jobs.has(row.id)||(row.cloud&&sending))return;
    const current=publisher,ctl=new AbortController(),shared=!!row.cloud;
    const publicNote=shared?'Kaydettiğiniz ad ve görsel GitHub arşivinde herkese açık görünür.':
      'Ürün adı ve görsel bu cihazda saklanır. Modeli yayınlarsanız ikisi de herkese açık görünür.';
    showDialog('Ürün adı ve görseli',
      '<div class="product-editor"><label class="field">Ürün adı<input id="cardTitle" type="text" maxlength="72" autocomplete="off" placeholder="Örn. Spiral vazo" value="'+esc(row.title||'')+'"></label>'+
      '<p class="hint">Özgün dosya adı korunur · '+esc(row.name)+'</p>'+
      '<div class="cover-display"><img id="coverDemo" referrerpolicy="no-referrer" alt="Ürün önizlemesi" hidden></div>'+
      '<div class="cover-options"><button class="btn border small" id="pickCover">'+icon('camera')+'Baskı fotoğrafı seç</button>'+
      '<input type="file" hidden id="coverInput" accept="image/jpeg,image/png,image/webp">'+
      '<button class="btn border small" id="makeCover">'+icon('printer')+'Modelden oluştur</button></div>'+
      '<p class="hint" id="coverMessage" role="status"></p><p class="note">'+publicNote+'</p>'+
      '<p class="error" role="alert" id="editCardError"></p></div>'+
      '<div class="buttons"><button class="btn border" id="cancelCard">Vazgeç</button>'+
      '<button class="btn primary" id="saveCard">'+icon('save')+(shared?'GitHub’a kaydet':'Kaydet')+'</button></div>',false,()=>ctl.abort());
    const input=$('cardTitle'),image=$('coverDemo'),photo=$('coverInput'),save=$('saveCard');
    let poster=null,cover=coverType(row),working=false;
    const caption=()=>cover==='photo'?'Gerçek baskı fotoğrafı':cover==='print'?'Tahmini baskı görünümü · Renk ve katmanlar temsilidir.':'Modelden yeni bir baskı görünümü oluşturabilirsiniz.';
    const show=src=>{if(src&&!ctl.signal.aborted){image.src=src;image.hidden=false}};
    const lock=on=>{working=on;save.disabled=input.disabled=$('makeCover').disabled=$('pickCover').disabled=on};
    set('coverMessage',caption());
    if(publicPreview(row))show(github.picture(row.cloud));
    else if(row.hasPoster)read('posters',row.id).then(src=>{if(!poster)show(src)}).catch(()=>{});
    async function change(kind,file){
      if(working)return;
      lock(true);set('editCardError','');set('coverMessage',kind==='photo'?'Fotoğraf hazırlanıyor…':'Baskı görünümü oluşturuluyor…');
      try{
        const next=kind==='photo'?await photoPreview(file):await printPreview(row,ctl.signal);
        if(ctl.signal.aborted)return;
        poster=next;cover=kind;show(poster);
      }catch(e){if(!ctl.signal.aborted)set('editCardError',e.message)}
      finally{if(!ctl.signal.aborted){lock(false);set('coverMessage',caption())}}
    }
    on('cancelCard',closeDialog);on('pickCover',()=>photo.click());
    photo.onchange=()=>{const file=photo.files[0];photo.value='';if(file)return change('photo',file)};
    on('makeCover',()=>change('print'));
    on('saveCard',async()=>{
      if(working||ctl.signal.aborted)return;
      const title=cleanText(input.value,72).replace(/\s+/g,' ').trim();
      if(!title&&!poster){set('editCardError','Lütfen bir ürün adı girin.');input.focus();return}
      if(title===(row.title||'')&&!poster){closeDialog();return}
      checkSession();
      if(!current||current!==publisher||(shared&&sending)){
        set('editCardError','Oturumu ve devam eden aktarımları kontrol edin.');return;
      }
      if(jobs.has(row.id)||processing.has(row.id))return;
      lock(true);$('cancelCard').disabled=true;set('editCardError','');set('coverMessage','Kaydediliyor…');
      let synced=false;
      try{
        const patch={title,...(poster?{cover,hasPoster:true}:{})};
        if(shared){
          sending=true;listRequest?.abort();listRequest=null;syncError();
          progress='Ürün kartı GitHub’a kaydediliyor…';syncStatus();
          if(!poster&&!row.cloud.cover&&row.cover==='print'&&row.hasPoster){
            poster=await read('posters',row.id);
            cover='print';
          }
          const next=await current.editModel(row.cloud,title,poster,cover);
          if(current!==publisher)return;
          const saved=next.find(m=>m.key===row.cloudKey);
          if(!saved)throw Error('GitHub güncellemesi doğrulanamadı.');
          catalog=next;lastRead=Date.now();synced=true;
          if(poster||!publicPreview(row))patch.edition=saved.edition;
        }
        if(!row.remoteOnly)await update(row.id,patch,poster);
        if(!ctl.signal.aborted)closeDialog();
        notify(shared?'Ürün kartı GitHub’da güncellendi.':'Ürün kartı kaydedildi.');
      }catch(e){
        if(shared&&e.status===401&&current===publisher)await disconnect('expired');
        const msg=synced?'GitHub güncellendi. Yerel kopya güncellenemedi.':e.message||storageError(e);
        if(!ctl.signal.aborted)set('editCardError',msg);else syncError(msg);
      }finally{
        if(shared){sending=false;progress='';syncStatus()}
        if(!ctl.signal.aborted){lock(false);$('cancelCard').disabled=false;set('coverMessage',caption())}
        await refresh();
        if(shared&&jobs.size&&publisher)sendQueue();
      }
    });
    input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();save.click()}};
    input.focus();
  }
  async function removeLocal(id){
    if(!publisher)return;
    try{await remove(id);await refresh();notify('Model bu cihazdan silindi.')}catch(e){alertText(storageError(e))}
  }
  function confirmRemoval(row){
    const current=publisher;
    if(!current?.admin||!row.cloud||sending||processing.has(row.id)||jobs.has(row.id))return;
    const title=row.remoteOnly?'GitHub’dan sil':'Cihazdan ve GitHub’dan sil';
    showDialog(title,
      '<p><strong>'+esc(row.title||row.name)+'</strong> · '+(row.title?esc(row.name)+' · ':'')+bytes(row.size)+'</p>'+
      '<p class="note">Model ve önizlemesi herkese açık GitHub arşivinden kaldırılacak.'+
      (row.remoteOnly?'':' Bu tarayıcıdaki dosya, önizleme ve varsa fiyat satırı da silinecek.')+'</p>'+
      '<p class="hint">Git geçmişi, kayıtlı teklifler ve diğer cihazlara önceden indirilen kopyalar korunur.</p>'+
      (row.remoteOnly?'':'<button type="button" class="btn text small" id="deleteOnlyLocal">Yalnızca cihazdan sil</button>')+
      '<div class="buttons"><button class="btn border" id="cancelRemoval">Vazgeç</button>'+
      '<button class="btn confirm-removal" id="confirmRemoval">'+icon('trash-2')+(row.remoteOnly?'GitHub’dan sil':'İkisinden de sil')+'</button></div>');
    on('cancelRemoval',closeDialog);
    if(!row.remoteOnly)on('deleteOnlyLocal',()=>{closeDialog();return removeLocal(row.id)});
    on('confirmRemoval',()=>{closeDialog();return removeEverywhere(row,current)});
  }
  async function removeEverywhere(row,current){
    checkSession();
    if(current!==publisher||!current.admin||sending||processing.has(row.id)||jobs.has(row.id))return;
    const key=row.cloud.key;
    sending=true;deletingKey=key;listRequest?.abort();listRequest=null;
    progress=row.name+' · GitHub’dan siliniyor…';syncError();syncStatus();render();
    try{
      const next=await current.removeModel(row.cloud);
      if(current!==publisher)return;
      catalog=next;lastRead=Date.now();
      try{
        const count=await removeLinked(key);
        notify(count?'Model bu cihazdan ve GitHub arşivinden silindi.':'Model GitHub arşivinden silindi.');
      }catch{
        syncError('GitHub’dan silindi. Cihazdaki kopya silinemedi. Model kartından Cihazdan sil işlemini tekrar deneyin.');
      }
    }catch(e){
      if(current!==publisher)return;
      if(e.status===401){await disconnect('expired');return}
      syncError(e.message+' Silme işlemi doğrulanamadı. Bu cihazdaki kayıtlar korundu. Arşivi yenileyin.');
      notify('GitHub’dan silme doğrulanamadı. Cihazdaki kayıtlar korundu.');
    }finally{
      deletingKey=null;sending=false;progress='';syncStatus();await refresh();
      if(jobs.size&&publisher)sendQueue();
    }
  }
  function publishable(){
    return rows.filter(r=>!r.cloud&&!r.remoteOnly&&r.parts&&!jobs.has(r.id)&&!processing.has(r.id));
  }
  function syncError(message=''){
    $('githubError').hidden=!message;set('githubError',message);
  }
  function syncStatus(){
    if(!github)return;
    const connected=!!publisher,candidates=publishable().length;
    for(const id of ['archiveAdd','archiveDrop','githubPanel','archiveMeta','archiveHelp'])
      $(id).hidden=!connected;
    for(const id of ['archiveAdd','archiveDrop','archiveInput'])$(id).disabled=!connected||importing;
    $('archiveSwitch').hidden=false;
    $('galleryStatus').hidden=connected;
    $('publishPrices').disabled=!connected||sending||importing||!!listRequest||!catalog.length;
    if(!connected){$('publishPriceBar').hidden=true;$('privateTotal').hidden=true}
    $('modelFile').disabled=!connected;
    $('selectFile').accept=connected?'image/*,.stl,.3mf,.zip':'image/*';
    set('archiveIntro',connected?'Baskı görünümünü inceleyin, ürüne ad verin ve baskı fiyatlarını karşılaştırın.':'Modelleri 3D olarak inceleyin ve seçtiklerinizi fiyat listenize ekleyin.');
    if(!connected&&!lastRead)set('galleryCount',restoring||listRequest?'Modeller yükleniyor…':'Modeller');
    if(typeof syncModelUpload==='function')syncModelUpload(connected);
    set('githubBadge',restoring?'Oturum kontrol ediliyor…':publisher?.admin?'Yönetici':connected?'Yayıncı etkin':'Herkese açık');
    set('githubStatus',progress||(listRequest?'Arşiv yenileniyor…':
      (lastRead?catalog.length+' genel model · '+new Date(lastRead).toLocaleTimeString('tr-TR',{hour:'2-digit',minute:'2-digit'})+' itibarıyla':'Henüz eşitlenmedi')));
    $('galleryRefresh').disabled=$('githubRefresh').disabled=!!restoring||!!listRequest||sending;
    $('githubConnect').disabled=!!restoring;
    $('githubPublishAll').hidden=!connected||!candidates;
    $('githubPublishAll').disabled=sending;
    $('githubConnect').innerHTML=icon('lock-keyhole')+(connected?'Yayıncı çıkışı':'Yayıncı girişi');
    $('publisherNotice').hidden=!connected;
    set('githubNote',connected?sessionNote+'Yeni modeller hesaplanan satış fiyatıyla yayınlanır. Ek dosya içeren ZIP’ler için paylaşım onayı gerekir. Aktarım bitene kadar sekmeyi açık tutun.':'');
  }
  async function syncList(force=false){
    if(restoring)await restoring;
    if(!github||sending||listRequest||(!force&&Date.now()-lastRead<60000))return;
    const op=listRequest=new AbortController();
    syncStatus();
    try{
      const next=publisher?await publisher.latest():await github.browse(op.signal);
      if(op.signal.aborted)return;
      catalog=next;lastRead=Date.now();syncError();
      await refresh();
    }catch(e){
      if(op.signal.aborted)return;
      if(publisher&&(e.status===401||e.publisherDenied)){
        await disconnect(e.publisherDenied?'denied':'expired');
        if(!publisher&&!lastRead){
          const error=$('githubError').textContent;
          await syncList(true);
          if(!publisher)syncError(error);
        }
      }
      else syncError(publisher?e.message+' Yerel modeller korunuyor.':'Modeller yenilenemedi. Bağlantınızı kontrol edip tekrar deneyin.');
    }
    finally{if(listRequest===op){listRequest=null;syncStatus()}}
  }
  function enter(){
    if(!publisher)readGuestList();
    refresh();
    if(github)syncList();
  }
  async function restorePublisher(){
    const ctl=new AbortController();
    try{
      const saved=await github.saved.restore(ctl.signal);
      if(!saved||github.saved.current()!==saved.id)return;
      savedId=saved.id;session=ctl;publisher=saved.actor;
      await refresh();
    }catch{
      sessionNote='Bu tarayıcıda kayıtlı oturum okunamadı. ';
    }
  }
  function checkSession(){
    if(!savedId)return;
    try{if(github.saved.current()!==savedId)disconnect('other')}catch{}
  }
  async function disconnect(reason='manual'){
    const id=savedId;savedId=null;sessionNote='';
    session?.abort();session=null;
    listRequest?.abort();listRequest=null;
    publisher=null;jobs.clear();progress='';importController?.abort();guestOnly=false;readGuestList();
    if($('modal').open&&(!$('arsiv').hidden||$('modelCanvas')||$('stopMesh')))closeDialog();
    $('archiveInput').value=$('modelFile').value='';
    $('archiveSearch').value=$('archiveType').value='';limit=12;showList=false;
    set('publishPriceInfo','');
    $('archiveProgress').hidden=true;alertText();
    $('archiveGrid').replaceChildren();$('priceRows').replaceChildren();$('archivePrices').hidden=true;
    set('listCount',0);set('listTotal','');set('listInfo','');
    const message=reason==='denied'?'Yayıncı yetkisi doğrulanamadı. GitHub depo izinlerinizi kontrol edin.':
      reason==='expired'?'GitHub erişim anahtarı geçersiz veya süresi dolmuş. Yeni anahtarla yayıncı girişi yapın.':
      reason==='other'?'Yayıncı oturumu başka bir sekmede kapatıldı.':'Yayıncı oturumu kapatıldı. Gönderilmemiş modeller bu cihazda kalır.';
    syncError(reason==='expired'||reason==='denied'?message:'');syncStatus();refresh();
    notify(message);
    if(id&&reason!=='other'){
      try{await github.saved.forget(id)}
      catch{syncError('Oturum kaydının silindiği doğrulanamadı. Erişim anahtarını GitHub’dan iptal edin.')}
    }
  }
  function signIn(){
    if(location.protocol!=='file:'&&location.protocol!=='https:'&&location.hostname!=='localhost'&&location.hostname!=='127.0.0.1'){
      notify('Yayın için siteyi HTTPS üzerinden açın.');return;
    }
    const ctl=new AbortController();
    showDialog('GitHub yayıncı girişi',
      '<p><b>'+github.repo+'</b> · '+github.branch+'</p>'+
      '<p class="note">Oturum açıkken yüklediğiniz modeller, adları, önizlemeleri ve hesaplanabilen satış fiyatları herkese açık olur. Yalnızca model içeren ZIP’ler otomatik yayınlanır. ZIP’i paylaşınca içindeki tüm dosyalar indirilebilir.</p>'+
      '<p class="hint">Yalnızca bu depoya erişen, Contents için Read and write izni olan kısa süreli bir fine-grained token kullanın. '+
      '<a class="github-link" href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener noreferrer">GitHub’da anahtar oluştur</a></p>'+
      '<label class="field inputs">GitHub erişim anahtarı<input id="githubToken" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="github_pat_…"></label>'+
      '<p class="hint">Oturumunuz bu tarayıcıda açık kalır. Erişim anahtarı cihazda şifreli saklanır. Yalnızca güvendiğiniz bir cihazda giriş yapın. Kaydı silmek için <b>Yayıncı çıkışı</b> düğmesini kullanın.</p>'+
      '<p class="error" role="alert" id="githubLoginError"></p>'+
      '<div class="buttons"><button id="githubCancel" class="btn border">Vazgeç</button><button class="btn primary" id="githubLogin">Yayınlamayı aç</button></div>',false,()=>{
        $('githubToken').value='';if(session!==ctl)ctl.abort();
      });
    on('githubCancel',closeDialog);
    on('githubLogin',async()=>{
      const input=$('githubToken'),button=$('githubLogin');
      if(!input.value.trim()){set('githubLoginError','Erişim anahtarını girin.');return}
      button.disabled=true;button.textContent='Doğrulanıyor…';set('githubLoginError','');
      try{
        const secret=input.value.trim();input.value='';
        const actor=await github.authorize(secret,ctl.signal),latest=await actor.latest();
        if(ctl.signal.aborted)return;
        let id=null;
        try{id=await github.saved.remember(secret,ctl.signal)}catch{}
        if(ctl.signal.aborted){if(id)await github.saved.forget(id);return}
        savedId=id;
        sessionNote=id?'':'Tarayıcı oturumu saklayamadı. Yenileme sonrası tekrar giriş gerekir. ';
        listRequest?.abort();listRequest=null;
        session=ctl;publisher=actor;catalog=latest;lastRead=Date.now();showList=false;guestOnly=false;
        closeDialog();alertText();syncError();syncStatus();await refresh();
      }catch(e){
        if(ctl.signal.aborted)return;
        set('githubLoginError',e.message);button.disabled=false;button.textContent='Tekrar dene';
      }
    });
    $('githubToken').focus();
  }
  // Eski modellerin eksik fiyatları yayıncının cihazında, tek tek hesaplanır.
  // Başka cihazda yayınlanmış bir tutar yalnızca yerel listede seçilmişse güncellenir.
  async function preparePrices(){
    const actor=publisher;
    if(!actor||!actor.publishPrices||importing||sending||listRequest||!catalog.length)return;
    const candidates=rows.filter(r=>r.cloud&&(r.item||!r.cloud.publicPrice));
    const ctl=new AbortController(),changes=[],errors=[];
    const active=()=>actor===publisher&&!ctl.signal.aborted;
    showDialog('Ziyaretçi fiyatları','<div class="mesh-load"><div class="mesh-spin"></div>'+
      '<p id="priceStep" role="status">Satış fiyatları karşılaştırılıyor…</p></div>'+
      '<div class="buttons"><button class="btn border" id="priceCancel">Vazgeç</button></div>',false,()=>ctl.abort());
    on('priceCancel',closeDialog);
    for(const [index,row] of candidates.entries()){
      if(!active())return;
      const label=row.title||row.name;
      set('priceStep',(index+1)+' / '+candidates.length+' · '+label);
      try{
        let input=row;
        if(!row.parts){
          const file=await github.download(row.cloud,ctl.signal);
          if(!active())return;
          const data=await modelWorker(file,row.format,ctl.signal);
          input={...row,parts:summary(data)};
        }
        const price=salePrice(input);
        if(!price){errors.push(label);continue}
        if(!samePrice(price,row.cloud.publicPrice))changes.push({model:row.cloud,price});
      }catch{if(!active())return;errors.push(label)}
    }
    if(!active())return;
    const note=errors.length?'<p class="note">Fiyatı hesaplanamayan modellerin mevcut bilgileri korunacak. '+
      errors.map(esc).join(', ')+'</p>':'';
    const preview=changes.map(({model,price},i)=>
      '<label class="sale-review"><input type="checkbox" id="shareSale'+i+'" checked>'+
      '<span>'+esc(model.title||model.name)+'<small>'+esc(priceScope(price))+'</small></span>'+
      '<b>'+(model.publicPrice?'<del>'+money(model.publicPrice.gross)+'</del>':'')+money(price.gross)+'</b></label>').join('');
    showDialog('Ziyaretçi fiyatları', (changes.length?
      '<p>Seçili satış fiyatları ürünün miktarı ve güncelleme tarihiyle herkese açık olur. Maliyetler ve kâr oranları cihazınızda kalır.</p>'+
      '<div class="sale-review-list">'+preview+'</div>':errors.length?'':'<p>Yayınlanacak yeni bir fiyat bulunmuyor.</p>')+
      note+'<div class="buttons"><button class="btn border" id="priceBack">'+(changes.length?'Vazgeç':'Kapat')+'</button>'+
      (changes.length?'<button class="btn primary" id="priceConfirm">Seçilenleri yayınla</button>':'')+'</div>');
    on('priceBack',closeDialog);
    if(!changes.length)return;
    on('priceConfirm',async()=>{
      checkSession();
      if(!publisher||actor!==publisher||sending||!$('modal').open)return;
      const selected=changes.filter((_,i)=>$('shareSale'+i).checked);
      if(!selected.length){notify('En az bir model seçin.');return}
      closeDialog();sending=true;listRequest?.abort();listRequest=null;
      progress='Satış fiyatları yayınlanıyor…';syncError();syncStatus();
      try{
        const next=await actor.publishPrices(selected);
        if(actor!==publisher)return;
        catalog=next;lastRead=Date.now();notify(selected.length+' modelin satış fiyatı yayınlandı.');
      }catch(e){
        if(actor!==publisher)return;
        if(e.status===401){await disconnect('expired');return}
        syncError(e.message+' Fiyatlar doğrulanamadı. Yenile ile kontrol edin.');
      }finally{
        sending=false;progress='';syncStatus();await refresh();
        if(jobs.size&&publisher)sendQueue();
      }
    });
  }
  function publishSelection(selected){
    if(!publisher||!selected.length)return;
    const current=publisher;
    const names=selected.map(r=>'<li>'+esc((r.title?r.title+' · ':'')+r.name)+' · '+bytes(r.size)+'</li>').join('');
    showDialog('GitHub’da yayınla','<p>'+selected.length+' model, önizlemeleri ve hesaplanabilen satış fiyatları <b>'+github.repo+
      '</b> deposuna eklenecek. Herkes dosyaları görebilir ve indirebilir.</p><ul class="github-selection">'+names+
      '</ul>'+(selected.some(r=>r.bundle)?'<p class="note">ZIP dosyasının tamamı, model dışındaki ekler de dahil olmak üzere herkese açılır. İçeriği kontrol edin.</p>':'')+
      '<p class="note">Özel dosyaları paylaşmayın. GitHub arşivinden silinen dosyalar Git geçmişinde kalabilir.</p>'+
      '<div class="buttons"><button class="btn border" id="githubBack">Vazgeç</button><button class="btn primary" id="githubYes">Herkese açık yayınla</button></div>');
    on('githubBack',closeDialog);
    on('githubYes',()=>{closeDialog();if(publisher===current)enqueue(selected)});
  }
  function enqueue(selected){
    if(!publisher)return;
    for(const row of selected)if(!row.remoteOnly&&row.parts&&!row.cloud)jobs.set(row.id,true);
    if(!sending)sendQueue();
  }
  async function sendQueue(){
    const current=publisher;
    if(!current||sending)return;
    sending=true;listRequest?.abort();listRequest=null;syncError();
    let sent=0;
    try{
      while(jobs.size&&current===publisher){
        const id=jobs.keys().next().value;
        let row=await read('models',id);
        if(!row?.parts){jobs.delete(id);continue}
        if(!row.cloudKey)row=await update(id,{cloudKey:github.randomKey()});
        if(current!==publisher)return;
        progress=row.name+' · GitHub’a hazırlanıyor…';syncStatus();await refresh();
        const file=await read('files',id);
        if(!file)throw Error('Yerel model dosyası bulunamadı.');
        if(row.hasPoster&&!row.cover&&row.parts){
          // Eski önizleme yenilenemezse kullanılabilir dosyanın yayını engellenmez.
          const image=await printPreview(row,session.signal).catch(()=>null);
          if(image)row=await update(row.id,{cover:'print',hasPoster:true},image,true);
        }
        const poster=row.hasPoster?await read('posters',id):null;
        if(current!==publisher)return;
        const next=await current.upload({key:row.cloudKey,name:row.name,title:row.title,cover:row.cover,bundle:row.bundle,publicPrice:salePrice(row),size:row.size,created:row.created},file,poster,(n,count,step)=>{
          if(current!==publisher)return;
          progress=row.name+' · '+(step==='dizin'?'Dizin kaydediliyor…':n+' / '+count+' parça')+' · Sırada '+(jobs.size-1);
          syncStatus();
        });
        if(current!==publisher)return;
        catalog=next;lastRead=Date.now();jobs.delete(id);sent++;
        await refresh();
      }
      if(sent&&current===publisher&&!$('modal').open)notify(sent+' model GitHub’da yayınlandı.');
    }catch(e){
      if(current===publisher){
        if(e.status===401){await disconnect('expired');return}
        const left=jobs.size;jobs.clear();
        syncError(e.message+' '+left+' dosyanın yayını doğrulanamadı. Yenile düğmesiyle kontrol edip gerekirse yeniden yayınlayın.');
        if(!$('modal').open)notify('GitHub yayını tamamlanamadı. Yerel dosyalar korunuyor.');
      }
    }finally{
      sending=false;progress='';syncStatus();await refresh();
      if(jobs.size&&publisher)sendQueue();
    }
  }
  async function fetchModel(row,act,b){
    const ctl=new AbortController();
    const actor=publisher;
    b.disabled=true;
    showDialog('GitHub’dan alınıyor','<div class="mesh-load"><div class="mesh-spin"></div><div><strong>'+esc(actor?row.name:productName(row))+
      '</strong><p id="githubDownload" class="hint"></p></div></div><div class="buttons"><button id="githubAbort" class="btn border">Vazgeç</button></div>',false,()=>ctl.abort());
    on('githubAbort',closeDialog);
    try{
      const file=await github.download(row.cloud,ctl.signal,(n,count)=>{
        if(!ctl.signal.aborted)set('githubDownload',bytes(row.size)+' · '+n+' / '+count+' parça');
      });
      if(ctl.signal.aborted||actor!==publisher)return;
      if(act==='download'){closeDialog();download(file,row.name);return}
      if(act==='add'){
        set('githubDownload','Ölçüler ve fiyat hesaplanıyor…');
        const {row:stored,data,warning}=await ingest(file,ctl.signal,row);
        if(ctl.signal.aborted)return;
        if(!stored?.parts)throw Error(warning||'Model bu cihazda saklanamadı.');
        if(quote(stored).error){modelDialog(data,null,stored);return}
        await saveItem(stored,null);
        if(!ctl.signal.aborted){closeDialog();notify('3D Fiyat Listesi’ne eklendi.')}
      }else{
        const part=!actor&&showList?row.cloud.publicPrice?.part:0;
        await loadModel(file,false,part?{...row,displayPart:part}:row);
      }
    }catch(e){
      if(!ctl.signal.aborted){closeDialog();syncError(e.message)}
    }finally{b.disabled=false}
  }
  function init(){
    readGuestList();
    on('guestMine',()=>{if(!publisher)switchView(true,true)});
    on('guestAll',()=>{if(!publisher)switchView(true,false)});
    const input=$('archiveInput'),drop=$('archiveDrop');
    if(!$('modelFile').hasAttribute('accept'))input.removeAttribute('accept');
    for(const id of ['archiveAdd','archiveDrop'])on(id,()=>{if(publisher&&!importing)input.click()});
    input.onchange=()=>{const files=[...input.files];input.value='';if(publisher)batch(files)};
    drop.ondragover=e=>{e.preventDefault();if(publisher)drop.classList.add('drag')};
    drop.ondragleave=()=>drop.classList.remove('drag');
    drop.ondrop=e=>{e.preventDefault();drop.classList.remove('drag');if(publisher)batch(e.dataTransfer.files)};
    $('archiveSearch').oninput=$('archiveType').onchange=()=>{limit=12;render()};
    on('moreModels',()=>{limit+=12;render()});
    on('showModels',()=>switchView(false));on('showPrices',()=>switchView(true));
    $('archiveGrid').onclick=$('priceRows').onclick=handle;
    $('priceRows').onchange=async e=>{
      if(!publisher)return;
      const el=e.target;if(!el.matches('[data-qty-input]'))return;
      const id=Number(el.closest('[data-model]').dataset.model),row=rows.find(r=>r.id===id),qty=Number(el.value);
      if(!row?.item)return;
      if(!Number.isInteger(qty)||qty<1||qty>9999){el.value=row.item.qty;notify('1 ile 9999 arasında tam sayı girin.');return}
      try{await saveItem(row,row.item.options,qty)}catch(e){el.value=row.item.qty;alertText(storageError(e))}
    };
    window.addEventListener('focus',()=>{if(!$('arsiv').hidden&&!importing&&!$('modal').open)enter()});
    if(github){
      restoring=restorePublisher().finally(()=>{restoring=null;syncStatus()});
      syncStatus();
      window.addEventListener('storage',e=>{
        if(e.key===null||e.key===guestStorageKey()){readGuestList();if(!publisher)render()}
        if(e.key===null||e.key===github.saved.scope())checkSession();
      });
      window.addEventListener('pageshow',checkSession);
      window.addEventListener('focus',checkSession);
      on('githubConnect',()=>publisher?disconnect():signIn());
      on('githubRefresh',()=>syncList(true));
      on('galleryRefresh',()=>syncList(true));
      on('githubPublishAll',()=>publishSelection(publishable()));
      on('publishPrices',preparePrices);
      window.addEventListener('online',()=>{if(!$('arsiv').hidden)syncList(true)});
    }
  }
  return {init,refresh,render,bindGuestPicker,ingest,importMany,config,quote,saveItem,storageError,enter,publishing:()=>!!publisher};
})();
