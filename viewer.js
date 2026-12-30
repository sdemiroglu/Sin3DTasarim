'use strict';
/* Çevrimdışı ortografik görüntüleyici. Derinlik tamponu, üst üste gelen yüzeyleri ayırır. */
const MeshView=(()=>{
  const home=()=>({yaw:-.67,pitch:.66,zoom:1});
  const palette=[[76,225,204],[173,166,252],[255,164,111],[255,142,153],[113,185,255],[230,202,105]];
  // ZIP dosyalarındaki bağımsız parçalar aynı koordinatlarda olabilir. Yalnızca
  // ekrandaki kopyaları kaydır. Ölçüm, fiyat ve özgün dosya aynı kalır.
  function stage(solids,bounds,spread=true){
    if(!spread||solids[0]?.group==null)return {solids,bounds};
    const map=new Map();
    for(const s of solids){
      if(!map.has(s.group))map.set(s.group,[]);
      map.get(s.group).push(s);
    }
    if(map.size<2)return {solids,bounds};
    const cam=home(),ca=Math.cos(cam.yaw),sa=Math.sin(cam.yaw),ce=Math.cos(cam.pitch),se=Math.sin(cam.pitch);
    const parts=Array.from(map.values(),ss=>{
      const {lo,hi}=TSGeometry.bounds(ss);
      const [x,y,z]=hi.map((v,i)=>v-lo[i]);
      return {ss,lo,x,y,z,w:x*ca-y*sa,h:(y*ca-x*sa)*se+z*ce};
    });
    const n=parts.length,W=parts.reduce((sum,p)=>sum+p.w,0)/n,H=parts.reduce((sum,p)=>sum+p.h,0)/n;
    const cols=Math.min(n,Math.max(1,Math.round(Math.sqrt(n*1.38*H/Math.max(W,1e-9)))));
    const gap=.095*Math.max(W,H),out=[];
    let top=0;
    for(let i=0;i<n;i+=cols){
      const row=parts.slice(i,i+cols),height=Math.max(...row.map(p=>p.h));
      let left=-(row.reduce((sum,p)=>sum+p.w+gap,0)-gap)/2;
      for(const p of row){
        const u=left+p.w/2,v=(top-height/2-p.z*ce/2)/se;
        const shift=[u*ca+v*sa-p.lo[0]-p.x/2,v*ca-u*sa-p.lo[1]-p.y/2,-p.lo[2]];
        const move=a=>a.map((v,j)=>v+shift[j]);
        for(const s of p.ss)out.push({...s,origin:move(s.origin),lo:move(s.lo),hi:move(s.hi)});
        left+=p.w+gap;
      }
      top-=height+gap;
    }
    return {solids:out,bounds:TSGeometry.bounds(out)};
  }
  function draw(canvas,solids,bounds,cam=home(),quick=false,print=false){
    const w=canvas.width,h=canvas.height,c=canvas.getContext('2d');
    const image=c.createImageData(w,h),pixels=image.data;
    const depth=new Float32Array(w*h).fill(-Infinity);
    const normal=print?new Int8Array(w*h*3):null;
    const ca=Math.cos(cam.yaw),sa=Math.sin(cam.yaw),ce=Math.cos(cam.pitch),se=Math.sin(cam.pitch);
    const center=bounds.lo.map((v,i)=>(v+bounds.hi[i])/2);
    let left=Infinity,right=-Infinity,top=-Infinity,bottom=Infinity;
    for(const s of solids){
      const p=s.tri,ox=s.origin[0]-center[0],oy=s.origin[1]-center[1],oz=s.origin[2]-center[2];
      for(let i=0;i<p.length;i+=3){
        const x=p[i]+ox,y=p[i+1]+oy,z=p[i+2]+oz;
        const u=x*ca-y*sa,v=(y*ca+x*sa)*se+z*ce;
        if(u<left)left=u;if(u>right)right=u;if(v<bottom)bottom=v;if(v>top)top=v;
      }
    }
    const scale=cam.zoom*Math.min(w*.83/Math.max(1e-9,right-left),h*.79/Math.max(1e-9,top-bottom));
    const dx=(w-(right+left)*scale)/2,dy=(h+(top+bottom)*scale)/2;
    const projected=new Float64Array(9);
    for(const s of solids){
      const tone=(s.group??s.tone??0)%palette.length,color=palette[tone];
      const p=s.tri,ox=s.origin[0]-center[0],oy=s.origin[1]-center[1],oz=s.origin[2]-center[2];
      for(let i=0;i<p.length;i+=9){
        for(let k=0;k<9;k+=3){
          const x=p[i+k]+ox,y=p[i+k+1]+oy,z=p[i+k+2]+oz;
          const t=y*ca+x*sa;
          projected[k]=dx+(x*ca-y*sa)*scale;
          projected[k+1]=dy-(t*se+z*ce)*scale;
          projected[k+2]=(z*se-t*ce)*scale;
        }
        const x0=projected[0],y0=projected[1],z0=projected[2];
        const x1=projected[3],y1=projected[4],x2=projected[6],y2=projected[7];
        const ax=x1-x0,ay=y1-y0,az=projected[5]-z0,bx=x2-x0,by=y2-y0,bz=projected[8]-z0;
        const det=ax*by-ay*bx;if(Math.abs(det)<1e-9)continue;
        const xmin=Math.max(0,Math.ceil(Math.min(x0,x1,x2))),xmax=Math.min(w-1,Math.floor(Math.max(x0,x1,x2)));
        const ymin=Math.max(0,Math.ceil(Math.min(y0,y1,y2))),ymax=Math.min(h-1,Math.floor(Math.max(y0,y1,y2)));
        if(xmin>xmax||ymin>ymax)continue;
        const nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=det;
        const inv=Math.sign(det)/Math.sqrt(nx*nx+ny*ny+nz*nz);
        const lambert=(-.41*nx-.76*ny+.50*nz)*inv;
        const rim=(1-nz*inv)**3;
        const highlight=Math.max(0,(-.25*nx-.45*ny+.856*nz)*inv)**24;
        const lum=Math.max(0,lambert*.74+.22)+rim*.1;
        const lit=.48+.56*lum,gloss=44*highlight;
        const red=color[0]*lit+gloss,green=color[1]*lit+gloss,blue=color[2]*lit+gloss;
        const du=by/det,dv=-ay/det;
        for(let y=ymin;y<=ymax;y++){
          let u=(xmin-x0)*du-(y-y0)*bx/det,v=(xmin-x0)*dv+(y-y0)*ax/det;
          for(let x=xmin,t=y*w+x;x<=xmax;x++,t++,u+=du,v+=dv){
            if(u< -1e-6||v< -1e-6||u+v>1.000001)continue;
            const z=z0+u*az+v*bz;
            if(z<depth[t])continue;
            depth[t]=z;
            if(print){
              pixels[t*4]=tone;
              normal[3*t]=Math.round(127*nx*inv);
              normal[3*t+1]=Math.round(127*ny*inv);
              normal[3*t+2]=Math.round(127*nz*inv);
              continue;
            }
            const j=t*4,light=.98+.065*z/h;
            pixels[j]=red*light;pixels[j+1]=green*light;pixels[j+2]=blue*light;pixels[j+3]=255;
          }
        }
      }
    }
    if(print)finishPrint(pixels,w,h,normal,depth,scale,dx,dy,ce,se,(center[2]-bounds.lo[2])*scale);
    c.putImageData(image,0,0);
  }
  // Katmanları ekran koordinatlarına değil parçanın gerçek Z eksenine göre çiz.
  // Küçük önizlemelerde seçilebilmesi için çizgi aralığı görsel olarak büyütülür.
  function finishPrint(pixels,w,h,normal,depth,scale,dx,dy,ce,se,base){
    const shadow=new Float32Array(w*h),temp=new Float32Array(w*h);
    const layer=2*Math.PI/Math.max(5.7,scale*.20),skin=2*Math.PI/Math.max(4.5,scale*.42);
    const samples=[];
    for(const radius of [5,17,48])for(let i=0;i<8;i++){
      const a=i*Math.PI/4+radius*.17;
      const x=Math.round(radius*Math.cos(a)),y=Math.round(radius*Math.sin(a));
      samples.push([x,y,x+y*w,1/radius]);
    }
    const {sin,cos,abs,max,min,sqrt,round}=Math,empty=-Infinity;
    for(let y=0,t=0;y<h;y++)for(let x=0;x<w;x++,t++){
      const z=depth[t];if(z===empty)continue;
      const height=max(0,(dy-y)*ce+z*se+base);
      const sx=round(x+height*.24),sy=round(y+height*(ce-.28*se));
      if(sx>=0&&sy>=0&&sx<w&&sy<h){
        const j=sy*w+sx;
        shadow[j]=max(shadow[j],.42/(1+height*.009));
      }
      const nx=normal[3*t]/127,ny=normal[3*t+1]/127,nz=normal[3*t+2]/127;
      let occ=0;
      for(let i=0;i<samples.length;i++){
        const s=samples[i],dz=depth[t+s[2]]-z;
        if(!(dz>empty))continue;
        const dist=dz*s[3],facing=(nx*s[0]+ny*s[1])*s[3]+nz*dist;
        occ+=max(0,facing/sqrt(1+dist*dist)-.08)/(1+abs(dz)*.007);
      }
      const up=abs(nz*se-ny*ce),top=max(0,min(1,(up-.9)*12));
      const v=(dy-y)*se-z*ce;
      const phase=height*layer,track=((x-dx)*.78+v*.626)*skin;
      const rib=(.056*sin(phase)-.037*cos(2*phase))*(1-top)+top*(.036*sin(track)-.016*cos(2*track));
      const light=max(0,-.51*nx-.77*ny+.38*nz);
      const spec=max(0,-.31*nx-.46*ny+.832*nz)**17;
      const bounce=max(0,.85*nx-.39*ny-.24*nz)**3;
      const grain=(((t*1664525+(t%337)*1327217885)>>>12)%127-63)*.00045;
      const shade=max(.29,1-occ*.06)*(.93+.07*min(1,height/38));
      const a=(.36+.64*light+rib+grain)*shade;
      const glint=(41*spec+39*bounce+12*(1-nz)**3)*shade;
      const j=t*4,color=palette[pixels[j]],lit=.12+.94*a;
      pixels[j]=color[0]*lit+glint;pixels[j+1]=color[1]*lit+glint;
      pixels[j+2]=color[2]*lit+glint;pixels[j+3]=255;
    }
    // Baskının tabana düşen gölgesini yumuşat.
    function blur(src,out,width,height,step,stride,r){
      for(let i=0;i<height;i++){
        const start=i*stride;let sum=0;
        for(let x=-r;x<width;x++){
          if(x+r<width)sum+=src[start+(x+r)*step];
          if(x>r)sum-=src[start+(x-r-1)*step];
          if(x>=0)out[start+x*step]=sum/(2*r+1);
        }
      }
    }
    for(const r of [10,15,9]){
      blur(shadow,temp,w,h,1,w,r);blur(temp,shadow,h,w,w,1,r);
    }
    for(let t=0;t<shadow.length;t++)if(!pixels[t*4+3]&&shadow[t]>.003){
      pixels[4*t]=46;pixels[4*t+1]=32;pixels[4*t+2]=30;pixels[4*t+3]=255*shadow[t];
    }
  }
  function poster(solids,bounds,cam=home()){
    const scene=stage(solids,bounds);
    const cv=newCanvas(1024,768);draw(cv,scene.solids,scene.bounds,cam,false,true);
    const out=newCanvas(576,432),c=out.getContext('2d');
    c.imageSmoothingQuality='high';c.drawImage(cv,0,0,out.width,out.height);
    return out.toDataURL('image/png');
  }
  function interactive(cv){
    let cam=home(),solids,bounds,grab=null,frame=0;
    function redraw(){
      if(frame)cancelAnimationFrame(frame);
      frame=requestAnimationFrame(()=>{
        frame=0;
        const fast=grab&&bounds.faces>20000;
        cv.width=fast?410:820;cv.height=fast?290:580;
        draw(cv,solids,bounds,cam,fast);
      });
    }
    function zoom(x){cam.zoom=Math.min(4,Math.max(.42,cam.zoom*x));redraw()}
    function reset(){cam=home();redraw()}
    cv.onpointerdown=e=>{
      if(grab||e.button!==0)return;
      cv.setPointerCapture(e.pointerId);grab={id:e.pointerId,x:e.clientX,y:e.clientY,...cam};
    };
    cv.onpointermove=e=>{
      if(!grab||e.pointerId!==grab.id)return;
      cam.yaw=grab.yaw+(e.clientX-grab.x)*.012;
      cam.pitch=grab.pitch+(e.clientY-grab.y)*.012;redraw();
    };
    cv.onlostpointercapture=cv.onpointerup=cv.onpointercancel=e=>{
      if(e.pointerId===grab?.id){grab=null;redraw()}
    };
    cv.onkeydown=e=>{
      if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','-','Home'].includes(e.key))return;
      e.preventDefault();
      if(e.key==='Home'){reset();return}
      if(e.key==='+'||e.key==='-'){zoom(e.key==='+'?1.2:1/1.2);return}
      if(e.key==='ArrowLeft'||e.key==='ArrowRight')cam.yaw+=e.key==='ArrowLeft'?-.17:.17;
      else cam.pitch+=e.key==='ArrowUp'?-.17:.17;
      redraw();
    };
    on('modelZoomIn',()=>zoom(1.2));on('modelZoomOut',()=>zoom(1/1.2));on('modelReset',reset);
    return {update(ss,b,spread=true){({solids,bounds}=stage(ss,b,spread));reset()},dispose(){if(frame)cancelAnimationFrame(frame)}};
  }
  return {draw,interactive,poster,stage};
})();
