'use strict';
// Ürün kimlikleri ve bağlantılar yalnızca uygulamayla gelen listeden alınır.
const TSCatalog=(()=>{
  const day=86400000;
  function merge(base,next,now=Date.now()){
    if(next?.version!==1||next.currency!=='TRY'||next.grams!==1000||!Array.isArray(next.offers)||
      next.offers.length>125||!next.offers.length)throw Error('Geçersiz fiyat listesi');
    const offers=base.offers.map(x=>({...x})),seen=new Set();
    let count=0;
    for(const entry of next.offers){
      const item=offers.find(x=>x.id===entry.id);
      if(!item)continue;
      const {attempt,checked,cents,status}=entry;
      const at=Date.parse(attempt),when=Date.parse(checked);
      if(seen.has(entry.id)||item.kind!==entry.kind||!['ok','out','error'].includes(status)||
        !Number.isFinite(at)||at>now+day||typeof attempt!=='string'||
        (status!=='error'&&(!Number.isFinite(when)||when>at||typeof checked!=='string'))||
        (status==='ok'&&(at!==when||!Number.isSafeInteger(cents)||cents<5000||cents>2500000))||
        (status==='out'&&cents!==null))throw Error('Geçersiz fiyat satırı');
      seen.add(entry.id);
      if(at<Date.parse(item.attempt))continue;
      if(status==='error'){
        if(item.status!=='out')item.status='error';
        item.attempt=attempt;
      }else Object.assign(item,{attempt,checked,cents,status});
      count++;
    }
    if(!seen.size)throw Error('Eşleşen ürün yok');
    return {book:{...base,offers},count};
  }
  function list(book,kind){
    const valid=book.offers.filter(i=>i.kind===kind&&i.status!=='out'&&Number.isSafeInteger(i.cents));
    const newest=Math.max(...valid.filter(i=>i.status==='ok').map(i=>Date.parse(i.checked)));
    const live=valid.filter(i=>i.status==='ok'&&Date.parse(i.checked)>=newest-day);
    const use=live.length?live:valid;
    return [...use].sort((a,b)=>a.cents-b.cents||a.id.localeCompare(b.id));
  }
  const pick=(book,kind)=>list(book,kind)[0]||null;
  function resolve(book,kind,mode){
    if(mode==='auto')return pick(book,kind);
    if(mode==='saved'||mode==='manual')return null;
    return book.offers.find(x=>x.kind===kind&&x.id===mode)||null;
  }
  const expired=(row,now=Date.now())=>!row||row.status!=='ok'||!row.checked||now-Date.parse(row.checked)>3*day;
  return {merge,list,pick,resolve,expired};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=TSCatalog;

let market=typeof TS_RATES==='undefined'?null:TS_RATES, priceMode='auto';
const rateKey='taisoft.3d.fiyat.1';
try{
  const cached=JSON.parse(localStorage.getItem(rateKey));
  if(cached)market=TSCatalog.merge(market,cached).book;
}catch{}
function quoteRate(k){return TSCatalog.pick(market,k)}
function currentRate(k){const r=quoteRate(k);return r?r.cents/100:''}
function shortDate(s){return new Date(s).toLocaleDateString('tr-TR',{timeZone:'Europe/Istanbul',day:'2-digit',month:'2-digit',year:'numeric'})}
function rateMode(k){return k!=='Özel'&&settings.auto[k]?'auto':'manual'}
function materialProfile(k){
  const [manual,density,speed]=settings.materials[k];
  return [rateMode(k)==='auto'?currentRate(k):manual,density,speed];
}
function freshValues(){
  const d=settings.values,[price,density,speed]=materialProfile(d.material);
  return {...d,price,density,speed};
}
function spiralExample(){return {...sample,price:currentRate('PLA')}}
function priceHint(k,mode){
  if(mode==='saved')return 'Teklifteki kayıtlı fiyat';
  if(mode==='manual')return 'Elle girilen fiyat';
  const x=TSCatalog.resolve(market,k,mode);
  if(x?.status==='out')return x.label+' · Stok dışı. Başka bir fiyat seçin.';
  if(!x||!Number.isSafeInteger(x.cents))return 'Fiyat yok · Alış fiyatınızı girin';
  return (TSCatalog.expired(x)?'Önceki fiyat · ':'')+x.label+' · '+shortDate(x.checked);
}
function showRate(){
  const k=$('material').value,auto=priceMode==='auto',rate=TSCatalog.resolve(market,k,priceMode);
  set('rateName',priceHint(k,priceMode));
  set('rateKind',auto?'En düşük stoklu fiyat':priceMode==='saved'?'Sabit fiyat':priceMode==='manual'?'Kendi fiyatım':'Seçilen ürün');
  const stale=(auto||!!rate)&&TSCatalog.expired(rate);
  if(stale)set('rateKind',Number.isSafeInteger(rate?.cents)?'Son kayıtlı fiyat':'Fiyat gerekli');
  $('rateInfo').classList.toggle('stale',stale);
}
function prefToggle(){
  const k=settingsMaterial,can=k!=='Özel'&&!!quoteRate(k);
  $('follow').checked=can&&!!settingsDraft.auto[k];
  $('follow').disabled=!can;
  if($('follow').checked)$('prefprice').value=tr(currentRate(k));
  set('prefRate',!can?'Kendi alış fiyatınızı girin.':priceHint(k,'auto')+' · '+money(quoteRate(k).cents)+'/kg');
}
function followOffer(field,kind,mode){
  if(mode==='manual'||mode==='saved')return;
  const rate=TSCatalog.resolve(market,kind,mode);
  field.value=rate&&rate.status!=='out'&&Number.isSafeInteger(rate.cents)?tr(rate.cents/100):'';
  field.dispatchEvent(new Event('catalogchange'));
}
function mergeRates(data){
  const result=TSCatalog.merge(market,data);
  if(!result.count)return 'Daha yeni fiyat bulunamadı.';
  market=result.book;
  let cached=true;
  try{localStorage.setItem(rateKey,JSON.stringify(market))}catch{cached=false}
  followOffer($('price'),$('material').value,priceMode);
  if($('photoMaterial'))followOffer($('photoPrice'),$('photoMaterial').value,$('photoPrice').dataset.mode);
  if($('modelMaterial'))followOffer($('modelPrice'),$('modelMaterial').value,$('modelPrice').dataset.mode);
  if($('follow').checked)prefToggle();
  if($('marketList'))renderMarket();
  if(!$('arsiv').hidden)ModelArchive.render();
  refresh();
  const good=market.offers.filter(x=>x.status==='ok'&&!TSCatalog.expired(x)).length;
  return good+' stoklu ürün son 3 gün içinde doğrulandı.'+(cached?'':' Kalıcı kayıt için tarayıcı izni gerekiyor.');
}
let requestRates=null;
async function syncRates(show=false){
  if(location.protocol==='file:'){
    if(show)$('importRates').click();
    return;
  }
  if(navigator.onLine===false&&!show)return;
  if(!requestRates){
    requestRates=(async()=>{
      const ctrl=new AbortController(),limit=setTimeout(()=>ctrl.abort(),12000);
      try{
        const res=await fetch('./fiyatlar.json?ts='+Date.now(),{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:ctrl.signal});
        if(!res.ok)throw Error();
        const body=await res.text();if(body.length>95000)throw Error();
        return mergeRates(JSON.parse(body));
      }catch{return 'Yayınlanan listeye ulaşılamadı. Kayıtlı fiyatlar ve kontrol tarihleri korunuyor.'}
      finally{clearTimeout(limit)}
    })().finally(()=>requestRates=null);
  }
  const msg=await requestRates;
  if(show){if($('marketList'))renderMarket(msg);else notify(msg)}
}
function renderMarket(message=''){
  const kind=$('rateFilter').value;
  const sorted=TSCatalog.list(market,kind),best=sorted[0];
  const options=market.offers.filter(x=>x.kind===kind);
  options.sort((a,b)=>(a.status==='ok'?0:1)-(b.status==='ok'?0:1)||(a.cents??Infinity)-(b.cents??Infinity));
  $('marketList').innerHTML=options.map(x=>{
    const available=sorted.some(item=>item.id===x.id);
    const status=x.status==='out'?'Stok dışı':x.status==='error'?'Doğrulanamadı':TSCatalog.expired(x)?'Önceki kayıt':'Stokta';
    const link='<a target="_blank" rel="noreferrer noopener" href="'+esc(x.url)+'">'+esc(x.store)+' '+icon('arrow-up-right')+'</a>';
    return '<div class="rate-row"><div><strong>'+esc(x.label)+'</strong>'+link+'<small>'+status+' · '+(x.checked?shortDate(x.checked):'Tarih yok')+'</small></div>'+
      '<button class="btn border" data-offer="'+esc(x.id)+'" '+(!available?'disabled':'')+'>'+(x.cents?money(x.cents):'—')+(available?icon('plus'):'')+'</button></div>';
  }).join('')||'<div class="note">Özel filament için kendi fiyatınızı yazın.</div>';
  $('marketAuto').disabled=!best;set('marketAuto',best?'Otomatik fiyatı kullan · '+money(best.cents):'Stoklu ürün yok');
  set('marketNote',message);
}
function applyMarket(mode){
  const k=$('rateFilter').value;
  const r=mode==='auto'?quoteRate(k):TSCatalog.list(market,k).find(x=>x.id===mode);
  if(!r)return;
  closeDialog();
  if(k!==$('material').value){$('material').value=k;edited('material')}
  priceMode=mode;$('price').value=tr(r.cents/100);
  if(method==='demo')method='manual';
  dirty=true;refresh();notify(k+' · '+money(r.cents)+'/kg uygulandı.');
}
function marketDialog(){
  showDialog('Filament fiyatları',
    '<div class="market-top"><label class="field">Filament<select id="rateFilter">'+materialOptions+'</select></label>'+
    '<button class="btn border" id="syncNow">'+icon('refresh-cw')+(location.protocol==='file:'?'Liste yükle':'Listeyi yenile')+'</button></div>'+
    '<p class="hint">1 kg’lık tek makara satış fiyatları. Otomatik seçim, izlenen stoklu ürünlerin en düşük fiyatını kullanır. Kargo ve çoklu alım indirimi hariçtir.</p>'+
    '<div id="marketNote" role="status"></div><div id="marketList"></div>'+
    '<button class="btn primary wide" id="marketAuto"></button>'+
    '<div class="price-import"><button id="readPriceJson" class="btn text">'+icon('upload')+'Fiyat dosyası seç</button>'+
    '<button id="savePriceJson" class="btn text">'+icon('download')+'Listeyi indir</button></div>'+
    '<p class="hint">'+(location.protocol==='file:'?'Bu dosya kayıtlı fiyatlarla çalışır. Yeni fiyatlar için yayımlanmış fiyatlar listesini veya güncelleyicinin ürettiği fiyatlar.json dosyasını seçin.':'Listeyi yenile, bu sitede yayımlanan son fiyatları getirir. Satıcının sayfasını açmak için mağaza adına dokunun.')+'</p>');
  $('rateFilter').value=$('material').value;
  $('rateFilter').onchange=()=>renderMarket();
  on('syncNow',async()=>{const b=$('syncNow');b.disabled=true;set('marketNote','Liste kontrol ediliyor…');await syncRates(true);b.disabled=false;if(location.protocol==='file:')set('marketNote','')});
  on('readPriceJson',()=>$('importRates').click());
  on('savePriceJson',()=>download(new Blob([JSON.stringify(market,null,2)],{type:'application/json'}),'fiyatlar.json'));
  on('marketAuto',()=>applyMarket('auto'));
  $('marketList').onclick=e=>{const b=e.target.closest('[data-offer]');if(b&&!b.disabled)applyMarket(b.dataset.offer)};
  renderMarket();
}
function startRates(){
  on('chooseRate',marketDialog);
  $('importRates').onchange=async e=>{
    const file=e.target.files[0];e.target.value='';if(!file)return;
    let msg;
    try{if(file.size>95000)throw Error();msg=mergeRates(JSON.parse(await file.text()))}
    catch{msg='Geçersiz fiyat dosyası. Mevcut liste korundu.'}
    if($('marketList'))renderMarket(msg);else notify(msg);
  };
  $('prefprice').addEventListener('input',()=>{settingsDraft.auto[settingsMaterial]=false;$('follow').checked=false});
  $('follow').onchange=()=>{settingsDraft.auto[settingsMaterial]=$('follow').checked;prefToggle()};
  syncRates();
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncRates()});
  window.addEventListener('online',()=>syncRates());
  setInterval(()=>{if(!document.hidden)syncRates()},3600000);
}
