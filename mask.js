/* Seçim motoru. Bütün işlemler görüntünün kendi piksel koordinatlarındadır. */
'use strict';
const TSMask=(()=>{
  function components(mask,w,h,seed=null,auto=false){
    const total=w*h,seen=new Uint8Array(total),queue=new Int32Array(total);
    const minimum=Math.max(12,Math.round(total*.00025));let best=null,second=0,n=0;
    const single=Array.isArray(seed);
    if(single&&(seed[0]<0||seed[0]>=w||seed[1]<0||seed[1]>=h))return {issue:'miss'};
    const start=single?seed[1]*w+seed[0]:0;
    const add=i=>{if(mask[i]&&!seen[i]){seen[i]=1;queue[n++]=i}};
    for(let i=start;i<(single?start+1:total);i++){
      if(!mask[i]||seen[i])continue;
      n=0;add(i);
      for(let head=0;head<n;head++){
        const j=queue[head],x=j%w;
        if(x>0)add(j-1);
        if(x<w-1)add(j+1);
        if(j>=w)add(j-w);
        if(j<total-w)add(j+w);
      }
      if(n<(single?8:minimum))continue;
      if(!best||n>best.length){
        if(best)second=best.length;
        best=queue.slice(0,n);
      }else second=Math.max(n,second);
    }
    if(!best)return {issue:single?'miss':'none'};
    if(auto&&!single&&second>=Math.max(minimum,Math.min(total*.0015,best.length*.01)))return {issue:'many'};
    const result=new Uint8Array(total);
    for(const i of best)result[i]=1;
    return {mask:result};
  }
  function median(v){v.sort((a,b)=>a-b);return v[v.length>>1]}
  function detect(p,w,h,threshold=40,box=null,seed=null,tool='select',strict=true){
    const [x0,y0,x1,y1]=box||[0,0,w,h],N=w*h;
    if(x0<0||y0<0||x1>w||y1>h||x1<=x0||y1<=y0)return {issue:'none'};
    const single=Array.isArray(seed);
    if(single&&(seed[0]<x0||seed[1]<y0||seed[0]>=x1||seed[1]>=y1))return {issue:'miss'};
    const samples=[[],[],[]];
    const sample=(x,y)=>{for(let k=0;k<3;k++)samples[k].push(p[(w*y+x)*4+k])};
    if(tool==='color'&&single){
      const [x,y]=seed;
      for(let j=Math.max(y-1,y0);j<Math.min(y+2,y1);j++)
        for(let i=Math.max(x-1,x0);i<Math.min(x+2,x1);i++)sample(i,j);
    }else{
      const margin=Math.max(1,Math.round(Math.min(w,h)*.018));
      for(let i=0;i<margin;i+=2){
        for(let x=0;x<w;x+=2){sample(x,i);sample(x,h-1-i)}
        for(let y=0;y<h;y+=2){sample(i,y);sample(w-1-i,y)}
      }
    }
    const [r,g,b]=samples.map(median);
    const candidate=new Uint8Array(N),limit=3*threshold*threshold;
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
      const i=y*w+x,j=4*i;
      const dr=p[j]-r,dg=p[j+1]-g,db=p[j+2]-b;
      const dist=dr*dr+dg*dg+db*db;
      if(tool==='color'&&single){
        if(dist<=limit)candidate[i]=1;
      }else{
        // Nötr bir gölgenin açık fondaki uzantısını azalt.
        const shift=(dr+dg+db)/3;
        const neutral=shift<0&&Math.max(dr,dg,db)-Math.min(dr,dg,db)<14&&r+g+b>460;
        if(dist>limit*(neutral?1.65:1))candidate[i]=1;
      }
    }
    const found=components(candidate,w,h,seed,strict);
    if(!found.mask)return found;
    const shape=measure(found.mask,w,h);
    if(!shape)return {issue:'none'};
    if(strict&&shape.clipped&&!box&&(!single||shape.area>N*.60||shape.touches>1))return {issue:'edge'};
    if(strict&&shape.area>N*.94)return {issue:'edge'};
    return {mask:found.mask,shape};
  }
  function measure(mask,w,h){
    if(!mask||mask.length!==w*h)return null;
    let x0=w,y0=h,x1=-1,y1=-1,edgeX=0,edgeY=0,area=0;
    const widths=new Uint32Array(h);
    for(let i=0;i<mask.length;i++){
      if(!mask[i])continue;
      const x=i%w,y=(i/w)|0;
      x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);
      widths[y]++;area++;
      if(!x||!mask[i-1])edgeY++;
      if(x===w-1||!mask[i+1])edgeY++;
      if(!y||!mask[i-w])edgeX++;
      if(y===h-1||!mask[i+w])edgeX++;
    }
    if(area<9||x1-x0<2||y1-y0<2)return null;
    const touches=Number(x0===0)+Number(y0===0)+Number(x1===w-1)+Number(y1===h-1);
    // Her satırda gerçek seçili piksel sayısı kullanılır. İç boşluklar ve silinen alanlar dışarıda kalır.
    return {mask,box:[x0,y0,x1+1,y1+1],pxWidth:x1-x0+1,pxHeight:y1-y0+1,area,
      spans:widths.slice(y0,y1+1),edgeX,edgeY,touches,clipped:touches>0};
  }
  function brush(mask,w,h,a,b,r,value){
    const dx=b[0]-a[0],dy=b[1]-a[1],steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/Math.max(1,r/3)));
    for(let j=0;j<=steps;j++){
      const cx=Math.round(a[0]+dx*j/steps),cy=Math.round(a[1]+dy*j/steps);
      for(let y=Math.max(0,cy-r);y<=Math.min(h-1,cy+r);y++){
        const span=Math.floor(Math.sqrt(Math.max(0,r*r-(y-cy)**2)));
        mask.fill(value,y*w+Math.max(0,cx-span),y*w+Math.min(w,cx+span+1));
      }
    }
    return mask;
  }
  function polygon(w,h,points){
    const mask=new Uint8Array(w*h);
    if(points.length<3)return mask;
    for(let y=0;y<h;y++){
      const hits=[],cy=y+.5;
      for(let i=0,j=points.length-1;i<points.length;j=i++){
        const [x1,y1]=points[j],[x2,y2]=points[i];
        if((y1<=cy&&y2>cy)||(y2<=cy&&y1>cy))hits.push(x1+(cy-y1)*(x2-x1)/(y2-y1));
      }
      hits.sort((a,b)=>a-b);
      for(let i=0;i+1<hits.length;i+=2)mask.fill(1,y*w+Math.max(0,Math.ceil(hits[i]-.5)),y*w+Math.min(w,Math.ceil(hits[i+1]-.5)));
    }
    return mask;
  }
  function cut(pixels,w,h,shape){
    if(!shape||shape.mask.length!==w*h)return null;
    const [left,top,right,bottom]=shape.box;
    const rgba=new Uint8ClampedArray(shape.pxWidth*shape.pxHeight*4);
    for(let y=top;y<bottom;y++)for(let x=left;x<right;x++){
      const i=y*w+x;if(!shape.mask[i])continue;
      const k=((y-top)*shape.pxWidth+x-left)*4;
      rgba[k]=pixels[i*4];rgba[k+1]=pixels[i*4+1];rgba[k+2]=pixels[i*4+2];rgba[k+3]=255;
    }
    return rgba;
  }
  return {detect,measure,components,brush,polygon,cut};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=TSMask;
