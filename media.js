'use strict';
// Cihaz dışına dosya göndermeyen kamera, silüet ölçümü ve ekran okuma.
function initMedia(){
  on('take',()=>{
    if(/iPhone|iPad|Android|iPod/i.test(navigator.userAgent)||navigator.maxTouchPoints>1&&navigator.platform==='MacIntel')$('captureFile').click();
    else webcam();
  });
  on('upload',()=>$('selectFile').click());
  for(const id of ['selectFile','captureFile'])$(id).onchange=e=>{
    const file=e.target.files[0];e.target.value='';if(file)handlePhoto(file);
  };
  const box=$('drop');
  box.ondragover=e=>{e.preventDefault();box.classList.add('drag')};
  box.ondragleave=()=>box.classList.remove('drag');
  box.ondrop=e=>{e.preventDefault();box.classList.remove('drag');if(e.dataTransfer.files[0])handlePhoto(e.dataTransfer.files[0])};
  document.addEventListener('paste',e=>{
    if($('modal').open||$('hesapla').hidden)return;
    const f=e.clipboardData?.files?.[0];if(f?.type.startsWith('image/')){e.preventDefault();handlePhoto(f)}
  });
}
function loadImg(url){
  return new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=reject;i.src=url});
}
function newCanvas(w,h){
  const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));return c;
}
function resizePhoto(src,w,h,longSide){
  const factor=Math.min(1,longSide/Math.max(w,h));
  const c=newCanvas(w*factor,h*factor),ctx=c.getContext('2d');
  ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(src,0,0,c.width,c.height);return c;
}
let pendingImage=0;
async function handlePhoto(file){
  const m=mode==='ocr'?'ocr':'photo',serial=++pendingImage;
  if(file.size>35*1024*1024||!file.size||!file.type.startsWith('image/')||file.type.includes('svg')){
    notify('En fazla 35 MB boyutunda bir fotoğraf veya ekran görüntüsü seçin.');return;
  }
  const url=URL.createObjectURL(file);
  try{
    const img=await loadImg(url);
    if(img.width<30||img.height<30||img.width*img.height>85000000)throw Error('size');
    const c=resizePhoto(img,img.width,img.height,m==='ocr'?2400:1280);
    if(serial===pendingImage)await openMedia(c.toDataURL('image/jpeg',m==='ocr'?.98:.93),m);
  }catch(err){notify('Bu görüntü açılamadı. JPG, PNG veya WebP biçiminde bir dosya deneyin.')}
  finally{URL.revokeObjectURL(url)}
}
async function webcam(){
  let stream=null,ended=false;
  const stop=()=>{ended=true;stream?.getTracks().forEach(t=>t.stop());document.removeEventListener('visibilitychange',hide)};
  const hide=()=>{if(document.hidden)closeDialog()};
  showDialog('Kameradan çek','<video id="liveCamera" autoplay muted playsinline></video><p class="hint" id="camInfo">Kamera izni bekleniyor…</p><div class="buttons"><button class="btn border" id="altFile">Dosya seç</button><button id="snap" class="btn primary" disabled>'+icon('camera')+'Çek</button></div>',false,stop);
  document.addEventListener('visibilitychange',hide);
  on('altFile',()=>{closeDialog();$('selectFile').click()});
  try{
    stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080}},audio:false});
    if(ended){stop();return}
    const video=$('liveCamera');video.srcObject=stream;await video.play();
    if(ended)return;
    $('snap').disabled=false;
    set('camInfo','Ürünün tamamını veya baskı özetini net biçimde kadraja alın.');
    on('snap',()=>{
      if(!video.videoWidth)return;
      const c=resizePhoto(video,video.videoWidth,video.videoHeight,2048);
      const url=c.toDataURL('image/jpeg',.96);closeDialog();openMedia(url,mode);
    });
  }catch{
    if(!ended){$('liveCamera').hidden=true;set('camInfo','Kamera açılamadı. İzinleri kontrol edin veya bir dosya seçin.')}
    stop();
  }
}
async function openMedia(url,m,meta=null){
  const img=await loadImg(url);
  if(m==='ocr')readScreen(img,url);
  else measurePhoto(img,url,meta);
}

function measurePhoto(img,url,meta){
  const cfg=method==='demo'&&!active?settings.values:getData();
  const orig=resizePhoto(img,img.width,img.height,600);
  const ctx=orig.getContext('2d'),w=orig.width,h=orig.height,pixels=ctx.getImageData(0,0,w,h);
  let box=meta?.box??null,shape=null,result=null,lastMeta=null;
  const initialKind=meta?.kind||'round';
  showDialog('Fotoğraftan ölçüm',
    '<p>Yüksekliği girin ve mavi sınırı kontrol edin. Arka plan seçildiyse ürünün çevresinde sürükleyerek ölçüm alanını daraltın.</p>'+
    '<div class="media-grid"><div><div class="canvas-area"><canvas id="preview" aria-label="Algılanan silüet ve seçim alanı"></canvas></div>'+
    '<label class="range">Eşik<input type="range" min="10" max="190" value="'+(meta?.threshold??45)+'" id="threshold"><button id="resetArea" type="button">Sıfırla</button></label>'+
    '<div id="segmentMsg" class="sub" role="status"></div><div class="note info">Tek fotoğraftan iç yapı ve destekler ölçülemez. Düz bir fonda, tam karşıdan çekilmiş tek bir ürün kullanın.</div></div>'+
    '<div><div class="grid">'+field('mmH','Gerçek yükseklik','mm',meta?.height??'','','Örn. 150')+
    field('mmW','Genişlik','mm',meta?.fixedWidth?meta.width:'','','Otomatik')+
    '<label class="field full">Kesit ve dolgu tipi<select id="kind"><option value="round">Yuvarlak kesitli parça</option><option value="vase">Açık ağızlı vazo veya kap</option><option value="prism">Sabit derinlikli parça</option></select></label>'+
    '<div id="depthSlot" class="full">'+field('depth','Gerçek derinlik','mm',meta?.depth??'','','Örn. 40')+'</div>'+
    field('wall','Duvar kalınlığı','mm',meta?.wall??1.2)+
    '<div id="fillSlot">'+field('fill','İç doluluk','%',meta?.fill??15)+'</div>'+
    '<label class="field">Filament türü<select id="photoMaterial">'+materialOptions+'</select></label>'+
    field('photoPrice','Filament fiyatı','₺/kg',Number.isFinite(cfg.price)?cfg.price:'')+
    field('photoDensity','Yoğunluk','g/cm³',meta?.density??cfg.density)+
    field('flow','Baskı hızı','g/sa',meta?.speed??cfg.speed)+'</div>'+
    '<div class="reading" aria-live="polite"><span id="reading">Ölçü bekleniyor</span><b id="liveAmount"></b></div><p class="hint">Hız için yazıcınızın saatte tükettiği ortalama filament miktarını kullanın.</p></div></div>'+
    '<div class="buttons"><button id="another" class="btn border">Başka fotoğraf</button><button class="btn primary" disabled id="applyPhoto">'+icon('check')+'Tahmini aktar</button></div>',true);
  $('kind').value=initialKind;$('photoMaterial').value=cfg.material;
  $('photoMaterial').onchange=()=>{
    const values=settings.materials[$('photoMaterial').value];
    ['photoPrice','photoDensity','flow'].forEach((k,i)=>$(k).value=tr(values[i]));
    calculatePreview();
  };
  const canvas=$('preview'),c=canvas.getContext('2d');canvas.width=w;canvas.height=h;canvas.classList.toggle('tall',h>w);
  function calculatePreview(){
    const kind=$('kind').value;
    $('depthSlot').hidden=kind!=='prism';$('fillSlot').hidden=kind==='vase';
    const height=val('mmH'),auto=shape&&height>0?height*shape.pxWidth/shape.pxHeight:0;
    $('mmW').placeholder=auto>0?tr(Math.round(auto*10)/10):'Otomatik';
    const fixedWidth=!!$('mmW').value.trim();
    const p={height,width:fixedWidth?val('mmW'):auto,depth:kind==='prism'?val('depth'):null,
      kind,wall:val('wall'),fill:kind==='vase'?0:val('fill'),density:val('photoDensity'),speed:val('flow'),fixedWidth,box,threshold:val('threshold')};
    p.price=val('photoPrice');p.material=$('photoMaterial').value;
    result=TSCore.estimate(shape,p);
    if(!(p.price>=0&&p.price<=limits.price[1]))result=null;
    lastMeta={...p,shape};
    const calc=result&&calculate({...cfg,...p,grams:result.weight,hours:Math.floor(result.time/60),minutes:result.time%60});
    set('liveAmount',!calc?'':calc.error?'Ana formdaki giderleri kontrol edin.':cfg.qty+' adet · '+money(calc.gross));
    $('applyPhoto').disabled=!result;
    const issue=!shape?'Ürünü seçin.':!(height>0)?'Gerçek yüksekliği yazın.':kind==='prism'&&!(p.depth>0)?'Derinliği yazın.':'Ölçü, doluluk, fiyat ve hız değerlerini kontrol edin.';
    set('reading',result?'≈ '+tr(result.weight)+' g   ·   '+duration(result.time):issue);
  }
  function draw(area){
    c.putImageData(pixels,0,0);
    if(shape){
      const im=c.getImageData(0,0,w,h),d=im.data;
      const mask=shape.mask;
      for(let i=0;i<mask.length;i++){
        if(!mask[i])continue;
        if(!mask[i-1]||!mask[i+1]||!mask[i+w]||!mask[i-w]||!mask[i+2*w]||!mask[i-2*w]){
          d[i*4]=15;d[i*4+1]=100;d[i*4+2]=255;
        }
      }
      c.putImageData(im,0,0);
    }
    if(area){
      const [x,y,x2,y2]=area;
      c.fillStyle='#111a3c52';c.beginPath();c.rect(0,0,w,h);c.rect(x,y,x2-x,y2-y);c.fill('evenodd');
      c.strokeStyle='#2264e9';c.lineWidth=3;c.setLineDash([7,5]);c.strokeRect(x,y,x2-x,y2-y);
    }
  }
  function analyze(){
    shape=TSCore.segment(pixels.data,w,h,val('threshold'),box);draw(box);
    if(shape&&(shape.pxHeight<3||shape.pxWidth<3))shape=null;
    set('segmentMsg',!shape?'Sınır bulunamadı. Eşiği azaltın veya daha sade bir fon kullanın.':
      shape.clipped?'Sınır görüntü kenarına değiyor. Alanı daraltın veya yeniden çekin.':'Mavi çizgi ürünün görünen sınırını gösterir.');
    calculatePreview();
  }
  let anchor=null;
  const pointer=e=>{
    const rect=canvas.getBoundingClientRect();
    return [Math.round(Math.min(w,Math.max(0,w*(e.clientX-rect.left)/rect.width))),
            Math.round(Math.min(h,Math.max(0,h*(e.clientY-rect.top)/rect.height)))];
  };
  const region=e=>{const [x,y]=pointer(e),[a,b]=anchor;return [Math.min(a,x),Math.min(b,y),Math.max(a,x),Math.max(b,y)]};
  canvas.onpointerdown=e=>{anchor=pointer(e);canvas.setPointerCapture(e.pointerId)};
  canvas.onpointermove=e=>{if(anchor)draw(region(e))};
  canvas.onpointercancel=()=>{anchor=null;draw(box)};
  canvas.onpointerup=e=>{if(!anchor)return;const r=region(e);anchor=null;if(r[2]-r[0]>8&&r[3]-r[1]>8)box=r;analyze()};
  $('threshold').oninput=analyze;
  on('resetArea',()=>{box=null;$('threshold').value=45;analyze()});
  ['kind','mmH','mmW','depth','wall','fill','photoPrice','photoDensity','flow'].forEach(id=>$(id).oninput=calculatePreview);
  on('another',()=>{closeDialog();setMode('photo');$('selectFile').click()});
  on('applyPhoto',()=>{if(result)applyReading(url,'estimate',result.weight,result.time,lastMeta)});
  analyze();
}

function ocrCanvas(img,extra=false){
  const factor=Math.min(2.4,2200/Math.max(img.width,img.height));
  const c=newCanvas(img.width*factor,img.height*factor),ctx=c.getContext('2d');
  ctx.drawImage(img,0,0,c.width,c.height);
  const im=ctx.getImageData(0,0,c.width,c.height),a=im.data;
  let light=0;
  for(let i=0;i<a.length;i+=16)light+=a[i+1];
  const dark=light*16/a.length<134;
  for(let i=0;i<a.length;i+=4){
    const y=.299*a[i]+.587*a[i+1]+.114*a[i+2];
    const v=dark?255-y:y;
    const intensity=extra?(v>96?255:0):(v-115)*1.6+115;
    a[i]=a[i+1]=a[i+2]=intensity;
  }
  ctx.putImageData(im,0,0);return c;
}
async function readScreen(img,url){
  let worker,workerURL,dead=false,timer;
  const stop=()=>{
    dead=true;clearTimeout(timer);if(worker)worker.terminate();
    if(workerURL)URL.revokeObjectURL(workerURL);
  };
  showDialog('Ekran görüntüsünü oku',
    '<div class="media-grid"><div><img id="screen" class="ocr-preview" alt="Yüklenen baskı özeti"></div><div>'+
    '<p id="ocrStatus" role="status">Okuyucu hazırlanıyor…</p><progress id="progress" max="100" value="3"></progress>'+
    '<div class="grid inputs"><div class="full">'+field('readG','Toplam filament','g','','','Gram')+'</div>'+
    field('readH','Saat','sa','','','0')+field('readM','Dakika','dk','','','0')+'</div>'+
    '<details><summary>Okunan metni incele</summary><pre id="ocrText"></pre></details>'+
    '<p class="hint">Dilimleyicide birden fazla parça varsa değerleri tek parçaya uyarlayın. Eksik veya yanlış alanları elle düzeltebilirsiniz.</p></div></div>'+
    '<div class="buttons"><button class="btn border" id="againScreen">Başka görsel</button><button id="applyOCR" disabled class="btn primary">'+icon('check')+'Onayla ve aktar</button></div>',true,stop);
  $('screen').src=url;
  const validate=()=>{
    const d={...sample,grams:val('readG'),hours:val('readH'),minutes:val('readM')};
    $('applyOCR').disabled=!!TSCore.invalid(d);return d;
  };
  const modified=new Set();
  for(const k of ['readG','readH','readM'])$(k).oninput=()=>{modified.add(k);validate()};
  on('againScreen',()=>{closeDialog();setMode('ocr');$('selectFile').click()});
  on('applyOCR',()=>{const d=validate();if(!TSCore.invalid(d))applyReading(url,'ocr',d.grams,d.hours*60+d.minutes)});
  const failed=()=>{
    if(dead)return;
    set('ocrStatus','Otomatik okuma tamamlanamadı. Değerleri yazarak devam edebilirsiniz.');
    $('progress').hidden=true;stop();
  };
  timer=setTimeout(failed,90000);
  try{
    const folder='assets/ocr/';
    const [,core,runner,tur,eng]=await Promise.all([
      addScript(folder+'tesseract.min.js'),fileBytes(folder+'tesseract-core-lstm.wasm.js'),fileBytes(folder+'worker.min.js'),
      fileBytes(folder+'tur.traineddata.gz'),fileBytes(folder+'eng.traineddata.gz')]);
    if(dead)return;
    workerURL=URL.createObjectURL(new Blob([core,';\n',runner],{type:'application/javascript'}));
    worker=await Tesseract.createWorker([{code:'tur',data:tur},{code:'eng',data:eng}],1,{
      cacheMethod:'none',workerPath:workerURL,workerBlobURL:false,corePath:'./assets/ocr/tesseract-core-lstm.wasm.js',
      errorHandler:failed,
      logger:p=>{
        if(dead)return;
        if(p.status==='recognizing text'){
          set('ocrStatus','Gramaj ve süre okunuyor…');$('progress').value=30+Math.round(69*p.progress);
        }else if(p.status==='initializing api')$('progress').value=27;
        else if(p.status==='loading language traineddata')$('progress').value=15;
      }
    });
    if(dead){worker.terminate();return}
    await worker.setParameters({tessedit_pageseg_mode:'6',preserve_interword_spaces:'1',user_defined_dpi:'300'});
    let text=(await worker.recognize(ocrCanvas(img))).data.text;
    if(dead)return;
    let parsed=TSCore.parseSlicer(text);
    if(!parsed.weight||!parsed.time){
      await worker.setParameters({tessedit_pageseg_mode:'11'});
      if(dead)return;
      const retry=(await worker.recognize(ocrCanvas(img,true))).data.text;
      if(dead)return;
      const found=TSCore.parseSlicer(retry);
      if((!parsed.weight&&found.weight)||(!parsed.time&&found.time)){
        parsed.weight??=found.weight;parsed.time??=found.time;text+='\n'+retry;
      }
    }
    set('ocrText',text||'Metin bulunamadı.');
    if(parsed.weight&&!modified.has('readG'))$('readG').value=tr(parsed.weight);
    if(parsed.time){
      if(!modified.has('readH'))$('readH').value=Math.floor(parsed.time/60);
      if(!modified.has('readM'))$('readM').value=parsed.time%60;
    }
    $('progress').hidden=true;
    set('ocrStatus',parsed.weight&&parsed.time?'Okuma tamamlandı. Aktarmadan önce değerleri kontrol edin.':'Bazı değerler okunamadı. Özeti kırpıp tekrar deneyin veya alanları doldurun.');
    validate();stop();
  }catch(err){if(!dead){console.warn('Ekran okuma hatası',err);failed()}}
}
