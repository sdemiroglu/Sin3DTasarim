'use strict';
const $=id=>document.getElementById(id), all=(q,root=document)=>[...root.querySelectorAll(q)];
const {number,limits,calculate}=TSCore;
const fmt=new Intl.NumberFormat('tr-TR',{minimumFractionDigits:2,maximumFractionDigits:2});
const money=c=>fmt.format(c/100)+' ₺';
const tr=n=>String(n??'').replace('.',',');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon=k=>'<svg class="ico" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">'+(glyphs[k]||'')+'</svg>';
const on=(id,fn)=>$(id).addEventListener('click',fn);
const val=id=>number($(id).value);
const set=(id,content)=>{$(id).textContent=content};
const cleanText=(s,n)=>String(s??'').replace(/[\x00-\x09\x0B-\x1F]/g,' ').slice(0,n).trim();
const dateText=t=>new Date(t).toLocaleDateString('tr-TR',{day:'2-digit',month:'long',year:'numeric'});
const duration=min=>Math.floor(min/60)+' sa '+min%60+' dk';
const download=(blob,name)=>{
  const a=document.createElement('a'),url=URL.createObjectURL(blob);
  a.download=name;a.href=url;a.target='_blank';a.rel='noopener';document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),90000);
};
const scriptPromises={};
async function fileBytes(path){
  if(window.TSFiles?.[path])return Uint8Array.from(atob(window.TSFiles[path]),v=>v.charCodeAt(0));
  const res=await fetch('./'+path); if(!res.ok)throw Error('Dosya açılamadı.');return new Uint8Array(await res.arrayBuffer());
}
function addScript(path){
  if(!scriptPromises[path])scriptPromises[path]=new Promise((resolve,reject)=>{
    const s=document.createElement('script');
    s.src=window.TSFiles?.[path]?'data:text/javascript;base64,'+window.TSFiles[path]:'./'+path;
    s.onload=resolve;s.onerror=()=>{delete scriptPromises[path];reject(Error('Bileşen yüklenemedi.'))};
    document.head.appendChild(s);
  });
  return scriptPromises[path];
}
let toastTimer,cleanup=null;
function notify(msg){
  if($('modal').open){
    let note=$('dialogMsg');
    if(!note){note=document.createElement('div');note.className='note';note.id='dialogMsg';note.role='status';$('dialogBody').append(note)}
    note.textContent=msg;note.scrollIntoView({block:'nearest'});return;
  }
  clearTimeout(toastTimer);set('toast',msg);$('toast').hidden=false;
  toastTimer=setTimeout(()=>$('toast').hidden=true,4100);
}
function closeDialog(){
  if(cleanup){const fn=cleanup;cleanup=null;fn()}
  if($('modal').open)$('modal').close();
  $('dialogBody').replaceChildren();
}
function showDialog(title,body,large=false,dispose=null){
  closeDialog();$('toast').hidden=true;
  $('modal').classList.toggle('large',large);set('dialogTitle',title);
  $('dialogBody').innerHTML=body;cleanup=dispose;
  $('modal').showModal();$('modal').scrollTop=0;
}
function ask(title,message,primary,action){
  showDialog(title,'<p>'+esc(message)+'</p><div class="buttons"><button class="btn border" id="cancel">Vazgeç</button><button class="btn primary" id="agree">'+esc(primary)+'</button></div>');
  on('cancel',closeDialog);on('agree',()=>{closeDialog();action()});
}
const materialList={
  PLA:[currentRate('PLA')||0,1.24,18,'#f88330'], 'PLA+':[currentRate('PLA+')||0,1.24,18,'#ef5c53'],PETG:[currentRate('PETG')||0,1.27,16,'#27a574'],
  ABS:[currentRate('ABS')||0,1.04,19,'#60728c'],ASA:[currentRate('ASA')||0,1.07,18,'#a776d8'],TPU:[currentRate('TPU')||0,1.21,9,'#2a86ed'],
  'Naylon':[currentRate('Naylon')||0,1.14,14,'#dfb656'],'Özel':[0,1.2,16,'#374255']
};
const sample={product:'Spiral vazo',material:'PLA',qty:1,grams:320,hours:18,minutes:0,
  price:currentRate('PLA')||0,watts:150,kwh:5,machine:12,failure:10,work:20,wage:480,setup:0,margin:30,sale:'',speed:18,density:1.24};
const specs={
  price:['Filament fiyatı','₺/kg'],grams:['Filament miktarı','g','/ adet'],qty:['Baskı adedi',''],hours:['Saat','sa'],minutes:['Dakika','dk'],
  watts:['Ortalama güç','W'],kwh:['Elektrik fiyatı','₺/kWh'],machine:['Makine gideri','₺/sa'],failure:['Başarısız baskı oranı','%'],
  work:['İşçilik süresi','dk','/ adet'],wage:['İşçilik ücreti','₺/sa'],setup:['Tek seferlik hazırlık','₺'],
  margin:['Hedef kâr marjı','%'],sale:['Düşünülen satış fiyatı','₺','/ adet'],
  density:['Yoğunluk','g/cm³'],speed:['Baskı hızı','g/sa']
};
const expenseKeys=['watts','kwh','machine','failure','work','wage','setup'];
const templateKeys=['price','density','speed',...expenseKeys,'margin'];
const rowsInfo=[['Filament','#3267ef'],['Elektrik','#ffb43f'],['Makine','#19b5a1'],['Fire payı','#9b71ef'],['İşçilik','#ff7960'],['Hazırlık','#62738e']];
function field(id,label,unit='',value='',extra='',placeholder='',attrs=''){
  return '<label class="field"><span>'+label+(extra?' <small>'+extra+'</small>':'')+'</span><span class="control"><input id="'+id+'" aria-label="'+label+'" type="text" inputmode="decimal" maxlength="13" autocomplete="off" value="'+esc(tr(value))+'" placeholder="'+esc(placeholder)+'" '+attrs+'><span>'+unit+'</span></span></label>';
}
function spec(key,prefix=''){const [l,u,e]=specs[key];return field(prefix+key,l,u,'',e,key==='sale'?'İsteğe bağlı':'')}
const exampleImg=$('vase').getAttribute('src');
const materialOptions=Object.keys(materialList).map(k=>'<option>'+esc(k)+'</option>').join('');
const storeKeys={settings:'taisoft.3d.pref.1',records:'taisoft.3d.records.1'};
const defaultConfig=()=>({company:'Tai_Soft',contact:'',values:{...sample},auto:Object.fromEntries(Object.keys(materialList).map(k=>[k,k!=='Özel'])),materials:Object.fromEntries(Object.entries(materialList).map(([k,a])=>[k,a.slice(0,3)]))});
function readStorage(key,fallback){
  try{const value=JSON.parse(localStorage.getItem(storeKeys[key]));return value??fallback}catch{return fallback}
}
function saveStorage(key,data){
  try{localStorage.setItem(storeKeys[key],JSON.stringify(data));return true}
  catch{notify('Kayıt yapılamadı. Tarayıcının yerel depolama iznini veya boş alanını kontrol edin.');return false}
}
function sanitizeData(d){
  if(!d||typeof d.material!=='string'||!Object.prototype.hasOwnProperty.call(materialList,d.material)||TSCore.invalid(d))throw Error('Geçersiz hesap');
  const result={product:cleanText(d.product,72),material:d.material};
  for(const key of Object.keys(limits))result[key]=d[key]??'';
  if(calculate(result).error)throw Error('Geçersiz tutar');return result;
}
function sanitizeSettings(c){
  const normalized=defaultConfig();
  normalized.values=sanitizeData(c.values);normalized.company=cleanText(c.company,55)||'Tai_Soft';normalized.contact=cleanText(c.contact,65);
  for(const key of Object.keys(materialList)){
    const [price,density,speed]=c.materials[key];
    if(TSCore.invalid({...sample,price,density,speed}))throw Error('Geçersiz filament ayarı');
    normalized.materials[key]=[price,density,speed];
    const old={PLA:800,'PLA+':880,PETG:900,ABS:850,ASA:1100,TPU:1250,Naylon:1500};
    normalized.auto[key]=key!=='Özel'&&(typeof c.auto?.[key]==='boolean'?c.auto[key]:price===old[key]);
  }
  return normalized;
}
// Daha önce verilen tekliflerin tarihî tutarlarını sakla. Yeni hesaplar bu değerleri kullanmaz.
function originalTotals(r){
  const d=r.data,old=r.originalTotals;
  if(old&&[old.net,old.gross,old.cost].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=99999999999999)&&old.gross>=old.net&&old.net>=old.cost)
    return {cost:old.cost,net:old.net,gross:old.gross,profit:old.net-old.cost};
  if(!Number.isFinite(d.pack)||!Number.isFinite(d.tax)||d.pack<0||d.pack>1e6||d.tax<0||d.tax>100)return null;
  const t=d.hours+d.minutes/60,base=d.grams*d.price/1000+t*d.watts*d.kwh/1000+t*d.machine;
  const sum=(base+base*d.failure/(100-d.failure)+d.work*d.wage/60+d.pack)*d.qty+d.setup;
  const cost=calculate(d).cost+Math.round((d.pack*d.qty+Number.EPSILON)*100);
  const net=d.margin===0?cost:Math.max(cost,Math.round((sum*100/(100-d.margin)+Number.EPSILON)*100));
  return {cost,net,gross:net+Math.round(net*d.tax/100),profit:net-cost};
}
const offerTotals=rec=>rec.originalTotals||calculate(rec.data);
function safeRecord(r){
  if(typeof r.id!=='string'||!/^TS-[A-Z0-9-]{4,30}$/.test(r.id)||!Number.isSafeInteger(r.created)||!Number.isFinite(new Date(r.created).getTime()))throw Error('Geçersiz teklif');
  if(r.actual!==null&&(!Number.isFinite(r.actual)||r.actual<0||r.actual>1e12))throw Error('Geçersiz maliyet');
  return {id:r.id,created:r.created,data:sanitizeData(r.data),originalTotals:originalTotals(r),actual:r.actual,customer:cleanText(r.customer,65),note:cleanText(r.note,350),
    company:cleanText(r.company,55),contact:cleanText(r.contact,65),model:r.method==='model'?safeModelInfo(r.model):null,method:['manual','estimate','ocr','demo','model'].includes(r.method)?r.method:'manual'};
}
let settings=defaultConfig(),records=[],settingsDraft,settingsMaterial;
try{settings=sanitizeSettings(readStorage('settings',settings));records=readStorage('records',[]).map(safeRecord)}
catch{notify('Bazı kayıtlar açılamadı. Geçerli bir yedek kullanın.')}
let method='demo',mode='photo',dirty=false,active=null,photoData=null,photoMeta=null,profile={density:1.24,speed:18};
let usingSampleName=false;
const getData=()=>{
  const data={...profile,product:$('product').value.trim(),material:$('material').value};
  for(const key of Object.keys(limits)){
    if(key in profile)continue;
    data[key]=key==='sale'&&!$(key).value.trim()?'':val(key);
  }
  return data;
};
function syncModelUpload(connected){
  const isModel=mode==='model';
  $('upload').hidden=isModel&&!connected;
  if(isModel)set('sourceDesc',connected?'Yayıncı oturumu açık. Yeni modeller ve yalnızca model içeren ZIP dosyaları satış fiyatıyla yayınlanır.':'Örnek modeli inceleyin veya yayınlanan modeller için STL/3MF Arşivi’ni açın.');
}
function setMode(m,focus=false){
  mode=m;
  all('[data-mode]').forEach(el=>el.setAttribute('aria-pressed',el.dataset.mode===m?'true':'false'));
  const isOCR=m==='ocr',isModel=m==='model';
  $('sourceBody').hidden=m==='manual';$('manualText').hidden=m!=='manual';
  document.querySelector('.ocr-art').hidden=!isOCR;
  set('sourceTitle',isOCR?'Ekrandan bilgileri oku':'Fotoğraftan hesapla');
  set('sourceDesc',isOCR?'Dilimleyici özetini yükleyin. Filament miktarını ve baskı süresini okuyalım.':'Fotoğrafta baskıyı seçin ve yüksekliğini girin. Gramajı, süreyi ve satış fiyatını görün.');
  $('take').hidden=!['photo','ocr'].includes(m);
  $('sampleModel').hidden=!isModel;
  $('upload').className='btn '+(isModel?'primary':'border');
  $('upload').innerHTML=icon('upload')+(isModel?'Model yükle':'Yükle');
  if(isModel)set('sourceTitle','3D modelden hesapla');
  syncModelUpload(ModelArchive.publishing());
  showMediaThumbnail();
  if(m==='manual'&&focus)$('grams').focus({preventScroll:true});
}
function fillForm(d,type='manual',record=null,info=record?.model){
  for(const key of Object.keys(limits))if($(key))$(key).value=tr(d[key]);
  $('product').value=d.product;$('material').value=d.material;
  usingSampleName=type==='demo'&&!record;
  profile={density:d.density,speed:d.speed};method=type;dirty=false;active=record;
  priceMode=record?'saved':type==='demo'?'auto':rateMode(d.material);
  modelState=null;modelRecord=type==='model'?safeModelInfo(info):null;
  photoData=null;photoMeta=null;setMode(type==='model'?'model':type==='ocr'?'ocr':'photo');refresh();
}
function newForm(){
  const start=()=>{fillForm({...freshValues(),product:'',qty:1,grams:'',hours:0,minutes:0,sale:''});
    if(location.hash!=='#hesapla')location.hash='hesapla';window.scrollTo({top:0});};
  if(dirty)ask('Yeni hesap','Kaydedilmemiş değişiklikleriniz silinsin mi?','Yeni hesap aç',start);else start();
}
function loadDemo(){
  const start=()=>{fillForm(spiralExample(),'demo');window.scrollTo({top:0,behavior:'smooth'})};
  if(dirty) ask('Örnek hesap','Değişikliklerinizin yerine spiral vazonun örnek değerleri yüklensin mi?','Örneği yükle',start);
  else if(method==='demo')showDialog('Spiral vazo örneği','<p>320 g ve 18 saatlik baskının örnek tutarı seçili PLA fiyatıyla hesaplanır. Güncel örnekte maliyet '+esc($('cost').textContent)+', satış tutarı '+esc($('amount').textContent)+'.</p><p class="hint">Yeni hesap ile başlayın veya buradaki değerleri değiştirin. Kendi fiyatlarınızı Ayarlar bölümünden düzenleyebilirsiniz.</p><button class="btn primary wide" id="demoNew">Yeni hesap aç</button>');
  else start();
  if($('demoNew'))on('demoNew',()=>{closeDialog();newForm()});
}
function showMediaThumbnail(){
  $('meshSymbol').hidden=true;
  if(mode==='model'){
    if(method==='model'&&!modelState){
      $('vase').hidden=true;document.querySelector('.vase-shadow').hidden=true;
      document.querySelector('.ocr-art').hidden=true;$('meshSymbol').hidden=false;
      return;
    }
    return showModelImage();
  }
  $('vase').classList.remove('model-photo');
  const same=(method==='estimate'&&mode==='photo'||method==='ocr'&&mode==='ocr')&&photoData;
  const img=$('vase'),art=document.querySelector('.ocr-art');
  img.hidden=!same&&mode==='ocr';art.hidden=!!same||mode!=='ocr';
  const src=same&&method==='estimate'?photoMeta?.thumbnail||same:same||exampleImg;
  if(img.getAttribute('src')!==src)img.src=src;
  img.alt=same?'Seçilen görüntü':'Turuncu spiral vazo örneği';
  img.classList.toggle('user-photo',!!same);
  document.querySelector('.vase-shadow').hidden=!!same;
}
function updateSource(){
  showMediaThumbnail();
  const demo=method==='demo', src=$('sourceStatus');
  $('demo').innerHTML=demo?icon('info')+'Örnek veriler':icon('rotate-ccw')+'Örneği yükle';
  if(method==='model'){
    src.hidden=false;
    src.innerHTML='<span>'+esc(modelRecord?.label||'Model tahmini')+(modelState?'':' · <a href="#arsiv">Arşivi aç</a>')+'</span>'+
      (modelState?'<button id="recheck">Tekrar incele</button>':'');
    if(modelState)on('recheck',()=>modelDialog(modelState.data,modelState));
    return;
  }
  src.hidden=!['estimate','ocr'].includes(method);
  if(!src.hidden){
    src.innerHTML='<span>'+(method==='estimate'?'Fotoğraf tahmini · Ölçü ve ayarları kontrol edin.':'Ekran görüntüsünden aktarıldı.')+'</span>'+
      (photoData?'<button id="recheck">Tekrar incele</button>':'');
    if(photoData)on('recheck',()=>openMedia(photoData,method==='ocr'?'ocr':'photo',photoMeta));
  }
}
function validationMessage(key){
  if(key==='time')return 'Baskı süresi en az 1 dakika olmalıdır.';
  if(key==='overflow')return 'Toplam tutar desteklenen sınırı aşıyor. Tutarı ve adedi kontrol edin.';
  if(['grams','hours'].includes(key)&&(!$(key).value.trim()))return 'Fotoğraf ekleyin veya filament miktarını ve baskı süresini girin.';
  const [lo,hi,int]=limits[key];return specs[key][0]+' için '+tr(lo)+' ile '+tr(hi)+' arasında '+(int?'bir tam sayı':'bir değer')+' girin.';
}
function refresh(){
  const d=getData(), r=calculate(d),err=r.error;
  updateSource();showRate();
  document.querySelector('.material-dot').style.background=materialList[d.material][3];
  all('#hesapla input.bad').forEach(el=>{el.classList.remove('bad');el.removeAttribute('aria-invalid')});
  $('decrease').disabled=!(d.qty>1);$('increase').disabled=d.qty>=9999;
  $('breakdown').hidden=!!err;$('invalid').hidden=!err;
  ['offer','save','pdf'].forEach(id=>$(id).disabled=!!err);
  set('amount',err?'—':money(r.gross));set('mobileAmount',err?'—':money(r.gross));
  $('amount').classList.toggle('long',!err&&money(r.gross).length>13);
  set('profit',err?'—':money(r.profit));
  $('save').innerHTML=icon('save')+(active&&records.some(r=>r.id===active.id)?'Güncelle':'Kaydet');
  if(err){
    const el=$(err==='time'?'hours':err);
    if(el&&dirty){el.classList.add('bad');el.setAttribute('aria-invalid','true')}
    set('invalid',validationMessage(err));set('tiers','Önce baskı bilgilerini tamamlayın.');set('compareResult','');return;
  }
  set('cost',money(r.cost));
  set('quantity',d.qty+' adet');$('unitRow').hidden=d.qty===1;set('unit',money(r.unit));
  $('rows').innerHTML=r.rows.map((v,i)=>i===5&&!v?'':'<div class="line"><span><i class="dot" style="background:'+rowsInfo[i][1]+'"></i>'+rowsInfo[i][0]+'</span><b>'+money(v)+'</b></div>').join('');
  $('bar').innerHTML=r.rows.map((v,i)=>!v?'':'<span style="background:'+rowsInfo[i][1]+';flex:'+v+'"></span>').join('');
  $('compareResult').innerHTML=r.atSale===null?'Birim fiyat girerek siparişin kârını veya zararını görün.':'Siparişte '+(r.atSale<0?'zarar':'kâr')+'<b class="'+(r.atSale<0?'negative':'positive')+'">'+money(Math.abs(r.atSale))+'</b>';
  $('tiers').innerHTML='<div><span>Adet</span><span>Birim</span><span>Toplam</span></div>'+[1,10,50].map(qty=>{
    const u=calculate({...d,qty});return '<div><span><button data-qty="'+qty+'">'+qty+' adet</button></span><span>'+(u.error?'—':money(u.unit))+'</span><span>'+(u.error?'—':money(u.gross))+'</span></div>'
  }).join('');
}
function edited(key){
  if(key==='product')usingSampleName=false;
  if(key==='price')priceMode='manual';
  if(key==='material'){
    const [price,density,speed]=materialProfile($('material').value);priceMode=rateMode($('material').value);
    $('price').value=tr(price);profile={density,speed};
    if(method==='model'&&modelRecord){
      const r=TSGeometry.usage(modelRecord.cc,density,speed);
      $('grams').value=r?tr(r.weight):'';
      $('hours').value=r?Math.floor(r.time/60):'';
      $('minutes').value=r?r.time%60:'';
      dirty=true;refresh();
      notify(r?'Gramaj ve süre seçilen filamente göre güncellendi.':'Bu ayarla modelin ağırlığı veya süresi sınırı aşıyor.');return;
    }
    if(method==='estimate'&&photoData&&photoMeta){
      const remembered={...photoMeta,density,speed,material:$('material').value,price};
      const recalculated=TSCore.estimate(photoMeta.shape,remembered);
      if(recalculated){
        photoMeta=remembered;
        $('grams').value=tr(recalculated.weight);
        $('hours').value=Math.floor(recalculated.time/60);$('minutes').value=recalculated.time%60;
        dirty=true;refresh();notify('Gramaj ve süre seçilen filamente göre güncellendi.');return;
      }
    }else if(method==='estimate'){
      notify('Fotoğraf bu oturumda yok. Yeni filament için gramaj ve süreyi doğrulayın.');
    }
  }
  if(method==='demo'||['grams','hours','minutes'].includes(key)){
    method='manual';modelState=modelRecord=null;
    photoData=null;photoMeta=null;
  }
  dirty=true;refresh();
}
function applyReading(dataURL,type,grams,minutes,meta=null){
  const isDemo=method==='demo';
  if(isDemo&&!active){
    fillForm({...freshValues(),product:'',sale:'',grams:0,minutes:0,hours:0});
  }
  if(usingSampleName||!$('product').value.trim())$('product').value=type==='estimate'?'3D baskı':'Dilimlenmiş model';
  usingSampleName=false;
  $('grams').value=tr(grams);$('hours').value=Math.floor(minutes/60);$('minutes').value=minutes%60;
  modelState=modelRecord=null;photoData=dataURL;photoMeta=meta;method=type;dirty=true;
  if(meta){
    profile={density:meta.density,speed:meta.speed};priceMode=meta.rateMode||'manual';
    $('material').value=meta.material;$('price').value=tr(meta.price);
  }
  setMode(type==='estimate'?'photo':'ocr');closeDialog();refresh();
  $('printInfo').scrollIntoView({behavior:'smooth',block:'nearest'});
  notify('Aktarıldı · '+tr(grams)+' g · '+duration(minutes));
}
function currentRecord(){
  const d=getData();
  if(calculate(d).error)return null;
  return {id:active?.id||'TS-'+Date.now().toString(36).toUpperCase()+'-'+Math.floor(Math.random()*900+100),
    created:active?.created||Date.now(),data:{...d,product:d.product||'3D baskı'},method,model:method==='model'?modelRecord:null,
    actual:active?.actual??null,customer:active?.customer||'',note:active?.note||'',
    company:active?.company||settings.company,contact:active?.contact??settings.contact};
}
function persist(record){
  const safe=safeRecord(record);
  const updated=[safe,...records.filter(r=>r.id!==safe.id)];
  if(!saveStorage('records',updated))return false;
  records=updated;active=safe;dirty=false;priceMode='saved';usingSampleName=false;
  $('price').value=tr(safe.data.price);
  refresh();renderRecords();return true;
}
function storeCurrent(){
  const rec=currentRecord();if(rec&&persist(rec))notify('Teklif bu cihazda kaydedildi. '+rec.id);
}
async function toPDF(rec,button){
  if(!rec)return;
  const old=button.innerHTML;button.disabled=true;set(button.id,'Hazırlanıyor…');
  try{await makePDF(rec);if($('modal').open)closeDialog();notify('PDF hazır.')}
  catch(err){console.error(err);notify('PDF oluşturulamadı. Paketteki PDF dosyalarının yüklendiğini kontrol edin.')}
  finally{button.disabled=false;button.innerHTML=old}
}
function offerDialog(){
  const rec=currentRecord();if(!rec)return;
  const calc=calculate(rec.data);
  showDialog('Fiyat teklifi',
    '<div class="panel-head"><strong>'+esc(rec.data.product)+'</strong><span class="badge">'+rec.data.qty+' adet</span></div>'+
    '<div class="amount">'+money(calc.gross)+'</div><p>'+esc(rec.company)+' · '+esc(rec.id)+'</p>'+
    '<div class="inputs grid"><label class="field full">Müşteri adı<input id="client" placeholder="İsteğe bağlı" maxlength="65" value="'+esc(rec.customer)+'"></label>'+
    '<label class="field full">Teklif notu<textarea id="note" maxlength="350" placeholder="Teslim süresi, ödeme koşulları veya renk…">'+esc(rec.note)+'</textarea></label></div>'+
    '<div id="actualBox">'+field('actual','Gerçek toplam maliyet','₺',rec.actual??'','','Baskı tamamlanınca girin')+
    '<div class="line"><span>Gerçekleşen kâr</span><b id="realProfit">—</b></div></div>'+
    '<p class="hint">Müşteri PDF’sinde maliyetler ve kâr gösterilmez.'+(rec.method==='estimate'?' Fotoğraf tahmini olduğu belirtilir.':rec.method==='model'?' Modelden hesaplanan fiyatın ön tahmin olduğu belirtilir.':'')+'</p>'+
    '<div class="buttons"><button class="btn border" id="commitOffer">'+icon('save')+'Kaydet</button><button class="btn primary" id="commitPDF">'+icon('file-down')+'Kaydet ve PDF indir</button></div>');
  const read=()=>{
    const raw=$('actual').value.trim(),a=number(raw),ok=!raw||Number.isFinite(a)&&a>=0&&a<=1e12;
    const actual=raw?Math.round(a*100)/100:null;
    $('actual').classList.toggle('bad',!ok);
    const real=calc.net-Math.round(actual*100);
    set('realProfit',!ok?'Tutarı kontrol edin':raw?money(real):'—');
    $('realProfit').style.color=!raw?'':real<0?'var(--red)':'var(--green)';
    if(!ok)return null;
    return {...rec,actual,customer:$('client').value.trim(),note:$('note').value.trim()};
  };
  $('actual').oninput=read;read();
  const doSave=pdf=>{
    const r=read();if(!r){$('actual').focus();return}
    if(!persist(r))return;
    if(pdf)toPDF(r,$('commitPDF'));else{closeDialog();notify('Teklif kaydedildi.')}
  };
  on('commitOffer',()=>doSave(false));on('commitPDF',()=>doSave(true));
}
function renderRecords(){
  const needle=$('search').value.trim().toLocaleLowerCase('tr');
  const visible=records.filter(r=>[r.data.product,r.customer,r.id,r.data.material].join(' ').toLocaleLowerCase('tr').includes(needle));
  $('history').innerHTML=visible.length?visible.map(r=>{
    const c=offerTotals(r),real=r.actual!==null,profit=real?c.net-Math.round(r.actual*100):c.profit;
    return '<article class="card record" data-key="'+esc(r.id)+'"><div class="rec-info"><h2>'+esc(r.data.product)+'</h2>'+
      '<p>'+esc(r.customer||'Müşteri belirtilmedi')+' · '+esc(r.id)+'</p><p>'+dateText(r.created)+' · '+r.data.qty+' adet · '+esc(r.data.material)+'</p></div>'+
      '<div class="price"><strong>'+money(c.gross)+'</strong><p class="'+(profit<0?'negative':'positive')+'">'+(real?'Gerçekleşen':'Tahmini')+' kâr '+money(profit)+'</p></div>'+
      '<div class="buttons"><button class="btn border small" data-act="open">Düzenle</button>'+
      [['actual','coins','Gerçek maliyeti gir'],['pdf','file-down','PDF indir'],['copy','copy','Kopyasını aç'],['delete','trash-2','Sil']].map(([a,i,l])=>'<button class="iconbtn" id="'+a+r.id+'" title="'+l+'" aria-label="'+l+'" data-act="'+a+'">'+icon(i)+'</button>').join('')+'</div></article>';
  }).join(''):'<div class="card empty">'+icon('files')+'<h2>'+(needle?'Eşleşen teklif yok':'Henüz teklif kaydetmediniz')+'</h2><p>'+(needle?'Başka bir ad veya numara deneyin.':'Hesaplayıcıda Kaydet düğmesine dokunarak ilk teklifinizi oluşturun.')+'</p><a href="#hesapla" class="btn primary">Hesaplayıcıya dön</a></div>';
}
function handleRecord(e){
  const btn=e.target.closest('button[data-act]');if(!btn)return;
  const id=btn.closest('article').dataset.key,r=records.find(x=>x.id===id),act=btn.dataset.act;
  if(!r)return;
  if(act==='delete'){
    ask('Teklifi sil','“'+r.data.product+'” adlı teklif bu cihazdan silinsin mi?','Sil',()=>{
      const list=records.filter(x=>x.id!==id);
      if(saveStorage('records',list)){records=list;if(active?.id===id){active=null;refresh()}renderRecords();notify('Teklif silindi.')}
    });return;
  }
  if(act==='pdf'){toPDF(r,btn);return}
  const open=()=>{
    fillForm(r.data,r.method,act==='copy'?null:r,r.model);
    if(act==='copy'){priceMode='saved';active={...r,...currentRecord(),originalTotals:null,customer:r.customer,note:r.note,actual:null};dirty=true;refresh()}
    location.hash='hesapla';route();
    if(act==='actual')offerDialog();else notify(act==='copy'?'Yeni kopya açıldı.':'Teklif düzenlemeye açıldı.');
  };
  if(dirty||r.originalTotals)ask('Teklifi aç',(dirty?'Kaydedilmemiş değişiklikler kaybolacak. ':'')+
      (r.originalTotals?'Bu teklif önceki hesaplama yöntemiyle kaydedildi. Düzenleme ekranında güncel fiyat hesaplanır. Kaydedene kadar eski tutar korunur.':'Bu teklif açılsın mı?'),'Aç',open);
  else open();
}
function showSettings(config){
  settingsDraft=JSON.parse(JSON.stringify(config));settingsMaterial=config.values.material;
  $('company').value=config.company;$('contact').value=config.contact;
  $('prefmaterial').value=settingsMaterial;
  templateKeys.forEach(k=>$('pref'+k).value=tr(config.values[k]));
  ['price','density','speed'].forEach((k,i)=>$('pref'+k).value=tr(settingsDraft.materials[settingsMaterial][i]));
  prefToggle();
}
function saveMaterialInputs(){
  const vals=['price','density','speed'].map(k=>val('pref'+k));
  const bad=TSCore.invalid({...sample,price:vals[0],density:vals[1],speed:vals[2]});
  if(bad){$('pref'+bad).focus();notify(validationMessage(bad));return false}
  settingsDraft.materials[settingsMaterial]=vals;settingsDraft.auto[settingsMaterial]=$('follow').checked;return true;
}
function changeMaterial(){
  if(!saveMaterialInputs()){$('prefmaterial').value=settingsMaterial;return}
  settingsMaterial=$('prefmaterial').value;
  ['price','density','speed'].forEach((k,i)=>$('pref'+k).value=tr(settingsDraft.materials[settingsMaterial][i]));
  prefToggle();
}
function saveSettings(){
  if(!saveMaterialInputs())return;
  const d={...sample,material:settingsMaterial};templateKeys.forEach(k=>d[k]=val('pref'+k));
  const bad=TSCore.invalid(d);
  if(bad){notify(validationMessage(bad));$('pref'+bad).focus();return}
  const c=sanitizeSettings({...settingsDraft,values:d,company:$('company').value,contact:$('contact').value});
  if(saveStorage('settings',c)){settings=c;showSettings(c);notify('Ayarlar kaydedildi. Yeni hesaplarda uygulanacak.')}
}
function exportData(){
  download(new Blob([JSON.stringify({version:1,settings,records},null,2)],{type:'application/json'}),'TaiSoft_3D_Yedek_'+Date.now()+'.json');
}
async function importData(file){
  if(!file)return;
  try{
    if(file.size>6*1024*1024)throw Error();
    const b=JSON.parse(await file.text());
    if(b.version!==1||!Array.isArray(b.records)||b.records.length>5000)throw Error();
    const cfg=sanitizeSettings(b.settings),list=b.records.map(safeRecord);
    if(new Set(list.map(x=>x.id)).size!==list.length)throw Error();
    const additions=list.filter(x=>!records.some(r=>r.id===x.id));
    ask('Yedek içe aktarılsın mı?',additions.length+' yeni teklif eklenecek ve ayarlar yedekten alınacak. Aynı numaralı mevcut teklifler korunacak.','İçe aktar',()=>{
      const next=[...additions,...records];
      if(!saveStorage('records',next))return;
      records=next;renderRecords();
      if(saveStorage('settings',cfg)){settings=cfg;showSettings(cfg);notify('Yedek içe aktarıldı.')}
    });
  }catch{notify('Yedek dosyası açılamadı. Geçerli bir Tai_Soft 3D JSON yedeği seçin.')}
}
function guide(){
  showDialog('Kullanım rehberi','<div class="help"><h3>Ürün fotoğrafı</h3><p>Baskıya dokunun. Nesneler birleşiyorsa Renk veya Çiz ile ayırın. Ekle ve Sil ile düzeltip Sadece seçim görünümünde kontrol edin. Bilinen yüksekliği mm olarak girin. Yalnız seçili pikseller ölçüme alınır.</p><h3>Filament fiyatları</h3><p>Fiyatlar menüsünden stoklu tek makara fiyatlarını karşılaştırın. Belirli bir ürünü seçin veya birim fiyatı elle girin. Otomatik tutar en düşük izlenen stoklu üründen gelir. Eski teklifler fiyat değişiminden etkilenmez.</p>'+
    '<h3>STL/3MF Arşivi</h3><p>Ziyaretçiler yayınlanan modelleri arayabilir ve İncele ile 3D görünümü açabilir. Fiyat listeme ekle düğmesiyle model kartından veya 3D görüntüleyiciden seçim yapabilirsiniz. Model yüklemek ve fiyatları yönetmek için sağ üstten Yayıncı girişi yapın. Hesaplayıcıdan yüklediğiniz modeller de arşive eklenir. Tek ürüne ait STL ve 3MF dosyalarını alt klasörleriyle birlikte ZIP olarak yükleyin. ZIP tek kartta saklanır. İncele ile tüm seti açıp küçük görsellerden bir parçayı seçebilirsiniz. Özgün konum dosyalardaki koordinatları, Yan yana ise ayrılmış parçaları gösterir. Görselin altında Ürün adı ver seçeneğini kullanın. Kalemden baskı fotoğrafı ekleyebilir veya modelden tahmini baskı görünümü oluşturabilirsiniz. Önizlemeye dokunarak modeli döndürün, STL birimini kontrol edin veya 3MF ve ZIP içinden bir parça seçin. Doluluk, duvar, destek ve malzeme ayarlarını değiştirip Hesaba aktar ile ayrıntılı maliyeti görün.</p>'+
    '<h3>GitHub arşivi</h3><p>Yayınlanan modeller her cihazdan incelenebilir. Herkese açık GitHub deposundaki dosyalara internet üzerinden erişilebilir. Yayıncı girişi yalnızca depoya yazabilecek kişiler içindir. Bu oturumdayken yeni modeller herkese açık yayınlanır. Eski modelleri yayınlamak için ayrı onay verin. Depo yöneticileri, model kartındaki Cihazdan ve GitHub’dan sil düğmesiyle iki kopyayı birlikte kaldırabilir. Ek dosyaları olan ZIP’ler için ayrıca onay istenir. Paylaşımda ZIP’in tüm içeriği indirilebilir. Özel dosyalarınızı yayınlamayın. Yenileme sonrasında oturum bu tarayıcıda açık kalır. Oturumu kapatmak için STL/3MF Arşivi bölümünden Yayıncı çıkışı düğmesini kullanın.</p>'+
    '<h3>3D Fiyat Listesi</h3><p>Tüm fiyatlar sekmesinde yayınlanan tutarları görün. Listem sekmesinde seçtiğiniz modelleri ve toplamı inceleyin. Fiyatı beklenen modeller toplama dahil edilmez. Listemden çıkar yalnızca kendi seçiminizi kaldırır. Seçimler bu tarayıcıda saklanır. Yayıncı olarak Listeye ekle ile çalışma listenizi hazırlayın. Eski modellerin fiyatları veya değişiklikler için Fiyatları yayınla ile tutarları kontrol edip paylaşın. Adedi listeden değiştirin. Görüntüleyicide Listeyi güncelle ile özel ayarları kaydedin. Her satır ayrı bir baskı işi sayılır. Tahminleri dilimleyiciyle doğrulayın. Çalışma listeniz bu tarayıcıda saklanır. Modeller ve fiyat listesi JSON yedeğine dahil edilmez.</p>'+
    '<h3>Dilimleyici ekranı</h3><p>Toplam gramajı ve süreyi gösteren ekranı seçin. Okuma için özeti kırpmanız yararlı olur. Türkçe veya İngilizce değerleri kontrol edip aktarın.</p>'+
    '<h3>Elle giriş ve maliyetler</h3><p>Destekler dahil tek parçanın filamentini ve süresini yazın. Ondalıklar için virgül veya nokta kullanın. Binlik ayırıcı girmeyin. Fire karşılığı, tekrarlanan üretim maliyetinin başarı oranına bölünmesiyle bulunur.</p>'+
    '<h3>Teklif ve gerçek kâr</h3><p>Teklif oluştur ile müşteriyi ve teslim koşullarını ekleyin. Baskı tamamlandığında Tekliflerim bölümünden gerçek toplam maliyeti girin. Kâr, satış tutarından maliyet düşülerek hesaplanır.</p>'+
    '<h3>Veri saklama</h3><p>Ölçüm fotoğrafları ve kaydedilmemiş hesaplar sayfa yenilendiğinde silinir. Ürün kartına eklenen fotoğraf arşivde saklanır ve model yayınlandığında herkes tarafından görülebilir. Yedek dosyasında müşteri bilgileri bulunabilir.</p></div>');
}
let installEvent=null;
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvent=e});
window.addEventListener('appinstalled',()=>{$('install').hidden=true;installEvent=null});
async function installApp(){
  if(installEvent){const e=installEvent;installEvent=null;await e.prompt();return}
  showDialog('Uygulamayı yükle','<div class="help">'+(location.protocol==='file:'?'<p class="note">Tek dosyalık sürüm tarayıcıda çalışır. Uygulama olarak yüklemek için GitHub Pages adresini açın.</p>':'')+
    '<h3>Windows</h3><p>Chrome veya Edge’de adres çubuğundaki yükleme simgesini ya da tarayıcının uygulama yükleme menüsünü kullanın.</p>'+
    '<h3>Android</h3><p>Chrome menüsünde “Ana ekrana ekle” ve ardından “Yükle” seçeneğine dokunun.</p>'+
    '<h3>iPhone</h3><p>Safari’de Paylaş menüsünden “Ana Ekrana Ekle”yi seçin. Görünüyorsa “Web Uygulaması Olarak Aç”ı etkinleştirip Ekle’ye dokunun.</p>'+
    '<p class="hint">İlk kullanımda çevrimdışı dosyaların indirilmesi için sayfayı bir süre açık tutun.</p></div>');
}
function route(){
  const tabs=['hesapla','arsiv','teklifler','ayarlar'];
  const tab=tabs.includes(location.hash.slice(1))?location.hash.slice(1):'hesapla';
  for(const id of tabs)$(id).hidden=id!==tab;
  all('nav a').forEach(a=>{if(a.hash==='#'+tab)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
  if(tab==='teklifler')renderRecords();
  if(tab==='arsiv')ModelArchive.enter();
  window.scrollTo(0,0);
}
function init(){
  all('[data-ico]').forEach(el=>el.outerHTML=icon(el.dataset.ico));
  document.querySelector('.line-art').innerHTML='<svg viewBox="0 0 300 200" preserveAspectRatio="none" fill="none">'+Array.from({length:33},(_,i)=>'<path stroke="white" stroke-width="1" opacity=".33" d="M '+(5+i*4)+' 225 C 185 '+(175-i*5)+' 210 '+(235-i*4)+' 324 '+(6+i*5)+'"/>').join('')+'</svg>';
  ['grams','price','sale'].forEach(k=>$(k+'Slot').innerHTML=spec(k));
  $('material').innerHTML=materialOptions;
  $('expenseFields').innerHTML=expenseKeys.map(k=>spec(k)).join('');
  $('sellFields').innerHTML=spec('margin');
  $('defaults').innerHTML='<label class="field">Filament türü<select id="prefmaterial">'+materialOptions+'</select></label>'+templateKeys.map(k=>spec(k,'pref')).join('');
  $('prefprice').closest('label').insertAdjacentHTML('afterend','<div class="pref-auto full"><label><input type="checkbox" id="follow"> Stoklu en düşük fiyatı izle</label><span id="prefRate"></span></div>');
  $('prefmaterial').onchange=changeMaterial;
  showSettings(settings);fillForm(spiralExample(),'demo');
  if(readStorage('settings',null))fillForm({...freshValues(),product:'',grams:'',hours:0,minutes:0},'manual');
  all('#hesapla input:not([type=file]),#hesapla select').forEach(el=>el.addEventListener('input',()=>edited(el.id)));
  all('[data-mode]').forEach(btn=>btn.onclick=()=>setMode(btn.dataset.mode,true));
  for(const [id,n] of [['increase',1],['decrease',-1]])on(id,()=>{$('qty').value=Math.min(9999,Math.max(1,Math.floor(val('qty')||0)+n));edited('qty')});
  $('tiers').onclick=e=>{if(e.target.dataset.qty){$('qty').value=e.target.dataset.qty;edited('qty')}};
  on('new',newForm);on('newOffer',newForm);on('demo',loadDemo);on('offer',offerDialog);on('save',storeCurrent);
  on('pdf',()=>toPDF(currentRecord(),$('pdf')));on('help',guide);on('install',installApp);
  on('close',closeDialog);$('modal').oncancel=e=>{e.preventDefault();closeDialog()};
  on('saveSettings',saveSettings);on('restoreDefaults',()=>{showSettings(defaultConfig());notify('Örnek değerler getirildi. Uygulamak için ayarları kaydedin.')});
  on('backup',exportData);on('restore',()=>$('backupFile').click());$('backupFile').onchange=e=>{importData(e.target.files[0]);e.target.value=''};
  $('search').oninput=renderRecords;$('history').onclick=handleRecord;
  on('jump',()=>$('summary').scrollIntoView({behavior:'smooth',block:'start'}));
  if(window.IntersectionObserver)new IntersectionObserver(entries=>{$('jump').hidden=entries[0].isIntersecting},{threshold:0.1}).observe($('summary'));
  if(matchMedia('(display-mode: standalone)').matches||navigator.standalone)$('install').hidden=true;
  if(window.TSFiles)$('install').innerHTML=icon('smartphone')+'<span>Kurulum</span>';
  startRates();initMedia();initModels();ModelArchive.init();window.addEventListener('hashchange',route);route();
  if('serviceWorker' in navigator&&!window.TSFiles&&/^https?:$/.test(location.protocol)){
    navigator.serviceWorker.register('./sw.js',{scope:'./'}).catch(()=>notify('Çevrimdışı önbellek oluşturulamadı. İnternetle kullanabilirsiniz.'));
  }
}
init();
