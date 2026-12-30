'use strict';
// Cihaz dışına dosya göndermeyen kamera, silüet ölçümü ve ekran okuma.
function initMedia(){
  on('take',()=>{
    if(/iPhone|iPad|Android|iPod/i.test(navigator.userAgent)||navigator.maxTouchPoints>1&&navigator.platform==='MacIntel')$('captureFile').click();
    else webcam();
  });
  on('upload',()=>{
    if(mode==='model'&&!ModelArchive.publishing())return;
    $(mode==='model'?'modelFile':'selectFile').click();
  });
  for(const id of ['selectFile','captureFile'])$(id).onchange=e=>{
    const file=e.target.files[0];e.target.value='';if(file)handlePhoto(file);
  };
  const box=$('drop');
  box.ondragover=e=>{e.preventDefault();box.classList.add('drag')};
  box.ondragleave=()=>box.classList.remove('drag');
  box.ondrop=e=>{
    e.preventDefault();box.classList.remove('drag');
    const files=[...e.dataTransfer.files];
    if(files.length>1){
      if(files.some(f=>/\.(stl|3mf|zip)$/i.test(f.name.trim())))ModelArchive.importMany(files);
      else notify('Tek hesap için bir fotoğraf bırakın.');
      return;
    }
    if(files[0])handlePhoto(files[0]);
  };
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
  if(/\.(stl|3mf|zip)$/i.test(file.name)){
    if(!ModelArchive.publishing()){notify('Model yüklemek için yayıncı girişi yapın.');return}
    pendingImage++;setMode('model');return loadModel(file);
  }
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
  const cfg=method==='demo'&&!active?freshValues():getData();
  const orig=resizePhoto(img,img.width,img.height,800);
  const ctx=orig.getContext('2d'),w=orig.width,h=orig.height,pixels=ctx.getImageData(0,0,w,h);
  let box=meta?.box??null,shape=null,result=null,lastMeta=null;
  const initialKind=meta?.kind||'round';
  showDialog('Baskıyı seç ve ölç',
    '<div class="media-grid photo-editor"><div class="mask-pane">'+
    '<div class="mask-tools" role="group" aria-label="Nesne seçimi">'+
    [['select','Seç','scan'],['color','Renk','focus'],['lasso','Çiz','pencil-line'],['add','Ekle','plus'],['erase','Sil','minus']].map(([id,label,k])=>'<button data-tool="'+id+'">'+icon(k)+label+'</button>').join('')+
    '</div><div id="toolGuide" class="sub"></div>'+
    '<div class="canvas-area"><canvas id="preview" aria-label="İstenen nesneye dokunun veya çevresini çizin"></canvas></div>'+
    '<div class="mask-actions"><label><input id="onlyMask" type="checkbox">Sadece seçim</label><button id="undoMask" disabled>'+icon('rotate-ccw')+'Geri al</button><button id="resetArea">Sıfırla</button></div>'+
    '<div id="segmentMsg" class="sub" role="status"></div>'+
    '<label class="range" id="thresholdRow">Renk eşiği<input type="range" min="6" max="185" value="'+(meta?.threshold??40)+'" id="threshold"></label>'+
    '<label class="range" id="brushRow" hidden>Fırça çapı<input type="range" min="3" max="60" step="1" value="18" id="brush"></label>'+
    '<div class="mask-tip">Yalnızca seçilen alan ölçülür. Arka planı ve gölgeleri kontrol edin. Yüksekliği milimetre olarak girin.</div></div>'+
    '<div><div class="grid">'+field('mmH','Gerçek yükseklik','mm',meta?.height??'','','Örn. 150')+
    field('mmW','Genişlik','mm',meta?.fixedWidth?meta.width:'','','Otomatik')+
    '<label class="field full">Kesit ve dolgu tipi<select id="kind"><option value="round">Yuvarlak kesitli parça</option><option value="vase">Açık ağızlı vazo veya kap</option><option value="prism">Sabit derinlikli parça</option></select></label>'+
    '<div id="depthSlot" class="full">'+field('depth','Gerçek derinlik','mm',meta?.depth??'','','Örn. 40')+'</div>'+
    field('wall','Duvar kalınlığı','mm',meta?.wall??1.2)+
    '<div id="fillSlot">'+field('fill','İç doluluk','%',meta?.fill??15)+'</div>'+
    '<label class="field">Filament türü<select id="photoMaterial">'+materialOptions+'</select></label>'+
    field('photoPrice','Filament fiyatı','₺/kg',Number.isFinite(cfg.price)?cfg.price:'')+
    field('photoDensity','Yoğunluk','g/cm³',meta?.density??cfg.density)+
    field('flow','Baskı hızı','g/sa',meta?.speed??cfg.speed)+'</div><p id="photoSource" class="hint"></p>'+
    '<div class="reading" aria-live="polite"><span id="reading">Ölçü bekleniyor</span><b id="liveAmount"></b></div><p class="hint">Hız için yazıcınızın saatte tükettiği ortalama filament miktarını kullanın.</p></div></div>'+
    '<div class="buttons"><button id="another" class="btn border">Başka fotoğraf</button><button class="btn primary" disabled id="applyPhoto">'+icon('check')+'Tahmini aktar</button></div>',true);
  $('kind').value=initialKind;$('photoMaterial').value=cfg.material;
  $('photoPrice').dataset.mode=method==='demo'&&!active?rateMode(cfg.material):priceMode;
  $('photoMaterial').onchange=()=>{
    $('photoPrice').dataset.mode=rateMode($('photoMaterial').value);
    const values=materialProfile($('photoMaterial').value);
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
    p.rateMode=$('photoPrice').dataset.mode;
    set('photoSource',priceHint(p.material,p.rateMode));
    result=TSCore.estimate(shape,p);
    if(!(p.price>=0&&p.price<=limits.price[1]))result=null;
    lastMeta={...p,shape};
    const calc=result&&calculate({...cfg,...p,grams:result.weight,hours:Math.floor(result.time/60),minutes:result.time%60});
    set('liveAmount',!calc?'':calc.error?'Ana formdaki giderleri kontrol edin.':cfg.qty+' adet · '+money(calc.gross));
    $('applyPhoto').disabled=!result;
    const issue=!shape?'Ürünü seçin.':!(height>0)?'Gerçek yüksekliği yazın.':kind==='prism'&&!(p.depth>0)?'Derinliği yazın.':'Ölçü, doluluk, fiyat ve hız değerlerini kontrol edin.';
    set('reading',result?'≈ '+tr(result.weight)+' g   ·   '+duration(result.time):issue);
  }
  let tool='select',seed=meta?.seed||null,algorithm=meta?.algorithm||'select',gesture=null,editedMask=!!meta?.editedMask;
  let mask=meta?.shape?.mask?.length===w*h?meta.shape.mask.slice():null;
  const undo=[],instructions={
    select:'Baskıya dokunun veya çevresinde bir kutu çizin.',
    color:'Baskının rengine dokunun. Benzer renkteki bitişik alanlar seçilir.',
    lasso:'Parmağınızı kaldırmadan ürünün dış kenarını çizin. Çizgi otomatik kapanır.',
    add:'Eksik kısımların üzerinden geçerek seçime ekleyin.',
    erase:'Gölgeyi, zemini veya istenmeyen kısmı silin.'
  };
  const issues={
    many:'Birden çok nesne var. Yalnızca fiyatlandırılacak baskıya dokunun.',
    none:'Ürün ayrıştırılamadı. Renk veya Çiz ile seçim yapın.',
    miss:'Bu noktada baskı bulunamadı. Ürüne dokunun veya kenarını çizin.',
    edge:'Seçim görüntü kenarına taşıyor. Ürünün çevresini çizin veya daha net bir fotoğraf kullanın.'
  };
  function snapshot(){
    return {mask:mask?.slice()||null,box,seed,algorithm,editedMask,threshold:val('threshold')};
  }
  function remember(s=snapshot()){
    if(undo.length>=12)undo.shift();
    undo.push(s);$('undoMask').disabled=false;
  }
  function displayMode(k){
    tool=k;
    all('[data-tool]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tool===k)));
    const brush=k==='add'||k==='erase';
    $('brushRow').hidden=!brush;$('thresholdRow').hidden=brush||k==='lasso';
    $('threshold').disabled=editedMask;
    set('toolGuide',instructions[k]);
    if(k!=='select')$('onlyMask').checked=false;
    draw();
  }
  function draw(temp=mask){
    if(!temp){c.putImageData(pixels,0,0);return}
    const output=c.createImageData(w,h),a=output.data,raw=pixels.data,only=$('onlyMask').checked;
    for(let i=0;i<temp.length;i++){
      const j=i*4;
      if(temp[i]){
        const x=i%w;
        const border=!only&&(x<2||x>=w-2||!temp[i-1]||!temp[i+1]||!temp[i+w]||!temp[i-w]||!temp[i-2]||!temp[i+2]||!temp[i+w*2]||!temp[i-w*2]);
        a[j]=border?0:raw[j];a[j+1]=border?142:raw[j+1];a[j+2]=border?255:raw[j+2];a[j+3]=255;
      }else if(!only){
        a[j]=raw[j]*.32+12;a[j+1]=raw[j+1]*.32+16;a[j+2]=raw[j+2]*.32+29;a[j+3]=255;
      }
    }
    c.putImageData(output,0,0);
  }
  function review(issue=''){
    shape=TSMask.measure(mask,w,h);
    if(!shape)mask=null;
    $('onlyMask').disabled=!shape;
    if(!shape)$('onlyMask').checked=false;
    $('threshold').disabled=editedMask;
    $('segmentMsg').classList.toggle('issue',!shape);
    set('segmentMsg',shape?('Seçilen alan · '+shape.pxWidth+' × '+shape.pxHeight+' px'+(shape.clipped?' · Kenarları kontrol edin.':'')):(issues[issue]||'Ölçüm için bir nesne seçin.'));
    draw();calculatePreview();
  }
  function analyze(){
    const found=TSMask.detect(pixels.data,w,h,val('threshold'),box,seed,algorithm);
    mask=found.mask||null;editedMask=false;
    review(found.issue);
  }
  const point=e=>{
    const rect=canvas.getBoundingClientRect();
    return [Math.max(0,Math.min(w-1,Math.floor((e.clientX-rect.left)*w/rect.width))),
            Math.max(0,Math.min(h-1,Math.floor((e.clientY-rect.top)*h/rect.height)))];
  };
  function outline(points,rect){
    draw();c.save();c.strokeStyle='#1dbdff';c.lineWidth=Math.max(2,w/180);c.lineJoin='round';
    if(rect){c.setLineDash([7,5]);c.strokeRect(...rect)}
    else{
      c.beginPath();c.moveTo(...points[0]);for(const p of points.slice(1))c.lineTo(...p);
      c.stroke();c.closePath();c.fillStyle='#1485ff40';c.fill();
    }
    c.restore();
  }
  canvas.onpointerdown=e=>{
    if(gesture||!e.isPrimary||e.button!==0)return;
    const start=point(e);
    gesture={id:e.pointerId,start,last:start,points:[start],before:snapshot(),
      stroke:tool==='add'||tool==='erase'?(mask?.slice()||new Uint8Array(w*h)):null};
    canvas.setPointerCapture(e.pointerId);
    if(gesture.stroke)move(e);
  };
  function move(e){
    if(!gesture||gesture.id!==e.pointerId)return;
    const g=gesture,p=point(e);
    if(g.stroke){
      const size=Math.max(1,Math.round(val('brush')*w/canvas.getBoundingClientRect().width/2));
      TSMask.brush(g.stroke,w,h,g.last,p,size,tool==='add'?1:0);
      draw(g.stroke);c.save();c.lineWidth=2;c.strokeStyle='white';c.beginPath();c.arc(...p,size,0,2*Math.PI);c.stroke();c.restore();
    }else if(tool==='lasso'){
      if(Math.hypot(p[0]-g.last[0],p[1]-g.last[1])>=1)g.points.push(p);
      outline(g.points);
    }else if(tool==='select')outline(null,[...g.start,p[0]-g.start[0],p[1]-g.start[1]]);
    g.last=p;
  }
  canvas.onpointermove=move;
  canvas.onpointercancel=()=>{gesture=null;draw()};
  canvas.onpointerup=e=>{
    if(!gesture||gesture.id!==e.pointerId)return;
    move(e);const g=gesture;gesture=null;
    const [x,y]=g.start,[u,v]=g.last;
    if(tool==='lasso'&&g.points.length<3){draw();set('toolGuide','Ürünün kenarı boyunca sürükleyerek seçim yapın.');return}
    remember(g.before);
    if(g.stroke||tool==='lasso'){
      mask=g.stroke||TSMask.polygon(w,h,g.points);seed=null;box=null;editedMask=true;review();return;
    }
    seed=[x,y];box=null;algorithm=tool;
    if(tool==='select'&&Math.abs(u-x)>9&&Math.abs(v-y)>9){
      box=[Math.min(x,u),Math.min(y,v),Math.max(x,u)+1,Math.max(y,v)+1];seed=null;
    }
    analyze();
  };
  $('threshold').onpointerdown=()=>remember();
  $('threshold').oninput=analyze;
  $('onlyMask').onchange=()=>draw();
  all('[data-tool]').forEach(b=>b.onclick=()=>displayMode(b.dataset.tool));
  on('undoMask',()=>{
    const s=undo.pop();if(!s)return;
    ({mask,box,seed,algorithm,editedMask}=s);$('threshold').value=s.threshold;
    $('undoMask').disabled=!undo.length;review();
  });
  on('resetArea',()=>{
    remember();$('threshold').value=40;$('onlyMask').checked=false;
    box=seed=null;algorithm='select';displayMode('select');analyze();
  });
  ['kind','mmH','mmW','depth','wall','fill','photoDensity','flow'].forEach(id=>$(id).oninput=calculatePreview);
  $('photoPrice').oninput=()=>{$('photoPrice').dataset.mode='manual';calculatePreview()};
  $('photoPrice').addEventListener('catalogchange',calculatePreview);
  on('another',()=>{closeDialog();setMode('photo');$('selectFile').click()});
  on('applyPhoto',()=>{
    if(!result||!shape||!mask)return;
    const cutout=newCanvas(shape.pxWidth,shape.pxHeight),ctx=cutout.getContext('2d');
    const cropped=ctx.createImageData(shape.pxWidth,shape.pxHeight);
    cropped.data.set(TSMask.cut(pixels.data,w,h,shape));ctx.putImageData(cropped,0,0);
    applyReading(url,'estimate',result.weight,result.time,{...lastMeta,thumbnail:cutout.toDataURL('image/png'),seed,algorithm,editedMask});
  });
  displayMode('select');
  if(mask)review();else analyze();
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
