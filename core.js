/* Tai_Soft 3D – Hesap, metin ayrıştırma ve silüet ölçümü. DOM bağımlılığı yoktur. */
'use strict';
const TSCore = (() => {
  const cents = n => Math.round((n + Number.EPSILON) * 100);
  const sum = a => a.reduce((x,y)=>x+y,0);
  function number(value) {
    const s=String(value ?? '').trim();
    return /^(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(s) ? Number(s.replace(',', '.')) : NaN;
  }
  const limits = {
    qty:[1,9999,true], grams:[0.01,1000000], hours:[0,10000,true], minutes:[0,59,true],
    price:[0,1000000], watts:[0,100000], kwh:[0,10000], machine:[0,100000],
    failure:[0,99], work:[0,60000], wage:[0,100000], pack:[0,1000000],
    setup:[0,1000000], margin:[0,99], tax:[0,100], sale:[0,100000000],
    density:[0.1,10], speed:[0.1,5000]
  };
  function invalid(d) {
    for (const [key,[lo,hi,whole]] of Object.entries(limits)) {
      const v=d[key];
      if(key==='sale' && (v===''||v==null)) continue;
      if(!Number.isFinite(v)||v<lo||v>hi||(whole&&!Number.isInteger(v))) return key;
    }
    if(d.hours+d.minutes===0) return 'time';
    return '';
  }
  // Kuruş cinsinden satırlar toplanır, vergi ve kâr ayrı hesaplanır.
  function calculate(d) {
    const why=invalid(d);
    if(why) return {error:why};
    const n=d.qty, t=d.hours+d.minutes/60;
    const base=[d.grams*d.price/1000,t*d.watts*d.kwh/1000,t*d.machine];
    const loss=sum(base)*d.failure/(100-d.failure);
    const rows=[...base,loss,d.work*d.wage/60,d.pack].map(x=>cents(x*n));
    rows.push(cents(d.setup));
    const cost=sum(rows);
    const fullCost=(sum(base)+loss+d.work*d.wage/60+d.pack)*n+d.setup;
    const net=d.margin===0?cost:Math.max(cost,cents(fullCost*100/(100-d.margin)));
    const tax=Math.round(net*d.tax/100), gross=net+tax;
    const profit=net-cost;
    const atSale=d.sale==null||d.sale==='' ? null : Math.round(cents(d.sale)*n*100/(100+d.tax))-cost;
    if(!Number.isSafeInteger(gross)||gross>99999999999999) return {error:'overflow'};
    return {rows,cost,net,tax,gross,profit,atSale,unit:Math.round(gross/n)};
  }

  // "Toplam" satırlarına, model/silme kulesi gibi ara sonuçlardan önce bak.
  function parseSlicer(raw) {
    const lines=String(raw).toLowerCase().replace(/ı/g,'i').normalize('NFD').replace(/[\u0300-\u036f]/g,'')
      .replace(/[—–]/g,'-').replace(/(\d)[ ]*([.,])[ ]*(\d)/g,'$1$2$3')
      .replace(/(\d)[oO](?=\d|\s*(?:g|h|sa|dk)\b)/g,'$10')
      .replace(/\b[l|i](?=\d)/g,'1').split(/[\n\r]+/);
    let weight=null,time=null,ws=-Infinity,ts=-Infinity;
    for(let i=0;i<lines.length;i++){
      const l=lines[i].trim(),prev=lines[i-1]||'';
      let rank=/toplam|total|overall/.test(l)?20:/estimated|tahmini|baski suresi|print time|filament used/.test(l)?10:0;
      if(/model only|destek|support|tower|hazirlik|prepare|purge|flushed|remaining|kalan/.test(l)) rank-=12;
      if(/toplam|total/.test(prev)&&!/\d/.test(prev))rank+=8;
      const grams=[...l.matchAll(/(\d+(?:[.,]\d+)?)\s*(kg|grams?|g|gr)\b/g)];
      const labeled=l.match(/(?:filament|agirlik|weight|malzeme)[^\d]{0,32}[\[(]\s*g\s*[\])][:=\s]*(\d+(?:[.,]\d+)?)/);
      if(labeled) grams.push([null,labeled[1],'g']);
      for(const g of grams){
        const v=number(g[1])*(g[2]==='kg'?1000:1);
        const score=rank+(/filament|malzeme|weight/.test(l)?3:0);
        if(v>0&&v<=1000000&&score>=ws) {weight=cents(v)/100; ws=score}
      }
      let minutes=0;
      const colon=l.match(/(?:^|\D)(\d{1,4}):([0-5]\d)(?::([0-5]\d))?(?!\d)/);
      const unitParts=[...l.matchAll(/(\d+(?:[.,]\d+)?)\s*(days?|gun|d|hours?|hrs?|h|saat|sa|minutes?|mins?|m|dakika|dak|dk|seconds?|secs?|sn|s)(?=\b|\d)/g)];
      if(colon && (rank>0||/sure|time|duration|baski/.test(l)||colon[3]||lines.length===1)) {
        minutes=Number(colon[1])*60+Number(colon[2])+Number(colon[3]||0)/60;
      } else if(unitParts.length){
        const relevant=/sure|time|duration|baski|total|toplam/.test(l);
        const bareMinutes=/^\d+\s*m(?:\s*\d+\s*s)?$/.test(l);
        for(const [,v,u] of unitParts){
          const n=number(v);
          if(/^(?:gun|d|days?)$/.test(u)) minutes+=n*1440;
          else if(/^(?:hours?|hrs?|h|saat|sa)$/.test(u)) minutes+=n*60;
          else if(/^(?:s|sn|secs?|seconds?)$/.test(u)) { if(minutes||relevant) minutes+=n/60 }
          else if(u!=='m'||minutes>0||bareMinutes||(relevant&&!/filament|metre|length|uzunluk/.test(l))) minutes+=n;
        }
      }
      const score=rank+(/sure|time|duration/.test(l)?5:0);
      if(minutes>0&&minutes<600060&&score>=ts){time=Math.max(1,Math.round(minutes));ts=score}
    }
    return {weight,time};
  }

  // Ön plandaki en büyük bağlı bileşen. Varsayılan arka plan kenar piksellerinin medyanıdır.
  function segment(pixels,w,h,sensitivity,box) {
    const [left,top,right,bottom]=box||[0,0,w,h], count=w*h;
    const samples=[[],[],[]];
    for(let y=0;y<h;y+=2)for(let x=0;x<w;x+=2){
      if(x>w*.025&&x<w*.975&&y>h*.025&&y<h*.975) continue;
      for(let k=0;k<3;k++) samples[k].push(pixels[4*(y*w+x)+k]);
    }
    const bg=samples.map(a=>a.sort((a,b)=>a-b)[a.length>>1]);
    const mask=new Uint8Array(count),todo=new Int32Array(count);
    const limit=3*sensitivity*sensitivity;
    for(let y=top;y<bottom;y++)for(let x=left;x<right;x++){
      const i=y*w+x,j=i*4;
      if((pixels[j]-bg[0])**2+(pixels[j+1]-bg[1])**2+(pixels[j+2]-bg[2])**2>limit)mask[i]=1;
    }
    let best=null,high=0;
    for(let i=0;i<count;i++){
      if(mask[i]!==1)continue;
      let head=0,tail=1,sx=0,sy=0;
      mask[i]=2;todo[0]=i;
      const add=j=>{if(mask[j]===1){mask[j]=2;todo[tail++]=j}};
      while(head<tail){
        const j=todo[head++],x=j%w,y=j/w|0;
        sx+=x;sy+=y;
        if(x) add(j-1); if(x<w-1) add(j+1); if(y) add(j-w); if(y<h-1) add(j+w);
      }
      const score=tail*(1-0.8*Math.hypot(sx/tail/w-.5,sy/tail/h-.5));
      if(score>high){high=score;best=todo.slice(0,tail)}
    }
    if(!best||best.length<Math.max(30,(right-left)*(bottom-top)*.003))return null;
    mask.fill(0);
    let x0=w,x1=-1,y0=h,y1=-1;
    for(const i of best){
      mask[i]=1;
      const x=i%w,y=i/w|0;
      x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
    }
    let edgeX=0,edgeY=0;
    const spans=[];
    for(let y=y0;y<=y1;y++){
      let a=w,b=-1;
      for(let x=x0;x<=x1;x++){
        const i=y*w+x;if(!mask[i])continue;
        a=Math.min(a,x);b=Math.max(b,x);
        if(!x||!mask[i-1])edgeY++;
        if(x===w-1||!mask[i+1])edgeY++;
        if(!y||!mask[i-w])edgeX++;
        if(y===h-1||!mask[i+w])edgeX++;
      }
      spans.push(Math.max(0,b-a+1));
    }
    return {mask,box:[x0,y0,x1+1,y1+1],pxWidth:x1+1-x0,pxHeight:y1+1-y0,area:best.length,spans,edgeX,edgeY,
      clipped:!box&&(x0<2||y0<2||x1>w-3||y1>h-3)};
  }

  // mm, mm³, g/cm³, g/saat. Derinlik ve dolgu fotoğraftan ölçülemez.
  function estimate(shape,{height,width,depth,kind,wall,fill,density,speed}){
    if(!shape||![height,width,wall,density,speed].every(n=>n>0&&Number.isFinite(n))||
       height>5000||width>5000||wall>100||density>10||speed>5000||
       (kind==='prism'&&!(depth>0&&depth<=5000))||
       (kind!=='vase'&&!(fill>=0&&fill<=100)))return null;
    const sx=width/shape.pxWidth,sy=height/shape.pxHeight;
    let outer=0,inside=0;
    if(kind==='prism'){
      const area=shape.area*sx*sy,perim=shape.edgeX*sx+shape.edgeY*sy;
      outer=area*depth;
      inside=Math.max(0,area-perim*wall+4*wall*wall)*Math.max(0,depth-2*wall);
      if(2*wall>=Math.min(width,height))inside=0;
    }else{
      shape.spans.forEach((span,i)=>{
        const r=span*sx/2,top=i*sy;
        outer+=Math.PI*r*r*sy;
        const d=Math.max(0,Math.min(top+sy,height-wall)-Math.max(top,kind==='vase'?0:wall));
        inside+=Math.PI*Math.max(0,r-wall)**2*d;
      });
    }
    const volume=outer-Math.min(outer,inside)*(kind==='vase'?1:1-fill/100);
    const g=volume*density/1000;
    if(!Number.isFinite(g)||g<.01||g>1000000||g/speed>10000)return null;
    return {weight:cents(g)/100,time:Math.max(1,Math.round(g/speed*60)),volume:volume/1000};
  }
  return {number,limits,invalid,calculate,parseSlicer,segment,estimate};
})();
if(typeof module!=='undefined'&&module.exports) module.exports=TSCore;
