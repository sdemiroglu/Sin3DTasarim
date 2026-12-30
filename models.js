'use strict';
// Otomatik derleme. scripts/model-ui.js, scripts/model-loader.js ve assets/model kaynaklarından üretilir.
'use strict';
// Ham dosya tekliflere eklenmez.
let modelState=null,modelRecord=null,modelPoster='',modelExamplePromise=null;
const meshNumber=new Intl.NumberFormat('tr-TR',{maximumFractionDigits:2});
const meshFine=new Intl.NumberFormat('tr-TR',{maximumSignificantDigits:6});
const mmText=d=>d.map(v=>meshNumber.format(v)).join(' × ')+' mm';
function safeModelInfo(r){
  if(!r||!Number.isFinite(r.cc)||r.cc<=0||r.cc>1e7||!['STL','3MF','ZIP'].includes(r.format))return null;
  return {cc:r.cc,format:r.format,label:cleanText(r.label,150)};
}
function initModels(){
  const file=$('modelFile');
  if(/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)||(navigator.maxTouchPoints>1&&navigator.platform==='MacIntel'))
    file.removeAttribute('accept');
  file.onchange=()=>{
    const files=[...file.files];file.value='';
    if(!ModelArchive.publishing())return;
    if(files.length>1)ModelArchive.importMany(files);
    else if(files[0])loadModel(files[0]);
  };
  on('sampleModel',()=>loadModel(null,true));
}
function loadExampleMesh(){
  if(!modelExamplePromise){
    modelExamplePromise=modelWorker(modelExampleBytes(),'3MF').then(data=>{
        data.filename='Dişli seti.3mf';
        const s=data.parts.flatMap(p=>p.solids);
        modelPoster=MeshView.poster(s,TSGeometry.bounds(s));
        if(mode==='model'&&!modelState)showMediaThumbnail();
        return data;
      }).catch(e=>{modelExamplePromise=null;throw e});
  }
  return modelExamplePromise;
}
function showModelImage(){
  const img=$('vase'),src=modelState?.thumbnail||modelPoster;
  img.alt=modelState?'Seçilen model':'Örnek dişli seti';
  img.classList.remove('user-photo');img.classList.add('model-photo');
  if(src&&img.getAttribute('src')!==src)img.src=src;
  img.hidden=!src;
  document.querySelector('.ocr-art').hidden=true;
  document.querySelector('.vase-shadow').hidden=!src;
  if(!modelPoster&&!modelState)loadExampleMesh().catch(()=>{});
}
async function loadModel(file,sample=false,entry=null,transfer=false){
  const gallery=!ModelArchive.publishing()&&!!entry?.cloud;
  if(!sample&&!gallery&&!ModelArchive.publishing()){notify('Model yüklemek için yayıncı girişi yapın.');return}
  const filename=sample?'Dişli seti.3mf':entry?.name||file.name.trim();
  if(!sample&&(!/\.(stl|3mf|zip)$/i.test(filename)||!file.size)){
    notify('Boş olmayan bir STL, 3MF veya ZIP seçin.');return;
  }
  const controller=new AbortController();
  showDialog('Model inceleniyor','<div class="mesh-load"><div class="mesh-spin"></div><div><strong>'+esc(filename)+'</strong><p class="hint">Geometri ve kapalı yüzeyler kontrol ediliyor.</p></div></div>'+
    '<div class="buttons"><button class="btn border" id="stopMesh">Vazgeç</button></div>',false,()=>controller.abort());
  on('stopMesh',closeDialog);
  try{
    if(gallery){
      const data=await modelWorker(file,entry.format,controller.signal);
      if(controller.signal.aborted)return;
      data.title=entry.title||'Adsız model';
      modelDialog(data,null,entry,false,'',null,true);
      return;
    }
    const {data,row,warning,notice}=sample?{data:await loadExampleMesh()}:await ModelArchive.ingest(file,controller.signal,entry);
    if(controller.signal.aborted||(!sample&&!ModelArchive.publishing()))return;
    data.filename=cleanText(filename,220);
    modelDialog(data,null,entry?row:null,transfer,warning||notice||(!entry&&row?'STL/3MF Arşivi’ne kaydedildi.':''),row);
  }catch(e){
    if(controller.signal.aborted)return;
    const retry=ModelArchive.publishing();
    showDialog('Model açılamadı','<p>'+esc(e.message)+'</p><div class="buttons"><button class="btn border" id="meshCancel">Kapat</button>'+
      (retry?'<button class="btn primary" id="retryMesh">Başka dosya seç</button>':'')+'</div>');
    on('meshCancel',closeDialog);
    if(retry)on('retryMesh',()=>{closeDialog();if(ModelArchive.publishing())$('modelFile').click()});
  }
}
function modelDialog(data,old=null,entry=null,transfer=false,message='',listEntry=entry,gallery=false){
  const canPick=!entry&&ModelArchive.publishing();
  const cfg=gallery?null:entry?ModelArchive.config(entry):method==='demo'&&!active?freshValues():getData();
  const saved=gallery?{choice:entry.displayPart>0&&entry.displayPart<=data.parts.length?entry.displayPart-1:-1}:
    entry?.item?.options||old?.options||{};
  const isSTL=data.format==='STL',many=data.parts.length>1,bundle=data.bundle;
  let spread=true,page=0,drawn=-1;
  const perPage=4;
  const snames=data.parts.map((part,i)=>(i+1)+'. '+(part.name||'Parça '+(i+1)));
  const choices='<label class="field full">'+(gallery?'Görüntülenecek parça':'Fiyatlandırılacak parça')+'<select id="modelPart"><option value="-1">Tüm parçalar ('+data.parts.length+') · 1 set</option>'+
    snames.map((n,i)=>'<option value="'+i+'">'+esc(n)+'</option>').join('')+'</select></label>';
  const unitField='<label class="field unit-field">STL birimi<select id="modelUnit"><option value="1">Milimetre</option><option value="10">Santimetre</option><option value="25.4">İnç</option><option value="1000">Metre</option></select></label>';
  let view=null,solids=[],bounds,result,params,calc,choice;
  const compact=matchMedia('(max-width:640px)');
  const stage='<div class="mesh-file">'+icon('file-box')+'<strong>'+esc(data.title||data.filename)+'</strong></div>'+
    '<div class="mesh-stage"><canvas id="modelCanvas" width="820" height="580" tabindex="0" aria-label="Üç boyutlu modeli döndürmek için sürükleyin veya ok tuşlarını kullanın"></canvas>'+
    '<span class="mesh-badge">'+data.format+(bundle?' · '+bundle.files+' dosya · '+bundle.count+' parça':'')+'</span>'+
    '<div class="mesh-tools">'+[['modelZoomOut','minus','Uzaklaştır'],['modelZoomIn','plus','Yaklaştır'],['modelReset','rotate-ccw','Görünümü sıfırla']].map(([id,ic,label])=>'<button id="'+id+'" aria-label="'+label+'" title="'+label+'">'+icon(ic)+'</button>').join('')+'</div></div>'+
    '<div class="mesh-drag">'+icon('rotate-3d')+'Döndürmek için sürükleyin</div>'+
    (bundle&&many?'<div class="zip-controls"><button id="zipAll">Tüm set</button>'+
      '<button id="zipSpread">Yan yana</button><button id="zipOrigin">Özgün konum</button></div>'+
      '<div class="zip-parts" id="zipParts" aria-label="Setin parçaları"></div>'+
      (data.parts.length>perPage?'<div class="zip-pages"><button id="zipPrev" aria-label="Önceki parçalar">'+icon('arrow-left')+
        '</button><span id="zipRange"></span><button id="zipNext" aria-label="Sonraki parçalar">'+icon('arrow-right')+'</button></div>':''):'')+
    (message?'<p class="archive-feedback" role="status">'+esc(message)+'</p>':'');
  const body=gallery?'<div class="mesh-gallery">'+(many?choices:'')+stage+
    '<div class="guest-view-action"><span id="guestOffer"></span><button type="button" id="guestPick" class="btn primary">Fiyat listeme ekle</button></div></div>':
    '<div class="media-grid mesh-editor"><div>'+stage+
    '<div class="mesh-measures"><div><span id="dimCaption">Ölçüler · X × Y × Z</span><b id="modelDims">—</b></div>'+
    '<div><span>Hacim</span><b id="modelVolume">—</b></div><div><span>Yüzey alanı</span><b id="modelArea">—</b></div></div>'+
    '<p id="meshCheck" class="hint"></p>'+
    '<p class="hint mesh-explain">'+(bundle?'ZIP içindeki STL dosyaları mm kabul edilir. 3MF birimleri otomatik okunur. Renkler parçaları ayırt etmek içindir. Her parça ayrı hesaplanır. ':
      isSTL?'STL birimini ve ölçüleri kontrol edin. ':'3MF birimi otomatik okundu. '+
      (many?'Tüm parçalar birlikte bir set sayılır. ':'')+'Çakışan hacimler ayrı hesaplanır. ')+
    'Tek malzeme için ön tahmindir. Kesin gramajı ve süreyi dilimleyicide doğrulayın.</p></div>'+
    '<div><div class="grid mesh-fields">'+(many?choices:'')+(isSTL?unitField:'')+
    field('modelScale','Ölçek','%',saved.scale??100)+field('modelFill','İç doluluk','%',saved.fill??15)+
    field('modelWall','Duvar kalınlığı','mm',saved.wall??1.2)+field('modelSupport','Destek payı','%',saved.support??0)+
    '<label class="field">Filament türü<select id="modelMaterial">'+materialOptions+'</select></label>'+
    field('modelPrice','Filament fiyatı','₺/kg',Number.isFinite(cfg.price)?cfg.price:'')+'</div>'+
    '<div class="mesh-rate" id="modelSource"></div>'+
    '<details class="mesh-details"><summary>Yoğunluk ve baskı hızı</summary><div class="grid">'+
    field('modelDensity','Yoğunluk','g/cm³',cfg.density)+field('modelSpeed','Baskı hızı','g/sa',cfg.speed)+'</div>'+
    '<p class="hint">Yazıcınızın bir saatte ortalama kaç gram filament tükettiğini girin. Destek payı, hesaplanan gramaja eklenir.</p></details>'+
    '<div class="mesh-quote" id="meshQuote" aria-live="polite"><span id="meshUsage"></span><strong id="meshAmount"></strong><small id="meshQty"></small></div></div></div>'+
    '<div class="buttons mesh-actions">'+
    (canPick?'<button id="anotherModel" class="btn border">'+icon('upload')+'Başka dosya</button>':'')+
    (listEntry?.parts?'<button id="listModel" class="btn border" disabled>'+icon('plus')+(listEntry.item?'Listeyi güncelle':'Listeye ekle')+'</button>':'')+
    '<button class="btn primary" disabled id="applyModel">'+icon('check')+'Hesaba aktar</button></div>';
  showDialog(entry?'3D görüntüleyici':'3D modelden hesapla',body,true,()=>{
    view?.dispose();
    if(!gallery){
      if(compact.removeEventListener)compact.removeEventListener('change',arrange);else compact.removeListener?.(arrange);
    }
  });
  const editor=document.querySelector('.mesh-editor');
  function arrange(){
    if(compact.matches){
      document.querySelector('.mesh-actions').prepend($('meshQuote'));
      if(many)editor.querySelector('.mesh-stage').before($('modelPart').parentElement);
    }else{
      editor.lastElementChild.append($('meshQuote'));
      if(many)editor.querySelector('.mesh-fields').prepend($('modelPart').parentElement);
    }
  }
  view=MeshView.interactive($('modelCanvas'));
  if(many)$('modelPart').value=String(saved.choice??-1);
  if(!gallery){
    arrange();if(compact.addEventListener)compact.addEventListener('change',arrange);else compact.addListener?.(arrange);
    if(isSTL)$('modelUnit').value=String(saved.unit??1);
    $('modelMaterial').value=cfg.material;
    $('modelPrice').dataset.mode=entry?(saved.rateMode||rateMode(cfg.material)):method==='demo'&&!active?rateMode(cfg.material):priceMode;
  }
  function update(){
    const material=$('modelMaterial').value,price=val('modelPrice'),rateMode=$('modelPrice').dataset.mode;
    params={choice,material,price,rateMode,unit:isSTL?val('modelUnit'):1,scale:val('modelScale'),fill:val('modelFill'),
      support:val('modelSupport'),wall:val('modelWall'),density:val('modelDensity'),speed:val('modelSpeed')};
    result=TSGeometry.estimate(solids,bounds,params);
    const invalid=bounds.open||bounds.flipped||bounds.flat;
    set('modelDims',result.dims?mmText(result.dims):'—');
    set('modelVolume',!invalid&&result.volume?meshFine.format(result.volume)+' cm³':'—');
    set('modelArea',result.area?meshFine.format(result.area)+' cm²':'—');
    set('meshCheck',meshNumber.format(bounds.faces)+' üçgen · '+(invalid?'Yüzey hatası':'Kapalı yüzey')+(data.skipped?' · Model dışı öğeler atlandı':'')+
      (bundle?.extras?' · '+bundle.extras+' ek dosya hesaba katılmadı':''));
    set('modelSource',priceHint(material,rateMode));
    calc=!result.error?calculate({...cfg,...params,grams:result.weight,hours:Math.floor(result.time/60),minutes:result.time%60}):null;
    const error=result.error||(calc?.error==='price'?'Geçerli bir filament fiyatı girin.':calc?.error?validationMessage(calc.error):'');
    $('meshQuote').classList.toggle('problem',!!error);
    set('meshUsage',error||('≈ '+tr(result.weight)+' g · '+(result.time<60?result.time+' dk':duration(result.time))));
    set('meshAmount',error?'':money(calc.gross));
    set('meshQty',error?'':cfg.qty+(choice===-1&&many?' set':' adet'));
    $('applyModel').disabled=!!error;
    if(listEntry?.parts)$('listModel').disabled=!!error;
  }
  function thumbnails(){
    const start=page*perPage,end=Math.min(data.parts.length,start+perPage);
    if(page!==drawn){
      drawn=page;
      $('zipParts').innerHTML=data.parts.slice(start,end).map((part,k)=>{
        const i=start+k;
        return '<button type="button" id="zipPart'+i+'" title="'+esc(snames[i])+'"><canvas id="zipThumb'+i+'" width="168" height="112" aria-hidden="true"></canvas>'+
          '<span>'+esc(part.name)+'</span><small>'+(i+1)+' · '+part.type+'</small></button>';
      }).join('');
      for(let i=start;i<end;i++){
        const cv=$('zipThumb'+i),ss=data.parts[i].solids;
        cv.width=168;cv.height=112;
        MeshView.draw(cv,ss,TSGeometry.bounds(ss));
        on('zipPart'+i,()=>{$('modelPart').value=String(i);choosePart()});
      }
      if(data.parts.length>perPage){
        set('zipRange',(start+1)+'–'+end+' / '+data.parts.length);
        $('zipPrev').disabled=start===0;$('zipNext').disabled=end===data.parts.length;
      }
    }
    for(let i=start;i<end;i++)$('zipPart'+i).setAttribute('aria-pressed',String(i===choice));
    for(const [id,yes] of [['zipAll',choice<0],['zipSpread',choice<0&&spread],['zipOrigin',choice<0&&!spread]])
      $(id).setAttribute('aria-pressed',String(yes));
  }
  function choosePart(){
    choice=many?Number($('modelPart').value):-1;
    solids=(choice===-1?data.parts:[data.parts[choice]]).flatMap(p=>p.solids);
    bounds=TSGeometry.bounds(solids);
    if(bundle&&many){
      if(choice>=0)page=Math.floor(choice/perPage);
      thumbnails();
      if(!gallery)set('dimCaption',(choice<0?'Özgün konumdaki set':'Seçili parça')+' · X × Y × Z');
    }
    view.update(solids,bounds,spread);if(!gallery)update();
  }
  if(many)$('modelPart').onchange=choosePart;
  if(bundle&&many){
    function showSet(sideBySide){spread=sideBySide;$('modelPart').value='-1';choosePart()}
    on('zipAll',()=>showSet(spread));on('zipSpread',()=>showSet(true));on('zipOrigin',()=>showSet(false));
    if(data.parts.length>perPage){
      on('zipPrev',()=>{page--;thumbnails()});on('zipNext',()=>{page++;thumbnails()});
    }
  }
  if(gallery){choosePart();ModelArchive.bindGuestPicker(entry);return}
  if(isSTL)$('modelUnit').onchange=update;
  ['modelScale','modelFill','modelWall','modelSupport','modelDensity','modelSpeed'].forEach(id=>$(id).oninput=update);
  $('modelMaterial').onchange=()=>{
    const k=$('modelMaterial').value,arr=materialProfile(k);
    ['modelPrice','modelDensity','modelSpeed'].forEach((id,i)=>$(id).value=tr(arr[i]));
    $('modelPrice').dataset.mode=rateMode(k);update();
  };
  $('modelPrice').oninput=()=>{$('modelPrice').dataset.mode='manual';update()};
  $('modelPrice').addEventListener('catalogchange',update);
  if(listEntry?.parts)on('listModel',async()=>{
    update();if(!calc||calc.error||result.error)return;
    const button=$('listModel');button.disabled=true;
    try{
      const options={...params,rateMode:params.rateMode==='auto'?'auto':'manual'};
      const costs={...listEntry.item?.costs};
      if(!entry){
        const defaults=freshValues();
        for(const k of [...expenseKeys,'margin'])if(cfg[k]!==defaults[k])costs[k]=cfg[k];
      }
      await ModelArchive.saveItem(listEntry,options,cfg.qty,costs);
      if(!button.isConnected)return;
      closeDialog();notify(listEntry.item?'Fiyat listesi güncellendi.':'3D Fiyat Listesi’ne eklendi.');
    }catch(e){if(button.isConnected){button.disabled=false;notify(ModelArchive.storageError(e))}}
  });
  if(canPick)on('anotherModel',()=>{closeDialog();if(ModelArchive.publishing())$('modelFile').click()});
  on('applyModel',()=>{
    update();if(!calc||calc.error||result.error)return;
    const name=bundle&&choice>=0?(data.title?data.title+' · ':'')+data.parts[choice].name:
      data.title||(choice<0?data.filename.replace(/\.(?:stl|3mf|zip)$/i,''):data.parts[choice].name||snames[choice]);
    const label=data.format+' · '+mmText(result.dims)+' · %'+tr(params.fill)+' dolgu'+(many&&choice===-1?' · '+data.parts.length+' parça':'');
    const thumb=MeshView.poster(solids,bounds);
    const commit=()=>{
      if(entry){
        fillForm({...cfg,product:'',sale:'',grams:0,hours:0,minutes:0});
        location.hash='hesapla';route();
      }
      applyMesh(data,params,result,name,label,thumb);
    };
    if(entry&&dirty)ask('Yeni hesap aç','Kaydedilmemiş hesabın yerine bu modeli aktarmak istiyor musunuz?','Hesaba aktar',commit);
    else commit();
  });
  choosePart();
  if(transfer&&!$('applyModel').disabled)$('applyModel').click();
}
function applyMesh(data,p,r,name,label,thumbnail){
  const prior=modelState;
  if(method==='demo'&&!active)fillForm({...freshValues(),product:'',sale:'',grams:0,hours:0,minutes:0});
  if(usingSampleName||!$('product').value.trim()||prior?.autoName===$('product').value){
    $('product').value=cleanText(name,72)||'3D baskı';
  }
  const autoName=$('product').value===cleanText(name,72)?$('product').value:null;
  modelState={data,options:p,thumbnail,autoName};
  modelRecord={format:data.format,label,cc:r.cc};
  photoData=photoMeta=null;usingSampleName=false;method='model';dirty=true;
  priceMode=p.rateMode;profile={density:p.density,speed:p.speed};
  $('material').value=p.material;$('price').value=tr(p.price);
  $('grams').value=tr(r.weight);$('hours').value=Math.floor(r.time/60);$('minutes').value=r.time%60;
  setMode('model');closeDialog();refresh();
  $('printInfo').scrollIntoView({behavior:'smooth',block:'nearest'});
  notify('Model aktarıldı · '+tr(r.weight)+' g · '+duration(r.time));
}


// STL / 3MF / ZIP yükleme için ağ erişimi gerekmez. Birincil ve yedek yol aynı ayrıştırıcıyı çalıştırır.
let meshDirectEngine=null,threadUnavailable=false;
const cancelMeshMessage='İşlem iptal edildi.';
function meshThreadEntry(){
  const engine=makeMeshEngine();
  self.onmessage=async({data})=>{
    let input=data.bytes;
    if(input instanceof Blob){
      try{input=await input.arrayBuffer()}catch{self.postMessage({retry:true});return}
    }
    const reply=engine.read(input,data.format);
    const transfer=[];
    if(reply.result)for(const part of reply.result.parts)for(const solid of part.solids)transfer.push(solid.tri.buffer);
    self.postMessage(reply,transfer);
  };
  self.postMessage({ready:true});
}
function modelWorker(bytes,format,signal){
  return new Promise((resolve,reject)=>{
    let thread=null,url=null,timer=0,settled=false,direct=false,started=false;
    function release(){
      clearTimeout(timer);
      if(thread){
        thread.onmessage=thread.onerror=thread.onmessageerror=null;
        try{thread.terminate()}catch{}
        thread=null;
      }
      if(url){try{URL.revokeObjectURL(url)}catch{}url=null}
    }
    function finish(reply){
      if(settled)return;
      settled=true;release();signal?.removeEventListener('abort',abort);
      if(reply.error)reject(new Error(reply.error));else resolve(reply.result);
    }
    function abort(){finish({error:cancelMeshMessage})}
    function useDirect(){
      if(settled||direct)return;
      direct=true;threadUnavailable=true;release();
      // İlk çizim ve varsa iptal olayı için tarayıcıya sıra ver.
      timer=setTimeout(async()=>{
        if(settled||signal?.aborted)return abort();
        try{
          if(!meshDirectEngine)meshDirectEngine=makeMeshEngine();
          const input=bytes instanceof Blob?await readModelFile(bytes,signal||new AbortController().signal):bytes;
          if(!settled)finish(meshDirectEngine.read(input,format));
        }catch{
          finish({error:'Model bu tarayıcıda okunamadı. Dosyayı cihazınıza indirip güncel bir tarayıcıyla açın.'});
        }
      },20);
    }
    if(signal?.aborted)return abort();
    signal?.addEventListener('abort',abort,{once:true});
    try{
      if(threadUnavailable||typeof Worker!=='function'||typeof URL.createObjectURL!=='function')return useDirect();
      const code=["'use strict';\n",makeMeshEngine.toString(),'\n(',meshThreadEntry.toString(),')();'];
      url=URL.createObjectURL(new Blob(code,{type:'text/javascript'}));
      thread=new Worker(url);
      timer=setTimeout(useDirect,2800);
      thread.onerror=event=>{event.preventDefault?.();useDirect()};
      thread.onmessageerror=useDirect;
      thread.onmessage=({data})=>{
        if(settled||direct)return;
        if(data?.ready&&!started){
          started=true;clearTimeout(timer);
          // Blob işçide okunur. Ana sekmede ikinci bir büyük tampon oluşturulmaz.
          try{thread.postMessage({bytes,format})}catch{useDirect()}
        }else if(data?.result?.parts?.length||typeof data?.error==='string')finish(data);
        else useDirect();
      };
    }catch{useDirect()}
  });
}
async function readModelFile(file,signal){
  const unreadable='Dosya okunamadı. Dosyayı cihazınıza kaydedip Dosyalar veya İndirilenler klasöründen tekrar seçin.';
  if(signal.aborted)throw Error(cancelMeshMessage);
  if(typeof file.arrayBuffer==='function'){
    try{
      const bytes=await file.arrayBuffer();
      if(bytes.byteLength===file.size)return bytes;
    }catch{/* Bazı mobil dosya sağlayıcılarında FileReader çalışır. */}
  }
  if(signal.aborted)throw Error(cancelMeshMessage);
  if(typeof FileReader!=='function')throw Error(unreadable);
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    const abort=()=>reader.abort();
    const clear=()=>signal.removeEventListener('abort',abort);
    signal.addEventListener('abort',abort,{once:true});
    reader.onload=()=>{
      clear();
      if(reader.result?.byteLength===file.size)resolve(reader.result);
      else reject(Error(unreadable));
    };
    reader.onerror=()=>{clear();reject(Error(unreadable))};
    reader.onabort=()=>{clear();reject(Error(cancelMeshMessage))};
    try{reader.readAsArrayBuffer(file)}catch{clear();reject(Error(unreadable))}
  });
}

function makeMeshEngine(){
var TSReader=(()=>{var $e=Object.create;var et=Object.defineProperty;var Ue=Object.getOwnPropertyDescriptor;var Xe=Object.getOwnPropertyNames;var qe=Object.getPrototypeOf,We=Object.prototype.hasOwnProperty;var it=(e,t)=>()=>(t||e((t={exports:{}}).exports,t),t.exports),Ve=(e,t)=>{for(var i in t)et(e,i,{get:t[i],enumerable:!0})},jt=(e,t,i,s)=>{if(t&&typeof t=="object"||typeof t=="function")for(let n of Xe(t))!We.call(e,n)&&n!==i&&et(e,n,{get:()=>t[n],enumerable:!(s=Ue(t,n))||s.enumerable});return e};var Ge=(e,t,i)=>(i=e!=null?$e(qe(e)):{},jt(t||!e||!e.__esModule?et(i,"default",{value:e,enumerable:!0}):i,e)),Ze=e=>jt(et({},"__esModule",{value:!0}),e);var Yt=it(f=>{"use strict";Object.defineProperty(f,"__esModule",{value:!0});f.CHAR=`	
\r -\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}`;f.S=` 	\r
`;f.NAME_START_CHAR=":A-Z_a-z\xC0-\xD6\xD8-\xF6\xF8-\u02FF\u0370-\u037D\u037F-\u1FFF\u200C\u200D\u2070-\u218F\u2C00-\u2FEF\u3001-\uD7FF\uF900-\uFDCF\uFDF0-\uFFFD\u{10000}-\u{EFFFF}";f.NAME_CHAR="-"+f.NAME_START_CHAR+".0-9\xB7\u0300-\u036F\u203F-\u2040";f.CHAR_RE=new RegExp("^["+f.CHAR+"]$","u");f.S_RE=new RegExp("^["+f.S+"]+$","u");f.NAME_START_CHAR_RE=new RegExp("^["+f.NAME_START_CHAR+"]$","u");f.NAME_CHAR_RE=new RegExp("^["+f.NAME_CHAR+"]$","u");f.NAME_RE=new RegExp("^["+f.NAME_START_CHAR+"]["+f.NAME_CHAR+"]*$","u");f.NMTOKEN_RE=new RegExp("^["+f.NAME_CHAR+"]+$","u");var mt=9,Ct=10,Ft=13,At=32;f.S_LIST=[At,Ct,Ft,mt];function Qe(e){return e>=At&&e<=55295||e===Ct||e===Ft||e===mt||e>=57344&&e<=65533||e>=65536&&e<=1114111}f.isChar=Qe;function je(e){return e===At||e===Ct||e===Ft||e===mt}f.isS=je;function Kt(e){return e>=65&&e<=90||e>=97&&e<=122||e===58||e===95||e===8204||e===8205||e>=192&&e<=214||e>=216&&e<=246||e>=248&&e<=767||e>=880&&e<=893||e>=895&&e<=8191||e>=8304&&e<=8591||e>=11264&&e<=12271||e>=12289&&e<=55295||e>=63744&&e<=64975||e>=65008&&e<=65533||e>=65536&&e<=983039}f.isNameStartChar=Kt;function Ke(e){return Kt(e)||e>=48&&e<=57||e===45||e===46||e===183||e>=768&&e<=879||e>=8255&&e<=8256}f.isNameChar=Ke});var ne=it(l=>{"use strict";Object.defineProperty(l,"__esModule",{value:!0});l.CHAR="-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}";l.RESTRICTED_CHAR="-\b\v\f-\x7F-\x84\x86-\x9F";l.S=` 	\r
`;l.NAME_START_CHAR=":A-Z_a-z\xC0-\xD6\xD8-\xF6\xF8-\u02FF\u0370-\u037D\u037F-\u1FFF\u200C\u200D\u2070-\u218F\u2C00-\u2FEF\u3001-\uD7FF\uF900-\uFDCF\uFDF0-\uFFFD\u{10000}-\u{EFFFF}";l.NAME_CHAR="-"+l.NAME_START_CHAR+".0-9\xB7\u0300-\u036F\u203F-\u2040";l.CHAR_RE=new RegExp("^["+l.CHAR+"]$","u");l.RESTRICTED_CHAR_RE=new RegExp("^["+l.RESTRICTED_CHAR+"]$","u");l.S_RE=new RegExp("^["+l.S+"]+$","u");l.NAME_START_CHAR_RE=new RegExp("^["+l.NAME_START_CHAR+"]$","u");l.NAME_CHAR_RE=new RegExp("^["+l.NAME_CHAR+"]$","u");l.NAME_RE=new RegExp("^["+l.NAME_START_CHAR+"]["+l.NAME_CHAR+"]*$","u");l.NMTOKEN_RE=new RegExp("^["+l.NAME_CHAR+"]+$","u");var Jt=9,te=10,ee=13,ie=32;l.S_LIST=[ie,te,ee,Jt];function Ye(e){return e>=1&&e<=55295||e>=57344&&e<=65533||e>=65536&&e<=1114111}l.isChar=Ye;function Je(e){return e>=1&&e<=8||e===11||e===12||e>=14&&e<=31||e>=127&&e<=132||e>=134&&e<=159}l.isRestrictedChar=Je;function ti(e){return e===9||e===10||e===13||e>31&&e<127||e===133||e>159&&e<=55295||e>=57344&&e<=65533||e>=65536&&e<=1114111}l.isCharAndNotRestricted=ti;function ei(e){return e===ie||e===te||e===ee||e===Jt}l.isS=ei;function se(e){return e>=65&&e<=90||e>=97&&e<=122||e===58||e===95||e===8204||e===8205||e>=192&&e<=214||e>=216&&e<=246||e>=248&&e<=767||e>=880&&e<=893||e>=895&&e<=8191||e>=8304&&e<=8591||e>=11264&&e<=12271||e>=12289&&e<=55295||e>=63744&&e<=64975||e>=65008&&e<=65533||e>=65536&&e<=983039}l.isNameStartChar=se;function ii(e){return se(e)||e>=48&&e<=57||e===45||e===46||e===183||e>=768&&e<=879||e>=8255&&e<=8256}l.isNameChar=ii});var ae=it(m=>{"use strict";Object.defineProperty(m,"__esModule",{value:!0});m.NC_NAME_START_CHAR="A-Z_a-z\xC0-\xD6\xD8-\xF6\xF8-\u02FF\u0370-\u037D\u037F-\u1FFF\u200C-\u200D\u2070-\u218F\u2C00-\u2FEF\u3001-\uD7FF\uF900-\uFDCF\uFDF0-\uFFFD\u{10000}-\u{EFFFF}";m.NC_NAME_CHAR="-"+m.NC_NAME_START_CHAR+".0-9\xB7\u0300-\u036F\u203F-\u2040";m.NC_NAME_START_CHAR_RE=new RegExp("^["+m.NC_NAME_START_CHAR+"]$","u");m.NC_NAME_CHAR_RE=new RegExp("^["+m.NC_NAME_CHAR+"]$","u");m.NC_NAME_RE=new RegExp("^["+m.NC_NAME_START_CHAR+"]["+m.NC_NAME_CHAR+"]*$","u");function re(e){return e>=65&&e<=90||e===95||e>=97&&e<=122||e>=192&&e<=214||e>=216&&e<=246||e>=248&&e<=767||e>=880&&e<=893||e>=895&&e<=8191||e>=8204&&e<=8205||e>=8304&&e<=8591||e>=11264&&e<=12271||e>=12289&&e<=55295||e>=63744&&e<=64975||e>=65008&&e<=65533||e>=65536&&e<=983039}m.isNCNameStartChar=re;function si(e){return re(e)||e===45||e===46||e>=48&&e<=57||e===183||e>=768&&e<=879||e>=8255&&e<=8256}m.isNCNameChar=si});var Se=it($=>{"use strict";Object.defineProperty($,"__esModule",{value:!0});$.SaxesParser=$.EVENTS=void 0;var U=Yt(),ni=ne(),kt=ae(),C=U.isS,ri=U.isChar,Z=U.isNameStartChar,oe=U.isNameChar,Ae=U.S_LIST,ai=U.NAME_RE,oi=ni.isChar,hi=kt.isNCNameStartChar,li=kt.isNCNameChar,ui=kt.NC_NAME_RE,ht="http://www.w3.org/XML/1998/namespace",H="http://www.w3.org/2000/xmlns/",fi={__proto__:null,xml:ht,xmlns:H},ci={__proto__:null,amp:"&",gt:">",lt:"<",quot:'"',apos:"'"},c=-1,S=-2,he=0,vi=1,Dt=2,pi=3,O=4,xi=5,gi=6,di=7,Et=8,mi=9,Ci=10,Fi=11,Ai=12,d=13,st=14,Tt=15,Di=16,wt=17,Ei=18,Ti=19,St=20,wi=21,Si=22,Ni=23,le=24,Nt=25,nt=26,ue=27,yi=28,_i=29,fe=30,Ri=31,Mi=32,I=33,bi=34,yt=35,Q=36,_t=37,Ii=38,ce=39,ve=40,Li=41,pe=42,ki=43,Pi=44,Rt=9,E=10,Mt=13,xe=32,ge=33,De=34,j=38,Ee=39,rt=45,at=47,Oi=59,R=60,z=61,p=62,x=63,Te=91,B=93,de=133,me=8232,ot=e=>e===De||e===Ee,we=[De,Ee],zi=[...we,Te,p],Bi=[...we,R,B],Hi=[z,x,...Ae],$i=[...Ae,p,j,R];function It(e,t,i){switch(t){case"xml":i!==ht&&e.fail(`xml prefix must be bound to ${ht}.`);break;case"xmlns":i!==H&&e.fail(`xmlns prefix must be bound to ${H}.`);break;default:}switch(i){case H:e.fail(t===""?`the default namespace may not be set to ${i}.`:`may not assign a prefix (even "xmlns") to the URI ${H}.`);break;case ht:switch(t){case"xml":break;case"":e.fail(`the default namespace may not be set to ${i}.`);break;default:e.fail("may not assign the xml namespace to another prefix.")}break;default:}}function Ui(e,t){for(let i of Object.keys(t))It(e,i,t[i])}var Xi=e=>ui.test(e),qi=e=>ai.test(e),L=0,Ce=1,bt=2;$.EVENTS=["xmldecl","text","processinginstruction","doctype","comment","opentagstart","attribute","opentag","closetag","cdata","error","end","ready"];var Fe={xmldecl:"xmldeclHandler",text:"textHandler",processinginstruction:"piHandler",doctype:"doctypeHandler",comment:"commentHandler",opentagstart:"openTagStartHandler",attribute:"attributeHandler",opentag:"openTagHandler",closetag:"closeTagHandler",cdata:"cdataHandler",error:"errorHandler",end:"endHandler",ready:"readyHandler"},Lt=class{constructor(t){this.opt=t!=null?t:{},this.fragmentOpt=!!this.opt.fragment;let i=this.xmlnsOpt=!!this.opt.xmlns;if(this.trackPosition=this.opt.position!==!1,this.fileName=this.opt.fileName,i){this.nameStartCheck=hi,this.nameCheck=li,this.isName=Xi,this.processAttribs=this.processAttribsNS,this.pushAttrib=this.pushAttribNS,this.ns=Object.assign({__proto__:null},fi);let s=this.opt.additionalNamespaces;s!=null&&(Ui(this,s),Object.assign(this.ns,s))}else this.nameStartCheck=Z,this.nameCheck=oe,this.isName=qi,this.processAttribs=this.processAttribsPlain,this.pushAttrib=this.pushAttribPlain;this.stateTable=[this.sBegin,this.sBeginWhitespace,this.sDoctype,this.sDoctypeQuote,this.sDTD,this.sDTDQuoted,this.sDTDOpenWaka,this.sDTDOpenWakaBang,this.sDTDComment,this.sDTDCommentEnding,this.sDTDCommentEnded,this.sDTDPI,this.sDTDPIEnding,this.sText,this.sEntity,this.sOpenWaka,this.sOpenWakaBang,this.sComment,this.sCommentEnding,this.sCommentEnded,this.sCData,this.sCDataEnding,this.sCDataEnding2,this.sPIFirstChar,this.sPIRest,this.sPIBody,this.sPIEnding,this.sXMLDeclNameStart,this.sXMLDeclName,this.sXMLDeclEq,this.sXMLDeclValueStart,this.sXMLDeclValue,this.sXMLDeclSeparator,this.sXMLDeclEnding,this.sOpenTag,this.sOpenTagSlash,this.sAttrib,this.sAttribName,this.sAttribNameSawWhite,this.sAttribValue,this.sAttribValueQuoted,this.sAttribValueClosed,this.sAttribValueUnquoted,this.sCloseTag,this.sCloseTagSawWhite],this._init()}get closed(){return this._closed}_init(){var t;this.openWakaBang="",this.text="",this.name="",this.piTarget="",this.entity="",this.q=null,this.tags=[],this.tag=null,this.topNS=null,this.chunk="",this.chunkPosition=0,this.i=0,this.prevI=0,this.carriedFromPrevious=void 0,this.forbiddenState=L,this.attribList=[];let{fragmentOpt:i}=this;this.state=i?d:he,this.reportedTextBeforeRoot=this.reportedTextAfterRoot=this.closedRoot=this.sawRoot=i,this.xmlDeclPossible=!i,this.xmlDeclExpects=["version"],this.entityReturnState=void 0;let{defaultXMLVersion:s}=this.opt;if(s===void 0){if(this.opt.forceXMLVersion===!0)throw new Error("forceXMLVersion set but defaultXMLVersion is not set");s="1.0"}this.setXMLVersion(s),this.positionAtNewLine=0,this.doctype=!1,this._closed=!1,this.xmlDecl={version:void 0,encoding:void 0,standalone:void 0},this.line=1,this.column=0,this.ENTITIES=Object.create(ci),(t=this.readyHandler)===null||t===void 0||t.call(this)}get position(){return this.chunkPosition+this.i}get columnIndex(){return this.position-this.positionAtNewLine}on(t,i){this[Fe[t]]=i}off(t){this[Fe[t]]=void 0}makeError(t){var i;let s=(i=this.fileName)!==null&&i!==void 0?i:"";return this.trackPosition&&(s.length>0&&(s+=":"),s+=`${this.line}:${this.column}`),s.length>0&&(s+=": "),new Error(s+t)}fail(t){let i=this.makeError(t),s=this.errorHandler;if(s===void 0)throw i;return s(i),this}write(t){if(this.closed)return this.fail("cannot write after close; assign an onready handler.");let i=!1;t===null?(i=!0,t=""):typeof t=="object"&&(t=t.toString()),this.carriedFromPrevious!==void 0&&(t=`${this.carriedFromPrevious}${t}`,this.carriedFromPrevious=void 0);let s=t.length,n=t.charCodeAt(s-1);!i&&(n===Mt||n>=55296&&n<=56319)&&(this.carriedFromPrevious=t[s-1],s--,t=t.slice(0,s));let{stateTable:r}=this;for(this.chunk=t,this.i=0;this.i<s;)r[this.state].call(this);return this.chunkPosition+=s,i?this.end():this}close(){return this.write(null)}getCode10(){let{chunk:t,i}=this;if(this.prevI=i,this.i=i+1,i>=t.length)return c;let s=t.charCodeAt(i);if(this.column++,s<55296){if(s>=xe||s===Rt)return s;switch(s){case E:return this.line++,this.column=0,this.positionAtNewLine=this.position,E;case Mt:return t.charCodeAt(i+1)===E&&(this.i=i+2),this.line++,this.column=0,this.positionAtNewLine=this.position,S;default:return this.fail("disallowed character."),s}}if(s>56319)return s>=57344&&s<=65533||this.fail("disallowed character."),s;let n=65536+(s-55296)*1024+(t.charCodeAt(i+1)-56320);return this.i=i+2,n>1114111&&this.fail("disallowed character."),n}getCode11(){let{chunk:t,i}=this;if(this.prevI=i,this.i=i+1,i>=t.length)return c;let s=t.charCodeAt(i);if(this.column++,s<55296){if(s>31&&s<127||s>159&&s!==me||s===Rt)return s;switch(s){case E:return this.line++,this.column=0,this.positionAtNewLine=this.position,E;case Mt:{let r=t.charCodeAt(i+1);(r===E||r===de)&&(this.i=i+2)}case de:case me:return this.line++,this.column=0,this.positionAtNewLine=this.position,S;default:return this.fail("disallowed character."),s}}if(s>56319)return s>=57344&&s<=65533||this.fail("disallowed character."),s;let n=65536+(s-55296)*1024+(t.charCodeAt(i+1)-56320);return this.i=i+2,n>1114111&&this.fail("disallowed character."),n}getCodeNorm(){let t=this.getCode();return t===S?E:t}unget(){this.i=this.prevI,this.column--}captureTo(t){let{i}=this,{chunk:s}=this;for(;;){let n=this.getCode(),r=n===S,o=r?E:n;if(o===c||t.includes(o))return this.text+=s.slice(i,this.prevI),o;r&&(this.text+=`${s.slice(i,this.prevI)}
`,i=this.i)}}captureToChar(t){let{i}=this,{chunk:s}=this;for(;;){let n=this.getCode();switch(n){case S:this.text+=`${s.slice(i,this.prevI)}
`,i=this.i,n=E;break;case c:return this.text+=s.slice(i),!1;default:}if(n===t)return this.text+=s.slice(i,this.prevI),!0}}captureNameChars(){let{chunk:t,i}=this;for(;;){let s=this.getCode();if(s===c)return this.name+=t.slice(i),c;if(!oe(s))return this.name+=t.slice(i,this.prevI),s===S?E:s}}skipSpaces(){for(;;){let t=this.getCodeNorm();if(t===c||!C(t))return t}}setXMLVersion(t){this.currentXMLVersion=t,t==="1.0"?(this.isChar=ri,this.getCode=this.getCode10):(this.isChar=oi,this.getCode=this.getCode11)}sBegin(){this.chunk.charCodeAt(0)===65279&&(this.i++,this.column++),this.state=vi}sBeginWhitespace(){let t=this.i,i=this.skipSpaces();switch(this.prevI!==t&&(this.xmlDeclPossible=!1),i){case R:if(this.state=Tt,this.text.length!==0)throw new Error("no-empty text at start");break;case c:break;default:this.unget(),this.state=d,this.xmlDeclPossible=!1}}sDoctype(){var t;let i=this.captureTo(zi);switch(i){case p:{(t=this.doctypeHandler)===null||t===void 0||t.call(this,this.text),this.text="",this.state=d,this.doctype=!0;break}case c:break;default:this.text+=String.fromCodePoint(i),i===Te?this.state=O:ot(i)&&(this.state=pi,this.q=i)}}sDoctypeQuote(){let t=this.q;this.captureToChar(t)&&(this.text+=String.fromCodePoint(t),this.q=null,this.state=Dt)}sDTD(){let t=this.captureTo(Bi);t!==c&&(this.text+=String.fromCodePoint(t),t===B?this.state=Dt:t===R?this.state=gi:ot(t)&&(this.state=xi,this.q=t))}sDTDQuoted(){let t=this.q;this.captureToChar(t)&&(this.text+=String.fromCodePoint(t),this.state=O,this.q=null)}sDTDOpenWaka(){let t=this.getCodeNorm();switch(this.text+=String.fromCodePoint(t),t){case ge:this.state=di,this.openWakaBang="";break;case x:this.state=Fi;break;default:this.state=O}}sDTDOpenWakaBang(){let t=String.fromCodePoint(this.getCodeNorm()),i=this.openWakaBang+=t;this.text+=t,i!=="-"&&(this.state=i==="--"?Et:O,this.openWakaBang="")}sDTDComment(){this.captureToChar(rt)&&(this.text+="-",this.state=mi)}sDTDCommentEnding(){let t=this.getCodeNorm();this.text+=String.fromCodePoint(t),this.state=t===rt?Ci:Et}sDTDCommentEnded(){let t=this.getCodeNorm();this.text+=String.fromCodePoint(t),t===p?this.state=O:(this.fail("malformed comment."),this.state=Et)}sDTDPI(){this.captureToChar(x)&&(this.text+="?",this.state=Ai)}sDTDPIEnding(){let t=this.getCodeNorm();this.text+=String.fromCodePoint(t),t===p&&(this.state=O)}sText(){this.tags.length!==0?this.handleTextInRoot():this.handleTextOutsideRoot()}sEntity(){let{i:t}=this,{chunk:i}=this;t:for(;;)switch(this.getCode()){case S:this.entity+=`${i.slice(t,this.prevI)}
`,t=this.i;break;case Oi:{let{entityReturnState:s}=this,n=this.entity+i.slice(t,this.prevI);this.state=s;let r;n===""?(this.fail("empty entity name."),r="&;"):(r=this.parseEntity(n),this.entity=""),(s!==d||this.textHandler!==void 0)&&(this.text+=r);break t}case c:this.entity+=i.slice(t);break t;default:}}sOpenWaka(){let t=this.getCode();if(Z(t))this.state=bi,this.unget(),this.xmlDeclPossible=!1;else switch(t){case at:this.state=ki,this.xmlDeclPossible=!1;break;case ge:this.state=Di,this.openWakaBang="",this.xmlDeclPossible=!1;break;case x:this.state=Ni;break;default:this.fail("disallowed character in tag name"),this.state=d,this.xmlDeclPossible=!1}}sOpenWakaBang(){switch(this.openWakaBang+=String.fromCodePoint(this.getCodeNorm()),this.openWakaBang){case"[CDATA[":!this.sawRoot&&!this.reportedTextBeforeRoot&&(this.fail("text data outside of root node."),this.reportedTextBeforeRoot=!0),this.closedRoot&&!this.reportedTextAfterRoot&&(this.fail("text data outside of root node."),this.reportedTextAfterRoot=!0),this.state=St,this.openWakaBang="";break;case"--":this.state=wt,this.openWakaBang="";break;case"DOCTYPE":this.state=Dt,(this.doctype||this.sawRoot)&&this.fail("inappropriately located doctype declaration."),this.openWakaBang="";break;default:this.openWakaBang.length>=7&&this.fail("incorrect syntax.")}}sComment(){this.captureToChar(rt)&&(this.state=Ei)}sCommentEnding(){var t;let i=this.getCodeNorm();i===rt?(this.state=Ti,(t=this.commentHandler)===null||t===void 0||t.call(this,this.text),this.text=""):(this.text+=`-${String.fromCodePoint(i)}`,this.state=wt)}sCommentEnded(){let t=this.getCodeNorm();t!==p?(this.fail("malformed comment."),this.text+=`--${String.fromCodePoint(t)}`,this.state=wt):this.state=d}sCData(){this.captureToChar(B)&&(this.state=wi)}sCDataEnding(){let t=this.getCodeNorm();t===B?this.state=Si:(this.text+=`]${String.fromCodePoint(t)}`,this.state=St)}sCDataEnding2(){var t;let i=this.getCodeNorm();switch(i){case p:{(t=this.cdataHandler)===null||t===void 0||t.call(this,this.text),this.text="",this.state=d;break}case B:this.text+="]";break;default:this.text+=`]]${String.fromCodePoint(i)}`,this.state=St}}sPIFirstChar(){let t=this.getCodeNorm();this.nameStartCheck(t)?(this.piTarget+=String.fromCodePoint(t),this.state=le):t===x||C(t)?(this.fail("processing instruction without a target."),this.state=t===x?nt:Nt):(this.fail("disallowed character in processing instruction name."),this.piTarget+=String.fromCodePoint(t),this.state=le)}sPIRest(){let{chunk:t,i}=this;for(;;){let s=this.getCodeNorm();if(s===c){this.piTarget+=t.slice(i);return}if(!this.nameCheck(s)){this.piTarget+=t.slice(i,this.prevI);let n=s===x;n||C(s)?this.piTarget==="xml"?(this.xmlDeclPossible||this.fail("an XML declaration must be at the start of the document."),this.state=n?I:ue):this.state=n?nt:Nt:(this.fail("disallowed character in processing instruction name."),this.piTarget+=String.fromCodePoint(s));break}}}sPIBody(){if(this.text.length===0){let t=this.getCodeNorm();t===x?this.state=nt:C(t)||(this.text=String.fromCodePoint(t))}else this.captureToChar(x)&&(this.state=nt)}sPIEnding(){var t;let i=this.getCodeNorm();if(i===p){let{piTarget:s}=this;s.toLowerCase()==="xml"&&this.fail("the XML declaration must appear at the start of the document."),(t=this.piHandler)===null||t===void 0||t.call(this,{target:s,body:this.text}),this.piTarget=this.text="",this.state=d}else i===x?this.text+="?":(this.text+=`?${String.fromCodePoint(i)}`,this.state=Nt);this.xmlDeclPossible=!1}sXMLDeclNameStart(){let t=this.skipSpaces();if(t===x){this.state=I;return}t!==c&&(this.state=yi,this.name=String.fromCodePoint(t))}sXMLDeclName(){let t=this.captureTo(Hi);if(t===x){this.state=I,this.name+=this.text,this.text="",this.fail("XML declaration is incomplete.");return}if(C(t)||t===z){if(this.name+=this.text,this.text="",!this.xmlDeclExpects.includes(this.name))switch(this.name.length){case 0:this.fail("did not expect any more name/value pairs.");break;case 1:this.fail(`expected the name ${this.xmlDeclExpects[0]}.`);break;default:this.fail(`expected one of ${this.xmlDeclExpects.join(", ")}`)}this.state=t===z?fe:_i}}sXMLDeclEq(){let t=this.getCodeNorm();if(t===x){this.state=I,this.fail("XML declaration is incomplete.");return}C(t)||(t!==z&&this.fail("value required."),this.state=fe)}sXMLDeclValueStart(){let t=this.getCodeNorm();if(t===x){this.state=I,this.fail("XML declaration is incomplete.");return}C(t)||(ot(t)?this.q=t:(this.fail("value must be quoted."),this.q=xe),this.state=Ri)}sXMLDeclValue(){let t=this.captureTo([this.q,x]);if(t===x){this.state=I,this.text="",this.fail("XML declaration is incomplete.");return}if(t===c)return;let i=this.text;switch(this.text="",this.name){case"version":{this.xmlDeclExpects=["encoding","standalone"];let s=i;this.xmlDecl.version=s,/^1\.[0-9]+$/.test(s)?this.opt.forceXMLVersion||this.setXMLVersion(s):this.fail("version number must match /^1\\.[0-9]+$/.");break}case"encoding":/^[A-Za-z][A-Za-z0-9._-]*$/.test(i)||this.fail("encoding value must match /^[A-Za-z0-9][A-Za-z0-9._-]*$/."),this.xmlDeclExpects=["standalone"],this.xmlDecl.encoding=i;break;case"standalone":i!=="yes"&&i!=="no"&&this.fail('standalone value must match "yes" or "no".'),this.xmlDeclExpects=[],this.xmlDecl.standalone=i;break;default:}this.name="",this.state=Mi}sXMLDeclSeparator(){let t=this.getCodeNorm();if(t===x){this.state=I;return}C(t)||(this.fail("whitespace required."),this.unget()),this.state=ue}sXMLDeclEnding(){var t;this.getCodeNorm()===p?(this.piTarget!=="xml"?this.fail("processing instructions are not allowed before root."):this.name!=="version"&&this.xmlDeclExpects.includes("version")&&this.fail("XML declaration must contain a version."),(t=this.xmldeclHandler)===null||t===void 0||t.call(this,this.xmlDecl),this.name="",this.piTarget=this.text="",this.state=d):this.fail("The character ? is disallowed anywhere in XML declarations."),this.xmlDeclPossible=!1}sOpenTag(){var t;let i=this.captureNameChars();if(i===c)return;let s=this.tag={name:this.name,attributes:Object.create(null)};switch(this.name="",this.xmlnsOpt&&(this.topNS=s.ns=Object.create(null)),(t=this.openTagStartHandler)===null||t===void 0||t.call(this,s),this.sawRoot=!0,!this.fragmentOpt&&this.closedRoot&&this.fail("documents may contain only one root."),i){case p:this.openTag();break;case at:this.state=yt;break;default:C(i)||this.fail("disallowed character in tag name."),this.state=Q}}sOpenTagSlash(){this.getCode()===p?this.openSelfClosingTag():(this.fail("forward-slash in opening tag not followed by >."),this.state=Q)}sAttrib(){let t=this.skipSpaces();t!==c&&(Z(t)?(this.unget(),this.state=_t):t===p?this.openTag():t===at?this.state=yt:this.fail("disallowed character in attribute name."))}sAttribName(){let t=this.captureNameChars();t===z?this.state=ce:C(t)?this.state=Ii:t===p?(this.fail("attribute without value."),this.pushAttrib(this.name,this.name),this.name=this.text="",this.openTag()):t!==c&&this.fail("disallowed character in attribute name.")}sAttribNameSawWhite(){let t=this.skipSpaces();switch(t){case c:return;case z:this.state=ce;break;default:this.fail("attribute without value."),this.text="",this.name="",t===p?this.openTag():Z(t)?(this.unget(),this.state=_t):(this.fail("disallowed character in attribute name."),this.state=Q)}}sAttribValue(){let t=this.getCodeNorm();ot(t)?(this.q=t,this.state=ve):C(t)||(this.fail("unquoted attribute value."),this.state=pe,this.unget())}sAttribValueQuoted(){let{q:t,chunk:i}=this,{i:s}=this;for(;;)switch(this.getCode()){case t:this.pushAttrib(this.name,this.text+i.slice(s,this.prevI)),this.name=this.text="",this.q=null,this.state=Li;return;case j:this.text+=i.slice(s,this.prevI),this.state=st,this.entityReturnState=ve;return;case E:case S:case Rt:this.text+=`${i.slice(s,this.prevI)} `,s=this.i;break;case R:this.text+=i.slice(s,this.prevI),this.fail("disallowed character.");return;case c:this.text+=i.slice(s);return;default:}}sAttribValueClosed(){let t=this.getCodeNorm();C(t)?this.state=Q:t===p?this.openTag():t===at?this.state=yt:Z(t)?(this.fail("no whitespace between attributes."),this.unget(),this.state=_t):this.fail("disallowed character in attribute name.")}sAttribValueUnquoted(){let t=this.captureTo($i);switch(t){case j:this.state=st,this.entityReturnState=pe;break;case R:this.fail("disallowed character.");break;case c:break;default:this.text.includes("]]>")&&this.fail('the string "]]>" is disallowed in char data.'),this.pushAttrib(this.name,this.text),this.name=this.text="",t===p?this.openTag():this.state=Q}}sCloseTag(){let t=this.captureNameChars();t===p?this.closeTag():C(t)?this.state=Pi:t!==c&&this.fail("disallowed character in closing tag.")}sCloseTagSawWhite(){switch(this.skipSpaces()){case p:this.closeTag();break;case c:break;default:this.fail("disallowed character in closing tag.")}}handleTextInRoot(){let{i:t,forbiddenState:i}=this,{chunk:s,textHandler:n}=this;t:for(;;)switch(this.getCode()){case R:{if(this.state=Tt,n!==void 0){let{text:r}=this,o=s.slice(t,this.prevI);r.length!==0?(n(r+o),this.text=""):o.length!==0&&n(o)}i=L;break t}case j:this.state=st,this.entityReturnState=d,n!==void 0&&(this.text+=s.slice(t,this.prevI)),i=L;break t;case B:switch(i){case L:i=Ce;break;case Ce:i=bt;break;case bt:break;default:throw new Error("impossible state")}break;case p:i===bt&&this.fail('the string "]]>" is disallowed in char data.'),i=L;break;case S:n!==void 0&&(this.text+=`${s.slice(t,this.prevI)}
`),t=this.i,i=L;break;case c:n!==void 0&&(this.text+=s.slice(t));break t;default:i=L}this.forbiddenState=i}handleTextOutsideRoot(){let{i:t}=this,{chunk:i,textHandler:s}=this,n=!1;t:for(;;){let r=this.getCode();switch(r){case R:{if(this.state=Tt,s!==void 0){let{text:o}=this,u=i.slice(t,this.prevI);o.length!==0?(s(o+u),this.text=""):u.length!==0&&s(u)}break t}case j:this.state=st,this.entityReturnState=d,s!==void 0&&(this.text+=i.slice(t,this.prevI)),n=!0;break t;case S:s!==void 0&&(this.text+=`${i.slice(t,this.prevI)}
`),t=this.i;break;case c:s!==void 0&&(this.text+=i.slice(t));break t;default:C(r)||(n=!0)}}n&&(!this.sawRoot&&!this.reportedTextBeforeRoot&&(this.fail("text data outside of root node."),this.reportedTextBeforeRoot=!0),this.closedRoot&&!this.reportedTextAfterRoot&&(this.fail("text data outside of root node."),this.reportedTextAfterRoot=!0))}pushAttribNS(t,i){var s;let{prefix:n,local:r}=this.qname(t),o={name:t,prefix:n,local:r,value:i};if(this.attribList.push(o),(s=this.attributeHandler)===null||s===void 0||s.call(this,o),n==="xmlns"){let u=i.trim();this.currentXMLVersion==="1.0"&&u===""&&this.fail("invalid attempt to undefine prefix in XML 1.0"),this.topNS[r]=u,It(this,r,u)}else if(t==="xmlns"){let u=i.trim();this.topNS[""]=u,It(this,"",u)}}pushAttribPlain(t,i){var s;let n={name:t,value:i};this.attribList.push(n),(s=this.attributeHandler)===null||s===void 0||s.call(this,n)}end(){var t,i;this.sawRoot||this.fail("document must contain a root element.");let{tags:s}=this;for(;s.length>0;){let r=s.pop();this.fail(`unclosed tag: ${r.name}`)}this.state!==he&&this.state!==d&&this.fail("unexpected end.");let{text:n}=this;return n.length!==0&&((t=this.textHandler)===null||t===void 0||t.call(this,n),this.text=""),this._closed=!0,(i=this.endHandler)===null||i===void 0||i.call(this),this._init(),this}resolve(t){var i,s;let n=this.topNS[t];if(n!==void 0)return n;let{tags:r}=this;for(let o=r.length-1;o>=0;o--)if(n=r[o].ns[t],n!==void 0)return n;return n=this.ns[t],n!==void 0?n:(s=(i=this.opt).resolvePrefix)===null||s===void 0?void 0:s.call(i,t)}qname(t){let i=t.indexOf(":");if(i===-1)return{prefix:"",local:t};let s=t.slice(i+1),n=t.slice(0,i);return(n===""||s===""||s.includes(":"))&&this.fail(`malformed name: ${t}.`),{prefix:n,local:s}}processAttribsNS(){var t;let{attribList:i}=this,s=this.tag;{let{prefix:o,local:u}=this.qname(s.name);s.prefix=o,s.local=u;let F=s.uri=(t=this.resolve(o))!==null&&t!==void 0?t:"";o!==""&&(o==="xmlns"&&this.fail('tags may not have "xmlns" as prefix.'),F===""&&(this.fail(`unbound namespace prefix: ${JSON.stringify(o)}.`),s.uri=o))}if(i.length===0)return;let{attributes:n}=s,r=new Set;for(let o of i){let{name:u,prefix:F,local:M}=o,g,a;F===""?(g=u==="xmlns"?H:"",a=u):(g=this.resolve(F),g===void 0&&(this.fail(`unbound namespace prefix: ${JSON.stringify(F)}.`),g=F),a=`{${g}}${M}`),r.has(a)&&this.fail(`duplicate attribute: ${a}.`),r.add(a),o.uri=g,n[u]=o}this.attribList=[]}processAttribsPlain(){let{attribList:t}=this,i=this.tag.attributes;for(let{name:s,value:n}of t)i[s]!==void 0&&this.fail(`duplicate attribute: ${s}.`),i[s]=n;this.attribList=[]}openTag(){var t;this.processAttribs();let{tags:i}=this,s=this.tag;s.isSelfClosing=!1,(t=this.openTagHandler)===null||t===void 0||t.call(this,s),i.push(s),this.state=d,this.name=""}openSelfClosingTag(){var t,i,s;this.processAttribs();let{tags:n}=this,r=this.tag;r.isSelfClosing=!0,(t=this.openTagHandler)===null||t===void 0||t.call(this,r),(i=this.closeTagHandler)===null||i===void 0||i.call(this,r),(this.tag=(s=n[n.length-1])!==null&&s!==void 0?s:null)===null&&(this.closedRoot=!0),this.state=d,this.name=""}closeTag(){let{tags:t,name:i}=this;if(this.state=d,this.name="",i===""){this.fail("weird empty close tag."),this.text+="</>";return}let s=this.closeTagHandler,n=t.length;for(;n-- >0;){let r=this.tag=t.pop();if(this.topNS=r.ns,s==null||s(r),r.name===i)break;this.fail("unexpected close tag.")}n===0?this.closedRoot=!0:n<0&&(this.fail(`unmatched closing tag: ${i}.`),this.text+=`</${i}>`)}parseEntity(t){if(t[0]!=="#"){let s=this.ENTITIES[t];return s!==void 0?s:(this.fail(this.isName(t)?"undefined entity.":"disallowed character in entity name."),`&${t};`)}let i=NaN;return t[1]==="x"&&/^#x[0-9a-f]+$/i.test(t)?i=parseInt(t.slice(2),16):/^#[0-9]+$/.test(t)&&(i=parseInt(t.slice(1),10)),this.isChar(i)?String.fromCodePoint(i):(this.fail("malformed character entity."),`&${t};`)}};$.SaxesParser=Lt});var ns={};Ve(ns,{SaxesParser:()=>ke.SaxesParser,inflateSync:()=>Le});var ke=Ge(Se(),1);var D=Uint8Array,X=Uint16Array,Wi=Int32Array,Ne=new D([0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0,0,0,0]),ye=new D([0,0,0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13,0,0]),Vi=new D([16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15]),_e=function(e,t){for(var i=new X(31),s=0;s<31;++s)i[s]=t+=1<<e[s-1];for(var n=new Wi(i[30]),s=1;s<30;++s)for(var r=i[s];r<i[s+1];++r)n[r]=r-i[s]<<5|s;return{b:i,r:n}},Re=_e(Ne,2),Me=Re.b,Gi=Re.r;Me[28]=258,Gi[258]=28;var be=_e(ye,0),Zi=be.b,us=be.r,zt=new X(32768);for(h=0;h<32768;++h)N=(h&43690)>>1|(h&21845)<<1,N=(N&52428)>>2|(N&13107)<<2,N=(N&61680)>>4|(N&3855)<<4,zt[h]=((N&65280)>>8|(N&255)<<8)>>1;var N,h,K=(function(e,t,i){for(var s=e.length,n=0,r=new X(t);n<s;++n)e[n]&&++r[e[n]-1];var o=new X(t);for(n=1;n<t;++n)o[n]=o[n-1]+r[n-1]<<1;var u;if(i){u=new X(1<<t);var F=15-t;for(n=0;n<s;++n)if(e[n])for(var M=n<<4|e[n],g=t-e[n],a=o[e[n]-1]++<<g,v=a|(1<<g)-1;a<=v;++a)u[zt[a]>>F]=M}else for(u=new X(s),n=0;n<s;++n)e[n]&&(u[n]=zt[o[e[n]-1]++]>>15-e[n]);return u}),Y=new D(288);for(h=0;h<144;++h)Y[h]=8;var h;for(h=144;h<256;++h)Y[h]=9;var h;for(h=256;h<280;++h)Y[h]=7;var h;for(h=280;h<288;++h)Y[h]=8;var h,Ie=new D(32);for(h=0;h<32;++h)Ie[h]=5;var h;var Qi=K(Y,9,1);var ji=K(Ie,5,1),Pt=function(e){for(var t=e[0],i=1;i<e.length;++i)e[i]>t&&(t=e[i]);return t},T=function(e,t,i){var s=t/8|0;return(e[s]|e[s+1]<<8)>>(t&7)&i},Ot=function(e,t){var i=t/8|0;return(e[i]|e[i+1]<<8|e[i+2]<<16)>>(t&7)},Ki=function(e){return(e+7)/8|0},Yi=function(e,t,i){return(t==null||t<0)&&(t=0),(i==null||i>e.length)&&(i=e.length),new D(e.subarray(t,i))};var Ji=["unexpected EOF","invalid block type","invalid length/literal","invalid distance","stream finished","no stream handler",,"no callback","invalid UTF-8 data","extra field too long","date not in range 1980-2099","filename too long","stream finishing","invalid zip data"],y=function(e,t,i){var s=new Error(t||Ji[e]);if(s.code=e,Error.captureStackTrace&&Error.captureStackTrace(s,y),!i)throw s;return s},ts=function(e,t,i,s){var n=e.length,r=s?s.length:0;if(!n||t.f&&!t.l)return i||new D(0);var o=!i,u=o||t.i!=2,F=t.i;o&&(i=new D(n*3));var M=function(Gt){var Zt=i.length;if(Gt>Zt){var Qt=new D(Math.max(Zt*2,Gt));Qt.set(i),i=Qt}},g=t.f||0,a=t.p||0,v=t.b||0,b=t.l,J=t.d,q=t.m,W=t.n,lt=n*8;do{if(!b){g=T(e,a,1);var ut=T(e,a+1,3);if(a+=3,ut)if(ut==1)b=Qi,J=ji,q=9,W=5;else if(ut==2){var vt=T(e,a,31)+257,Bt=T(e,a+10,15)+4,Ht=vt+T(e,a+5,31)+1;a+=14;for(var V=new D(Ht),pt=new D(19),A=0;A<Bt;++A)pt[Vi[A]]=T(e,a+A*3,7);a+=Bt*3;for(var $t=Pt(pt),Pe=(1<<$t)-1,Oe=K(pt,$t,1),A=0;A<Ht;){var Ut=Oe[T(e,a,Pe)];a+=Ut&15;var w=Ut>>4;if(w<16)V[A++]=w;else{var k=0,tt=0;for(w==16?(tt=3+T(e,a,3),a+=2,k=V[A-1]):w==17?(tt=3+T(e,a,7),a+=3):w==18&&(tt=11+T(e,a,127),a+=7);tt--;)V[A++]=k}}var Xt=V.subarray(0,vt),_=V.subarray(vt);q=Pt(Xt),W=Pt(_),b=K(Xt,q,1),J=K(_,W,1)}else y(1);else{var w=Ki(a)+4,ft=e[w-4]|e[w-3]<<8,ct=w+ft;if(ct>n){F&&y(0);break}u&&M(v+ft),i.set(e.subarray(w,ct),v),t.b=v+=ft,t.p=a=ct*8,t.f=g;continue}if(a>lt){F&&y(0);break}}u&&M(v+131072);for(var ze=(1<<q)-1,Be=(1<<W)-1,xt=a;;xt=a){var k=b[Ot(e,a)&ze],P=k>>4;if(a+=k&15,a>lt){F&&y(0);break}if(k||y(2),P<256)i[v++]=P;else if(P==256){xt=a,b=null;break}else{var qt=P-254;if(P>264){var A=P-257,G=Ne[A];qt=T(e,a,(1<<G)-1)+Me[A],a+=G}var gt=J[Ot(e,a)&Be],dt=gt>>4;gt||y(3),a+=gt&15;var _=Zi[dt];if(dt>3){var G=ye[dt];_+=Ot(e,a)&(1<<G)-1,a+=G}if(a>lt){F&&y(0);break}u&&M(v+131072);var Wt=v+qt;if(v<_){var Vt=r-_,He=Math.min(_,Wt);for(Vt+v<0&&y(3);v<He;++v)i[v]=s[Vt+v]}for(;v<Wt;++v)i[v]=i[v-_]}}t.l=b,t.p=xt,t.b=v,t.f=g,b&&(g=1,t.m=q,t.d=J,t.n=W)}while(!g);return v!=i.length&&o?Yi(i,0,v):i.subarray(0,v)};var es=new D(0);function Le(e,t){return ts(e,{i:2},t&&t.out,t&&t.dictionary)}var is=typeof TextDecoder!="undefined"&&new TextDecoder,ss=0;try{is.decode(es,{stream:!0}),ss=1}catch{}return Ze(ns);})();
/*! Bundled license information:

xmlchars/xml/1.0/ed5.js:
  (**
   * Character classes and associated utilities for the 5th edition of XML 1.0.
   *
   * @author Louis-Dominique Dubeau
   * @license MIT
   * @copyright Louis-Dominique Dubeau
   *)

xmlchars/xml/1.1/ed2.js:
  (**
   * Character classes and associated utilities for the 2nd edition of XML 1.1.
   *
   * @author Louis-Dominique Dubeau
   * @license MIT
   * @copyright Louis-Dominique Dubeau
   *)

xmlchars/xmlns/1.0/ed3.js:
  (**
   * Character class utilities for XML NS 1.0 edition 3.
   *
   * @author Louis-Dominique Dubeau
   * @license MIT
   * @copyright Louis-Dominique Dubeau
   *)
*/

/* Tai_Soft 3D • Yerel model okuyucusu. Dosya içinden kod veya ağ isteği çalıştırmaz. */
'use strict';
function createMeshParser({inflateSync,SaxesParser}){
  // Kenar anahtarlarının tam sayı hassasiyeti ve sıkıştırılmış modellerin
  // güvenli açılması için işlem bütçesi. Ham dosya arşivine uygulanmaz.
  const MB=1048576,MAX_ITEMS=1500;
  const memory=Math.min(8,Math.max(1,globalThis.navigator?.deviceMemory||4));
  const xmlBudget=memory*128*MB;
  const MAX_FACES=Math.floor(Math.sqrt(Number.MAX_SAFE_INTEGER/2)/3);
  const expandedBudget=Math.min(MAX_FACES,memory*1000000);
  const units=new Map([['micron',.001],['millimeter',1],['centimeter',10],['inch',25.4],['foot',304.8],['meter',1000]]);
  const tooLarge='Modelin geometrisi bu cihazda işlenemeyecek kadar karmaşık. Daha az üçgenle dışa aktarın veya parçaları ayırın.';
  const invalid='Model verisi eksik veya bozuk. Dosyayı yeniden dışa aktarın.';
  const empty='Baskıya uygun bir üçgen ağı bulunamadı. Geometri içeren bir STL veya 3MF seçin.';
  class ModelError extends Error {}
  function check(cond,msg=invalid){if(!cond)throw new ModelError(msg)}
  const finite=n=>Number.isFinite(n)&&Math.abs(n)<=1e9;
  function num(s){
    const n=Number(s);
    check(typeof s==='string'&&s.trim().length>0&&finite(n));return n;
  }
  function id(s){
    check(typeof s==='string'&&/^\s*\+?\d+\s*$/.test(s)&&Number(s)<4294967295);
    return Number(s);
  }
  class Numbers{
    constructor(T=Float64Array){this.a=new T(96);this.length=0}
    put(x,y,z){
      if(this.length+3>this.a.length){
        const b=new this.a.constructor(this.a.length*2);b.set(this.a);this.a=b;
      }
      this.a[this.length++]=x;this.a[this.length++]=y;this.a[this.length++]=z;
    }
    get values(){return this.a.subarray(0,this.length)}
  }

  // Tüm koordinatlar hacim hesabına girmeden önce çift hassasiyetle işlenir.
  function stl(data){
    const view=new DataView(data.buffer,data.byteOffset,data.byteLength);
    const count=data.length>=84?view.getUint32(80,true):0;
    const size=84+50*count;
    if(count&&size<=data.length&&(size===data.length||data.length-size<512)){
      check(count<=MAX_FACES,tooLarge);
      // Büyük ikili STL'ler için dokuz koordinatın ikinci bir kopyasını tutma.
      return {view,count};
    }
    const header=new TextDecoder().decode(data.subarray(0,256)).trimStart();
    check(/^solid(\s|$)/i.test(header),'STL başlığı veya üçgen sayısı geçersiz. ASCII ya da ikili STL yükleyin.');
    const coords=new Numbers(),txt=new TextDecoder('utf-8').decode(data);
    const token=/\b(facet|vertex|endfacet|endsolid)\b(?:[ \t\r\n]+([+\-0-9.eE]+)[ \t\r\n]+([+\-0-9.eE]+)[ \t\r\n]+([+\-0-9.eE]+))?/gi;
    let n=-1,ends=0;
    for(const match of txt.matchAll(token)){
      switch(match[1].toLowerCase()){
        case 'facet':check(n===-1);n=0;break;
        case 'vertex':
          check(n>=0&&n<3);n++;
          check(coords.length<MAX_FACES*9,tooLarge);
          coords.put(num(match[2]),num(match[3]),num(match[4]));break;
        case 'endfacet':check(n===3);n=-1;break;
        case 'endsolid':check(n===-1);ends++;break;
      }
    }
    check(ends>0&&n===-1&&coords.length>0);
    return {xyz:coords.values};
  }

  const crcTable=Uint32Array.from({length:256},(_,k)=>{
    for(let i=0;i<8;i++)k=k&1?0xedb88320^(k>>>1):k>>>1;
    return k>>>0;
  });
  function crc(a){
    let c=-1;
    for(let i=0;i<a.length;i++)c=crcTable[(c^a[i])&255]^(c>>>8);
    return (c^-1)>>>0;
  }
  function pathFor(path,base=''){
    const clean=path.replace(/\\/g,'/').trim(),out=clean.startsWith('/')?[]:base.split('/').slice(0,-1);
    check(clean&&!clean.startsWith('//')&&!/[:#?\0]/.test(clean),'3MF içindeki dış dosya bağlantısı desteklenmiyor.');
    for(const part of clean.split('/')){
      if(!part||part==='.')continue;
      if(part==='..'){check(out.length>0);out.pop()}else out.push(part);
    }
    return out.join('/').toLowerCase();
  }
  // ZIP setlerinde yalnızca STL/3MF, 3MF içinde yalnızca gerekli XML kayıtlarını oku.
  function archive(data,bundle=false,budget={used:0}){
    const v=new DataView(data.buffer,data.byteOffset,data.length);
    const u16=i=>v.getUint16(i,true),u32=i=>v.getUint32(i,true);
    const end=data.length-22,utf=new TextDecoder(),entries=new Map();
    let e=end,extras=0;
    for(;e>=Math.max(0,end-65535);e--)if(u32(e)===0x06054b50&&e+u16(e+20)===end)break;
    check(e>=Math.max(0,end-65535),bundle?'ZIP arşivi açılamadı. Dosyayı yeniden sıkıştırın.':'3MF arşivi açılamadı. ZIP tabanlı bir 3MF model dosyası seçin.');
    const n=u16(e+10);let pos=u32(e+16);
    check(!u16(e+4)&&!u16(e+6)&&u16(e+8)===n&&n<=10000&&pos+u32(e+12)<=e,'Bölünmüş veya çok büyük ZIP arşivi desteklenmiyor.');
    const directory=pos;
    for(let i=0;i<n;i++){
      check(pos+46<=e&&u32(pos)===0x02014b50);
      const len=u16(pos+28),next=pos+46+len+u16(pos+30)+u16(pos+32);
      check(next<=e);
      const name=utf.decode(data.subarray(pos+46,pos+46+len)).replace(/\\/g,'/');
      if(bundle){
        check(!/^\/|^[a-z]:|[\x00-\x1f]|(?:^|\/)\.\.(?:\/|$)/i.test(name),'ZIP içinde geçersiz dosya yolu var.');
        check(!(u16(pos+8)&1),'Şifreli ZIP açılamıyor. Şifresiz bir arşiv seçin.');
      }
      const model=bundle?/\.(stl|3mf)$/i.test(name)&&!/(?:^|\/)(?:__MACOSX\/|\._)/i.test(name):
        /\.model$|(?:^|\/)_rels\/\.rels$/i.test(name);
      if(model){
        const key=bundle?name:pathFor(name);
        check(!entries.has(key),bundle?'ZIP içinde aynı yolda iki dosya var.':'3MF içinde aynı isimde iki model kaydı var.');
        entries.set(key,{offset:u32(pos+42),compressed:u32(pos+20),length:u32(pos+24),
          flags:u16(pos+8),method:u16(pos+10),crc:u32(pos+16)});
      }else if(bundle&&(!name.endsWith('/')||u32(pos+24)>0))extras++;
      pos=next;
    }
    function get(key){
      const part=entries.get(key);
      check(part,'3MF içindeki bir model bileşeni eksik.');
      const {offset:o,length,compressed,method,flags}=part;
      check(!(flags&1)&&(method===0||method===8),'Şifresiz ve standart ZIP sıkıştırması (Deflate veya Store) kullanın.');
      check(o+30<=directory&&u32(o)===0x04034b50&&u16(o+8)===method&&!(u16(o+6)&1));
      const from=o+30+u16(o+26)+u16(o+28);
      check(from+compressed<=directory);
      if(bundle)check(utf.decode(data.subarray(o+30,o+30+u16(o+26))).replace(/\\/g,'/')===key);
      budget.used+=length;
      check(length>0&&compressed>0&&(method!==0||compressed===length),'Arşivdeki kayıt uzunluğu geçersiz.');
      check(budget.used<=xmlBudget,'Açılan içerik cihaz belleği için çok büyük. Modeli daha az parçayla dışa aktarın.');
      const raw=data.subarray(from,from+compressed);
      const content=method===0?raw:inflateSync(raw,{out:new Uint8Array(length+1)});
      check(content.length===length&&crc(content)===part.crc,(bundle?'ZIP':'3MF')+' arşivi bozuk. Modeli yeniden dışa aktarın.');
      return content;
    }
    return {entries,get,extras};
  }
  function parseXml(data,start,finish=()=>{}){
    const parser=new SaxesParser(),stack=[];
    parser.on('doctype',()=>{throw new ModelError('3MF içerisinde DTD bildirimi desteklenmiyor.')});
    parser.on('opentag',tag=>{
      check(stack.length<80,'3MF içinde çok fazla iç içe etiket var.');
      const key=tag.name.split(':').pop().toLowerCase();
      start(key,tag.attributes,stack[stack.length-1]);stack.push(key);
    });
    parser.on('closetag',()=>{const key=stack.pop();finish(key,stack[stack.length-1])});
    const enc=data[0]===255&&data[1]===254?'utf-16le':data[0]===254&&data[1]===255?'utf-16be':'utf-8';
    const decoder=new TextDecoder(enc,{fatal:true});
    for(let i=0;i<data.length;i+=65536)parser.write(decoder.decode(data.subarray(i,i+65536),{stream:true}));
    parser.write(decoder.decode()).close();
  }

  const identity=[1,0,0,0,1,0,0,0,1,0,0,0];
  function transform(s,unit){
    if(s==null)return identity;
    const m=s.trim().split(/\s+/).map(num);check(m.length===12);
    for(let i=9;i<12;i++)m[i]*=unit;
    return m;
  }
  function compose(a,b){
    // 3MF satır vektörü düzeni. Önce bileşen, sonra üst nesne.
    const m=[];
    for(let i=0;i<12;i+=3)for(let j=0;j<3;j++){
      const v=a[i]*b[j]+a[i+1]*b[j+3]+a[i+2]*b[j+6]+(i===9?b[j+9]:0);
      check(finite(v));m.push(v);
    }
    return m;
  }
  function read3mf(data,budget){
    const {get,entries}=archive(data,false,budget),docs=new Map();
    let main='',faces=0,points=0,objects=0,references=0;
    if(entries.has('_rels/.rels'))parseXml(get('_rels/.rels'),(key,a)=>{
      if(key==='relationship'&&/\/3dmodel$/i.test(a.Type||'')){
        check(a.TargetMode!=='External'&&!main);
        main=pathFor(decodeURIComponent(a.Target));
      }
    });
    if(!main)main=entries.has('3d/3dmodel.model')?'3d/3dmodel.model':[...entries.keys()].find(x=>x.endsWith('.model'));
    check(main,empty);
    function document(path){
      if(docs.has(path))return docs.get(path);
      check(path.endsWith('.model')&&docs.size<256);
      let unit=0,current=null,vertices,indices;
      const doc={objects:new Map(),items:[]};
      parseXml(get(path),(key,a,parent)=>{
        if(key==='model'&&!parent){
          unit=units.get((a.unit||'millimeter').toLowerCase());
          check(unit,'3MF ölçü birimi tanınmadı. Modeli milimetre ile dışa aktarın.');
          doc.unit=a.unit||'millimeter';
        }else if(key==='object'&&parent==='resources'){
          check(unit&&!current&&++objects<12000);
          const oid=id(a.id);check(!doc.objects.has(oid));
          current={name:(a.name||a.partnumber||'').slice(0,96),type:a.type||'model',refs:[]};
          doc.objects.set(oid,current);
        }else if(key==='mesh'&&parent==='object'){
          check(current&&!current.xyz);
          vertices=new Numbers();indices=new Numbers(Uint32Array);
        }else if(key==='vertex'&&parent==='vertices'){
          check(++points<=expandedBudget*3,tooLarge);
          vertices.put(num(a.x)*unit,num(a.y)*unit,num(a.z)*unit);
        }else if(key==='triangle'&&parent==='triangles'){
          check(++faces<=expandedBudget,tooLarge);
          indices.put(id(a.v1),id(a.v2),id(a.v3));
        }else if((key==='component'&&parent==='components')||(key==='item'&&parent==='build')){
          check(++references<=50000,tooLarge);
          if(key==='item'&&['0','false'].includes(a.printable))return;
          const target=Object.keys(a).find(k=>k==='path'||k.endsWith(':path'));
          const ref={path:target?pathFor(decodeURIComponent(a[target]),path):path,
            oid:id(a.objectid),matrix:transform(a.transform,unit),name:(a.partnumber||'').slice(0,96)};
          (key==='item'?doc.items:current.refs).push(ref);
        }
      },(key,parent)=>{
        if(key==='mesh'&&parent==='object'){
          current.xyz=vertices.values;current.indices=indices.values;vertices=indices=null;
        }else if(key==='object'&&parent==='resources')current=null;
      });
      check(unit);
      docs.set(path,doc);
      return doc;
    }
    const root=document(main);
    check(root.items.length,empty);
    check(root.items.length<=MAX_ITEMS,tooLarge);
    const parts=[],active=new Set();
    let expanded=0,visits=0,skipped=0;
    function walk(ref,above,part,depth){
      const key=ref.path+'#'+ref.oid;
      check(depth<45&&!active.has(key),'Döngüsel veya çok derin 3MF parça bağlantısı.');
      check(++visits<=20000,tooLarge);
      const obj=document(ref.path).objects.get(ref.oid);
      check(obj,'3MF nesne bağlantısı bulunamadı.');
      if(!['model','solidsupport'].includes(obj.type)){skipped++;return}
      if(!part.name&&obj.name)part.name=obj.name;
      const m=compose(ref.matrix,above);
      if(obj.xyz){
        check(!obj.refs.length&&obj.indices.length>0,empty);
        expanded+=obj.indices.length/3;check(expanded<=expandedBudget,tooLarge);
        part.solids.push(analyze(obj.xyz,obj.indices,m));
      }else{
        check(obj.refs.length,empty);
        active.add(key);for(const r of obj.refs)walk(r,m,part,depth+1);active.delete(key);
      }
    }
    for(const item of root.items){
      const part={name:item.name,solids:[]};
      walk(item,identity,part,0);
      if(part.solids.length)parts.push(part);
    }
    check(parts.length,empty);
    for(const [i,part] of parts.entries())for(const s of part.solids)s.tone=i+1;
    return {format:'3MF',unit:root.unit,parts,skipped};
  }

  function analyze(xyz,indices,m,view,count){
    const n=view?count*3:indices?indices.length:xyz.length/3;
    check(n>=3&&n%3===0&&n<=MAX_FACES*3);
    const tri=new Float32Array(n*3),bits=new Uint32Array(tri.buffer);
    const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity],origin=[0,0,0];
    // Aynı yerdeki STL köşelerini eşleştir. Ortak kenarları ayrı üçgenler tekrarlayabilir.
    const slots=new Uint32Array(2**Math.ceil(Math.log2(n*1.4))),mask=slots.length-1;
    function vertex(i){
      const j=3*i;
      let hash=(Math.imul(bits[j],73856093)^Math.imul(bits[j+1],19349663)^Math.imul(bits[j+2],83492791))>>>0;
      hash=(hash^(hash>>>16))&mask;
      for(let probe=0;slots[hash];probe++){
        const k=slots[hash]-1,l=k*3;
        if(tri[j]===tri[l]&&tri[j+1]===tri[l+1]&&tri[j+2]===tri[l+2])return k;
        if(probe>12000)throw new ModelError(tooLarge);
        hash=(hash+1)&mask;
      }
      slots[hash]=i+1;return i;
    }
    const edges=new Float64Array(n);
    let ec=0;
    function edge(a,b){edges[ec++]=a<b?(a*n+b)*2:(b*n+a)*2+1}
    let volume6=0,area2=0,degenerate=0;
    for(let i=0;i<n;i+=3){
      for(let j=i;j<i+3;j++){
        const a=(indices?indices[j]:j)*3;
        if(!view)check(a+2<xyz.length,'3MF üçgeninde geçersiz köşe numarası.');
        const offset=96+(i/3)*50+(j-i)*12;
        const x=view?view.getFloat32(offset,true):xyz[a];
        const y=view?view.getFloat32(offset+4,true):xyz[a+1];
        const z=view?view.getFloat32(offset+8,true):xyz[a+2];
        for(let k=0;k<3;k++){
          const p=x*m[k]+y*m[k+3]+z*m[k+6]+m[k+9];
          check(finite(p));if(!j)origin[k]=p;
          if(p<lo[k])lo[k]=p;if(p>hi[k])hi[k]=p;
          tri[3*j+k]=(p-origin[k])||0;
        }
      }
      const j=3*i,ax=tri[j],ay=tri[j+1],az=tri[j+2];
      const bx=tri[j+3]-ax,by=tri[j+4]-ay,bz=tri[j+5]-az;
      const cx=tri[j+6]-ax,cy=tri[j+7]-ay,cz=tri[j+8]-az;
      const nx=by*cz-bz*cy,ny=bz*cx-bx*cz,nz=bx*cy-by*cx;
      const ar=Math.sqrt(nx*nx+ny*ny+nz*nz);
      if(!ar){degenerate++;continue}
      area2+=ar;volume6+=nx*ax+ny*ay+nz*az;
      const a=vertex(i),b=vertex(i+1),c=vertex(i+2);
      edge(a,b);edge(b,c);edge(c,a);
    }
    check(area2>0,empty);
    const sorted=edges.subarray(0,ec).sort();
    let open=0,flipped=0;
    for(let i=0;i<ec;){
      const key=Math.floor(sorted[i]/2);
      let j=i+1;
      while(j<ec&&Math.floor(sorted[j]/2)===key)j++;
      if(j-i!==2)open++;else if(sorted[i]===sorted[i+1])flipped++;
      i=j;
    }
    return {tri,origin,lo,hi,volume:Math.abs(volume6)/6,area:area2/2,open,flipped,degenerate};
  }
  function readSet(data){
    const budget={used:0},parts=[],{entries,get,extras}=archive(data,true,budget);
    check(entries.size,'ZIP içinde STL veya 3MF dosyası bulunamadı. Alt klasörler de tarandı.');
    check(entries.size<=MAX_ITEMS,tooLarge);
    let faces=0,skipped=0;
    const formats=new Set();
    for(const path of entries.keys()){
      const type=path.split('.').pop().toUpperCase();
      formats.add(type);
      try{
        const bytes=get(path);
        const parsed=type==='3MF'?read3mf(bytes,budget):parse(bytes,'STL');
        skipped+=parsed.skipped;
        for(const [i,part] of parsed.parts.entries()){
          check(parts.length<MAX_ITEMS,tooLarge);
          const label=path.replace(/\.(stl|3mf)$/i,'');
          const name=(label+(parsed.parts.length>1?' · '+(part.name||'Parça '+(i+1)):'')).slice(0,240);
          for(const solid of part.solids){
            faces+=solid.tri.length/9;check(faces<=expandedBudget,tooLarge);
            solid.group=parts.length;
          }
          parts.push({name,source:path.slice(0,512),type,solids:part.solids});
        }
      }catch(err){
        throw new ModelError(path.slice(0,140)+' · '+(err instanceof ModelError?err.message:'Dosya açılamadı. ZIP içeriğini kontrol edin.'));
      }
    }
    return {format:'ZIP',unit:'millimeter',parts,skipped,bundle:{files:entries.size,count:parts.length,formats:[...formats],extras}};
  }
  function parse(data,format){
    if(data instanceof ArrayBuffer)data=new Uint8Array(data);
    check(data instanceof Uint8Array&&data.length,'Boş olmayan bir model seçin.');
    if(format==='ZIP')return readSet(data);
    if(format==='3MF')return read3mf(data);
    check(format==='STL','STL, 3MF veya ZIP dosyası seçin.');
    const {xyz,view,count}=stl(data);
    return {format:'STL',unit:'millimeter',skipped:0,parts:[{name:'',solids:[analyze(xyz,null,identity,view,count)]}]};
  }
  function read(bytes,format){
    try{return {result:parse(bytes,format)}}
    catch(e){
      if(e instanceof ModelError)return {error:e.message};
      if(format==='ZIP')return {error:'ZIP arşivi okunamadı. Şifresiz bir arşiv seçin ve model dosyalarını kontrol edin.'};
      if(e instanceof RangeError)return {error:'Model verisi eksik veya cihaz belleği yetersiz. Daha küçük bir modelle tekrar deneyin.'};
      return {error:format==='3MF'?'3MF arşivi veya model kaydı geçersiz. Geometri içeren bir 3MF dosyası seçin.':'STL verisi okunamadı. Dosyayı ASCII ya da ikili STL olarak yeniden kaydedin.'};
    }
  }
  return {parse,ModelError,read};
}

return createMeshParser(TSReader);
}
function modelExampleBytes(){return Uint8Array.from(atob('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'),c=>c.charCodeAt(0))}
