'use strict';
// Hacimler mm³, yüzeyler mm². 3MF ölçüleri okuyucuda mm'ye dönüşür.
const TSGeometry=(()=>{
  function bounds(solids){
    const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
    let faces=0,open=0,flipped=0,area=0,volume=0,flat=0;
    for(const s of solids){
      for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],s.lo[k]);hi[k]=Math.max(hi[k],s.hi[k])}
      faces+=s.faces??s.tri.length/9;open+=s.open;flipped+=s.flipped;area+=s.area;volume+=s.volume;
      if(!(s.volume>0))flat++;
    }
    return {lo,hi,faces,open,flipped,area,volume,flat};
  }
  function usage(cc,density,speed){
    if(![cc,density,speed].every(Number.isFinite)||density<.1||density>10||speed<.1||speed>5000)return null;
    const g=cc*density;
    if(g<.01||g>1000000||g/speed>10000)return null;
    return {weight:Math.round(g*100)/100,time:Math.max(1,Math.round(g/speed*60))};
  }
  function estimate(solids,b,{unit,scale,fill,wall,support,density,speed}){
    const factor=unit*scale/100;
    if(!Number.isFinite(factor)||!(scale>=.01&&scale<=10000&&unit>0))return {error:'Ölçeği %0,01 ile %10.000 arasında girin.'};
    const dims=b.hi.map((v,i)=>(v-b.lo[i])*factor);
    const measured={dims,volume:b.volume*factor**3/1000,area:b.area*factor**2/100};
    const reject=error=>({...measured,error});
    if(b.open||b.flipped||b.flat||!solids.length)return reject(b.open?'Açık veya ikiden fazla yüzeye bağlı kenarlar var. Modeli onarıp yeniden yükleyin.':b.flipped?'Bazı üçgenler ters yönde. Yüzey yönlerini düzeltip yeniden yükleyin.':'Model kapalı bir hacim oluşturmuyor.');
    if(![fill,wall,support].every(Number.isFinite)||fill<0||fill>100||wall<0||wall>100||support<0||support>500)
      return reject('Doluluk %0–100, duvar 0–100 mm ve destek %0–500 arasında olmalı.');
    // Eşdeğer iç hacim yaklaşımı. Küp veya kürede sabit içe ofseti verir.
    let plastic=0;
    for(const solid of solids){
      const volume=solid.volume*factor**3,area=solid.area*factor**2;
      const radius=3*volume/area;
      const thin=solid.hi.some((v,i)=>(v-solid.lo[i])*factor<=2*wall);
      const inside=thin?0:volume*Math.max(0,1-wall/radius)**3;
      plastic+=volume-inside*(1-fill/100);
    }
    const cc=plastic*(1+support/100)/1000;
    const r=usage(cc,density,speed);
    if(!r)return reject('Ağırlık veya süre hesaplanamadı. Birimi, doluluğu, yoğunluğu ve hızı kontrol edin.');
    return {...measured,...r,cc};
  }
  return {bounds,usage,estimate};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=TSGeometry;
