/* Tai_Soft 3D • Yerel model okuyucusu. Dosya içinden kod veya ağ isteği çalıştırmaz. */
'use strict';
function createMeshParser({inflateSync,SaxesParser}){
  // Kenar anahtarlarının tam sayı hassasiyeti ve sıkıştırılmış modellerin
  // güvenli açılması için işlem bütçesi. Ham dosya arşivine uygulanmaz.
  const MB=1048576,MAX_ITEMS=1500;
  const memory=Math.min(8,Math.max(1,globalThis.navigator?.deviceMemory||4));
  const xmlBudget=memory*128*MB;
  const MAX_FACES=Math.floor(Math.sqrt(Number.MAX_SAFE_INTEGER/2)/3);
  const expandedBudget=Math.min(MAX_FACES,memory*1000000);
  const units=new Map([['micron',.001],['millimeter',1],['centimeter',10],['inch',25.4],['foot',304.8],['meter',1000]]);
  const tooLarge='Modelin geometrisi bu cihazda işlenemeyecek kadar karmaşık. Daha az üçgenle dışa aktarın veya parçaları ayırın.';
  const invalid='Model verisi eksik veya bozuk. Dosyayı yeniden dışa aktarın.';
  const empty='Baskıya uygun bir üçgen ağı bulunamadı. Geometri içeren bir STL veya 3MF seçin.';
  class ModelError extends Error {}
  function check(cond,msg=invalid){if(!cond)throw new ModelError(msg)}
  const finite=n=>Number.isFinite(n)&&Math.abs(n)<=1e9;
  function num(s){
    const n=Number(s);
    check(typeof s==='string'&&s.trim().length>0&&finite(n));return n;
  }
  function id(s){
    check(typeof s==='string'&&/^\s*\+?\d+\s*$/.test(s)&&Number(s)<4294967295);
    return Number(s);
  }
  class Numbers{
    constructor(T=Float64Array){this.a=new T(96);this.length=0}
    put(x,y,z){
      if(this.length+3>this.a.length){
        const b=new this.a.constructor(this.a.length*2);b.set(this.a);this.a=b;
      }
      this.a[this.length++]=x;this.a[this.length++]=y;this.a[this.length++]=z;
    }
    get values(){return this.a.subarray(0,this.length)}
  }

  // Tüm koordinatlar hacim hesabına girmeden önce çift hassasiyetle işlenir.
  function stl(data){
    const view=new DataView(data.buffer,data.byteOffset,data.byteLength);
    const count=data.length>=84?view.getUint32(80,true):0;
    const size=84+50*count;
    if(count&&size<=data.length&&(size===data.length||data.length-size<512)){
      check(count<=MAX_FACES,tooLarge);
      // Büyük ikili STL'ler için dokuz koordinatın ikinci bir kopyasını tutma.
      return {view,count};
    }
    const header=new TextDecoder().decode(data.subarray(0,256)).trimStart();
    check(/^solid(\s|$)/i.test(header),'STL başlığı veya üçgen sayısı geçersiz. ASCII ya da ikili STL yükleyin.');
    const coords=new Numbers(),txt=new TextDecoder('utf-8').decode(data);
    const token=/\b(facet|vertex|endfacet|endsolid)\b(?:[ \t\r\n]+([+\-0-9.eE]+)[ \t\r\n]+([+\-0-9.eE]+)[ \t\r\n]+([+\-0-9.eE]+))?/gi;
    let n=-1,ends=0;
    for(const match of txt.matchAll(token)){
      switch(match[1].toLowerCase()){
        case 'facet':check(n===-1);n=0;break;
        case 'vertex':
          check(n>=0&&n<3);n++;
          check(coords.length<MAX_FACES*9,tooLarge);
          coords.put(num(match[2]),num(match[3]),num(match[4]));break;
        case 'endfacet':check(n===3);n=-1;break;
        case 'endsolid':check(n===-1);ends++;break;
      }
    }
    check(ends>0&&n===-1&&coords.length>0);
    return {xyz:coords.values};
  }

  const crcTable=Uint32Array.from({length:256},(_,k)=>{
    for(let i=0;i<8;i++)k=k&1?0xedb88320^(k>>>1):k>>>1;
    return k>>>0;
  });
  function crc(a){
    let c=-1;
    for(let i=0;i<a.length;i++)c=crcTable[(c^a[i])&255]^(c>>>8);
    return (c^-1)>>>0;
  }
  function pathFor(path,base=''){
    const clean=path.replace(/\\/g,'/').trim(),out=clean.startsWith('/')?[]:base.split('/').slice(0,-1);
    check(clean&&!clean.startsWith('//')&&!/[:#?\0]/.test(clean),'3MF içindeki dış dosya bağlantısı desteklenmiyor.');
    for(const part of clean.split('/')){
      if(!part||part==='.')continue;
      if(part==='..'){check(out.length>0);out.pop()}else out.push(part);
    }
    return out.join('/').toLowerCase();
  }
  // ZIP setlerinde yalnızca STL/3MF, 3MF içinde yalnızca gerekli XML kayıtlarını oku.
  function archive(data,bundle=false,budget={used:0}){
    const v=new DataView(data.buffer,data.byteOffset,data.length);
    const u16=i=>v.getUint16(i,true),u32=i=>v.getUint32(i,true);
    const end=data.length-22,utf=new TextDecoder(),entries=new Map();
    let e=end,extras=0;
    for(;e>=Math.max(0,end-65535);e--)if(u32(e)===0x06054b50&&e+u16(e+20)===end)break;
    check(e>=Math.max(0,end-65535),bundle?'ZIP arşivi açılamadı. Dosyayı yeniden sıkıştırın.':'3MF arşivi açılamadı. ZIP tabanlı bir 3MF model dosyası seçin.');
    const n=u16(e+10);let pos=u32(e+16);
    check(!u16(e+4)&&!u16(e+6)&&u16(e+8)===n&&n<=10000&&pos+u32(e+12)<=e,'Bölünmüş veya çok büyük ZIP arşivi desteklenmiyor.');
    const directory=pos;
    for(let i=0;i<n;i++){
      check(pos+46<=e&&u32(pos)===0x02014b50);
      const len=u16(pos+28),next=pos+46+len+u16(pos+30)+u16(pos+32);
      check(next<=e);
      const name=utf.decode(data.subarray(pos+46,pos+46+len)).replace(/\\/g,'/');
      if(bundle){
        check(!/^\/|^[a-z]:|[\x00-\x1f]|(?:^|\/)\.\.(?:\/|$)/i.test(name),'ZIP içinde geçersiz dosya yolu var.');
        check(!(u16(pos+8)&1),'Şifreli ZIP açılamıyor. Şifresiz bir arşiv seçin.');
      }
      const model=bundle?/\.(stl|3mf)$/i.test(name)&&!/(?:^|\/)(?:__MACOSX\/|\._)/i.test(name):
        /\.model$|(?:^|\/)_rels\/\.rels$/i.test(name);
      if(model){
        const key=bundle?name:pathFor(name);
        check(!entries.has(key),bundle?'ZIP içinde aynı yolda iki dosya var.':'3MF içinde aynı isimde iki model kaydı var.');
        entries.set(key,{offset:u32(pos+42),compressed:u32(pos+20),length:u32(pos+24),
          flags:u16(pos+8),method:u16(pos+10),crc:u32(pos+16)});
      }else if(bundle&&(!name.endsWith('/')||u32(pos+24)>0))extras++;
      pos=next;
    }
    function get(key){
      const part=entries.get(key);
      check(part,'3MF içindeki bir model bileşeni eksik.');
      const {offset:o,length,compressed,method,flags}=part;
      check(!(flags&1)&&(method===0||method===8),'Şifresiz ve standart ZIP sıkıştırması (Deflate veya Store) kullanın.');
      check(o+30<=directory&&u32(o)===0x04034b50&&u16(o+8)===method&&!(u16(o+6)&1));
      const from=o+30+u16(o+26)+u16(o+28);
      check(from+compressed<=directory);
      if(bundle)check(utf.decode(data.subarray(o+30,o+30+u16(o+26))).replace(/\\/g,'/')===key);
      budget.used+=length;
      check(length>0&&compressed>0&&(method!==0||compressed===length),'Arşivdeki kayıt uzunluğu geçersiz.');
      check(budget.used<=xmlBudget,'Açılan içerik cihaz belleği için çok büyük. Modeli daha az parçayla dışa aktarın.');
      const raw=data.subarray(from,from+compressed);
      const content=method===0?raw:inflateSync(raw,{out:new Uint8Array(length+1)});
      check(content.length===length&&crc(content)===part.crc,(bundle?'ZIP':'3MF')+' arşivi bozuk. Modeli yeniden dışa aktarın.');
      return content;
    }
    return {entries,get,extras};
  }
  function parseXml(data,start,finish=()=>{}){
    const parser=new SaxesParser(),stack=[];
    parser.on('doctype',()=>{throw new ModelError('3MF içerisinde DTD bildirimi desteklenmiyor.')});
    parser.on('opentag',tag=>{
      check(stack.length<80,'3MF içinde çok fazla iç içe etiket var.');
      const key=tag.name.split(':').pop().toLowerCase();
      start(key,tag.attributes,stack[stack.length-1]);stack.push(key);
    });
    parser.on('closetag',()=>{const key=stack.pop();finish(key,stack[stack.length-1])});
    const enc=data[0]===255&&data[1]===254?'utf-16le':data[0]===254&&data[1]===255?'utf-16be':'utf-8';
    const decoder=new TextDecoder(enc,{fatal:true});
    for(let i=0;i<data.length;i+=65536)parser.write(decoder.decode(data.subarray(i,i+65536),{stream:true}));
    parser.write(decoder.decode()).close();
  }

  const identity=[1,0,0,0,1,0,0,0,1,0,0,0];
  function transform(s,unit){
    if(s==null)return identity;
    const m=s.trim().split(/\s+/).map(num);check(m.length===12);
    for(let i=9;i<12;i++)m[i]*=unit;
    return m;
  }
  function compose(a,b){
    // 3MF satır vektörü düzeni. Önce bileşen, sonra üst nesne.
    const m=[];
    for(let i=0;i<12;i+=3)for(let j=0;j<3;j++){
      const v=a[i]*b[j]+a[i+1]*b[j+3]+a[i+2]*b[j+6]+(i===9?b[j+9]:0);
      check(finite(v));m.push(v);
    }
    return m;
  }
  function read3mf(data,budget){
    const {get,entries}=archive(data,false,budget),docs=new Map();
    let main='',faces=0,points=0,objects=0,references=0;
    if(entries.has('_rels/.rels'))parseXml(get('_rels/.rels'),(key,a)=>{
      if(key==='relationship'&&/\/3dmodel$/i.test(a.Type||'')){
        check(a.TargetMode!=='External'&&!main);
        main=pathFor(decodeURIComponent(a.Target));
      }
    });
    if(!main)main=entries.has('3d/3dmodel.model')?'3d/3dmodel.model':[...entries.keys()].find(x=>x.endsWith('.model'));
    check(main,empty);
    function document(path){
      if(docs.has(path))return docs.get(path);
      check(path.endsWith('.model')&&docs.size<256);
      let unit=0,current=null,vertices,indices;
      const doc={objects:new Map(),items:[]};
      parseXml(get(path),(key,a,parent)=>{
        if(key==='model'&&!parent){
          unit=units.get((a.unit||'millimeter').toLowerCase());
          check(unit,'3MF ölçü birimi tanınmadı. Modeli milimetre ile dışa aktarın.');
          doc.unit=a.unit||'millimeter';
        }else if(key==='object'&&parent==='resources'){
          check(unit&&!current&&++objects<12000);
          const oid=id(a.id);check(!doc.objects.has(oid));
          current={name:(a.name||a.partnumber||'').slice(0,96),type:a.type||'model',refs:[]};
          doc.objects.set(oid,current);
        }else if(key==='mesh'&&parent==='object'){
          check(current&&!current.xyz);
          vertices=new Numbers();indices=new Numbers(Uint32Array);
        }else if(key==='vertex'&&parent==='vertices'){
          check(++points<=expandedBudget*3,tooLarge);
          vertices.put(num(a.x)*unit,num(a.y)*unit,num(a.z)*unit);
        }else if(key==='triangle'&&parent==='triangles'){
          check(++faces<=expandedBudget,tooLarge);
          indices.put(id(a.v1),id(a.v2),id(a.v3));
        }else if((key==='component'&&parent==='components')||(key==='item'&&parent==='build')){
          check(++references<=50000,tooLarge);
          if(key==='item'&&['0','false'].includes(a.printable))return;
          const target=Object.keys(a).find(k=>k==='path'||k.endsWith(':path'));
          const ref={path:target?pathFor(decodeURIComponent(a[target]),path):path,
            oid:id(a.objectid),matrix:transform(a.transform,unit),name:(a.partnumber||'').slice(0,96)};
          (key==='item'?doc.items:current.refs).push(ref);
        }
      },(key,parent)=>{
        if(key==='mesh'&&parent==='object'){
          current.xyz=vertices.values;current.indices=indices.values;vertices=indices=null;
        }else if(key==='object'&&parent==='resources')current=null;
      });
      check(unit);
      docs.set(path,doc);
      return doc;
    }
    const root=document(main);
    check(root.items.length,empty);
    check(root.items.length<=MAX_ITEMS,tooLarge);
    const parts=[],active=new Set();
    let expanded=0,visits=0,skipped=0;
    function walk(ref,above,part,depth){
      const key=ref.path+'#'+ref.oid;
      check(depth<45&&!active.has(key),'Döngüsel veya çok derin 3MF parça bağlantısı.');
      check(++visits<=20000,tooLarge);
      const obj=document(ref.path).objects.get(ref.oid);
      check(obj,'3MF nesne bağlantısı bulunamadı.');
      if(!['model','solidsupport'].includes(obj.type)){skipped++;return}
      if(!part.name&&obj.name)part.name=obj.name;
      const m=compose(ref.matrix,above);
      if(obj.xyz){
        check(!obj.refs.length&&obj.indices.length>0,empty);
        expanded+=obj.indices.length/3;check(expanded<=expandedBudget,tooLarge);
        part.solids.push(analyze(obj.xyz,obj.indices,m));
      }else{
        check(obj.refs.length,empty);
        active.add(key);for(const r of obj.refs)walk(r,m,part,depth+1);active.delete(key);
      }
    }
    for(const item of root.items){
      const part={name:item.name,solids:[]};
      walk(item,identity,part,0);
      if(part.solids.length)parts.push(part);
    }
    check(parts.length,empty);
    for(const [i,part] of parts.entries())for(const s of part.solids)s.tone=i+1;
    return {format:'3MF',unit:root.unit,parts,skipped};
  }

  function analyze(xyz,indices,m,view,count){
    const n=view?count*3:indices?indices.length:xyz.length/3;
    check(n>=3&&n%3===0&&n<=MAX_FACES*3);
    const tri=new Float32Array(n*3),bits=new Uint32Array(tri.buffer);
    const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity],origin=[0,0,0];
    // Aynı yerdeki STL köşelerini eşleştir. Ortak kenarları ayrı üçgenler tekrarlayabilir.
    const slots=new Uint32Array(2**Math.ceil(Math.log2(n*1.4))),mask=slots.length-1;
    function vertex(i){
      const j=3*i;
      let hash=(Math.imul(bits[j],73856093)^Math.imul(bits[j+1],19349663)^Math.imul(bits[j+2],83492791))>>>0;
      hash=(hash^(hash>>>16))&mask;
      for(let probe=0;slots[hash];probe++){
        const k=slots[hash]-1,l=k*3;
        if(tri[j]===tri[l]&&tri[j+1]===tri[l+1]&&tri[j+2]===tri[l+2])return k;
        if(probe>12000)throw new ModelError(tooLarge);
        hash=(hash+1)&mask;
      }
      slots[hash]=i+1;return i;
    }
    const edges=new Float64Array(n);
    let ec=0;
    function edge(a,b){edges[ec++]=a<b?(a*n+b)*2:(b*n+a)*2+1}
    let volume6=0,area2=0,degenerate=0;
    for(let i=0;i<n;i+=3){
      for(let j=i;j<i+3;j++){
        const a=(indices?indices[j]:j)*3;
        if(!view)check(a+2<xyz.length,'3MF üçgeninde geçersiz köşe numarası.');
        const offset=96+(i/3)*50+(j-i)*12;
        const x=view?view.getFloat32(offset,true):xyz[a];
        const y=view?view.getFloat32(offset+4,true):xyz[a+1];
        const z=view?view.getFloat32(offset+8,true):xyz[a+2];
        for(let k=0;k<3;k++){
          const p=x*m[k]+y*m[k+3]+z*m[k+6]+m[k+9];
          check(finite(p));if(!j)origin[k]=p;
          if(p<lo[k])lo[k]=p;if(p>hi[k])hi[k]=p;
          tri[3*j+k]=(p-origin[k])||0;
        }
      }
      const j=3*i,ax=tri[j],ay=tri[j+1],az=tri[j+2];
      const bx=tri[j+3]-ax,by=tri[j+4]-ay,bz=tri[j+5]-az;
      const cx=tri[j+6]-ax,cy=tri[j+7]-ay,cz=tri[j+8]-az;
      const nx=by*cz-bz*cy,ny=bz*cx-bx*cz,nz=bx*cy-by*cx;
      const ar=Math.sqrt(nx*nx+ny*ny+nz*nz);
      if(!ar){degenerate++;continue}
      area2+=ar;volume6+=nx*ax+ny*ay+nz*az;
      const a=vertex(i),b=vertex(i+1),c=vertex(i+2);
      edge(a,b);edge(b,c);edge(c,a);
    }
    check(area2>0,empty);
    const sorted=edges.subarray(0,ec).sort();
    let open=0,flipped=0;
    for(let i=0;i<ec;){
      const key=Math.floor(sorted[i]/2);
      let j=i+1;
      while(j<ec&&Math.floor(sorted[j]/2)===key)j++;
      if(j-i!==2)open++;else if(sorted[i]===sorted[i+1])flipped++;
      i=j;
    }
    return {tri,origin,lo,hi,volume:Math.abs(volume6)/6,area:area2/2,open,flipped,degenerate};
  }
  function readSet(data){
    const budget={used:0},parts=[],{entries,get,extras}=archive(data,true,budget);
    check(entries.size,'ZIP içinde STL veya 3MF dosyası bulunamadı. Alt klasörler de tarandı.');
    check(entries.size<=MAX_ITEMS,tooLarge);
    let faces=0,skipped=0;
    const formats=new Set();
    for(const path of entries.keys()){
      const type=path.split('.').pop().toUpperCase();
      formats.add(type);
      try{
        const bytes=get(path);
        const parsed=type==='3MF'?read3mf(bytes,budget):parse(bytes,'STL');
        skipped+=parsed.skipped;
        for(const [i,part] of parsed.parts.entries()){
          check(parts.length<MAX_ITEMS,tooLarge);
          const label=path.replace(/\.(stl|3mf)$/i,'');
          const name=(label+(parsed.parts.length>1?' · '+(part.name||'Parça '+(i+1)):'')).slice(0,240);
          for(const solid of part.solids){
            faces+=solid.tri.length/9;check(faces<=expandedBudget,tooLarge);
            solid.group=parts.length;
          }
          parts.push({name,source:path.slice(0,512),type,solids:part.solids});
        }
      }catch(err){
        throw new ModelError(path.slice(0,140)+' · '+(err instanceof ModelError?err.message:'Dosya açılamadı. ZIP içeriğini kontrol edin.'));
      }
    }
    return {format:'ZIP',unit:'millimeter',parts,skipped,bundle:{files:entries.size,count:parts.length,formats:[...formats],extras}};
  }
  function parse(data,format){
    if(data instanceof ArrayBuffer)data=new Uint8Array(data);
    check(data instanceof Uint8Array&&data.length,'Boş olmayan bir model seçin.');
    if(format==='ZIP')return readSet(data);
    if(format==='3MF')return read3mf(data);
    check(format==='STL','STL, 3MF veya ZIP dosyası seçin.');
    const {xyz,view,count}=stl(data);
    return {format:'STL',unit:'millimeter',skipped:0,parts:[{name:'',solids:[analyze(xyz,null,identity,view,count)]}]};
  }
  function read(bytes,format){
    try{return {result:parse(bytes,format)}}
    catch(e){
      if(e instanceof ModelError)return {error:e.message};
      if(format==='ZIP')return {error:'ZIP arşivi okunamadı. Şifresiz bir arşiv seçin ve model dosyalarını kontrol edin.'};
      if(e instanceof RangeError)return {error:'Model verisi eksik veya cihaz belleği yetersiz. Daha küçük bir modelle tekrar deneyin.'};
      return {error:format==='3MF'?'3MF arşivi veya model kaydı geçersiz. Geometri içeren bir 3MF dosyası seçin.':'STL verisi okunamadı. Dosyayı ASCII ya da ikili STL olarak yeniden kaydedin.'};
    }
  }
  return {parse,ModelError,read};
}
// Node.js tests
if(typeof module!=='undefined'&&module.exports)module.exports=createMeshParser(require('./reader.js'));
