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

