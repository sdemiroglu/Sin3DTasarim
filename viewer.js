'use strict';
/* Çevrimdışı ortografik görüntüleyici. Derinlik tamponu, üst üste gelen yüzeyleri ayırır. */
const MeshView=(()=>{
  const home=()=>({yaw:-.67,pitch:.66,zoom:1});
  function draw(canvas,solids,bounds,cam=home(),quick=false){
    const w=canvas.width,h=canvas.height,c=canvas.getContext('2d');
    const image=c.createImageData(w,h),pixels=image.data;
    const depth=new Float32Array(w*h).fill(-Infinity);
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
        const red=144+125*lum+42*highlight,green=52+104*lum+48*highlight,blue=15+46*lum+53*highlight;
        const du=by/det,dv=-ay/det;
        for(let y=ymin;y<=ymax;y++){
          let u=(xmin-x0)*du-(y-y0)*bx/det,v=(xmin-x0)*dv+(y-y0)*ax/det;
          for(let x=xmin,t=y*w+x;x<=xmax;x++,t++,u+=du,v+=dv){
            if(u< -1e-6||v< -1e-6||u+v>1.000001)continue;
            const z=z0+u*az+v*bz;
            if(z<depth[t])continue;
            depth[t]=z;
            const j=t*4,light=.98+.065*z/h;
            pixels[j]=red*light;pixels[j+1]=green*light;pixels[j+2]=blue*light;pixels[j+3]=255;
          }
        }
      }
    }
    c.putImageData(image,0,0);
  }
  function poster(solids,bounds,cam=home()){
    const cv=newCanvas(396,360);draw(cv,solids,bounds,cam);
    return cv.toDataURL('image/png');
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
    return {update(ss,b){solids=ss;bounds=b;reset()},dispose(){if(frame)cancelAnimationFrame(frame)}};
  }
  return {draw,interactive,poster};
})();
