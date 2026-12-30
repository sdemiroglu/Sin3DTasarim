'use strict';
const {deflateRawSync}=require('node:zlib');
const {readFileSync}=require('node:fs');
function zip(entries,store=false){
  const locals=[],central=[];let offset=0,cs=0;
  for(const [file,text] of Object.entries(entries)){
    const raw=Buffer.from(text),data=store?raw:deflateRawSync(raw),name=Buffer.from(file);
    let crc=-1;
    for(const byte of raw){crc^=byte;for(let j=0;j<8;j++)crc=(crc&1)?0xedb88320^(crc>>>1):crc>>>1}
    crc=(crc^-1)>>>0;
    const h=Buffer.alloc(30),dir=Buffer.alloc(46);
    h.writeUInt32LE(0x04034b50);h.writeUInt16LE(20,4);h.writeUInt16LE(store?0:8,8);h.writeUInt32LE(crc,14);
    h.writeUInt32LE(data.length,18);h.writeUInt32LE(raw.length,22);h.writeUInt16LE(name.length,26);
    dir.writeUInt32LE(0x02014b50);h.copy(dir,6,4,30);dir.writeUInt32LE(offset,42);
    locals.push(h,name,data);central.push(dir,name);offset+=30+name.length+data.length;cs+=46+name.length;
  }
  const e=Buffer.alloc(22);e.writeUInt32LE(0x06054b50);e.writeUInt16LE(central.length/2,8);e.writeUInt16LE(central.length/2,10);
  e.writeUInt32LE(cs,12);e.writeUInt32LE(offset,16);
  return Buffer.concat([...locals,...central,e]);
}

function mixed(){
  const sample=n=>readFileSync(__dirname+'/../assets/model/'+n);
  return zip({'Alt/Tek.stl':sample('disli.stl'),'İkili.3mf':sample('disli-seti.3mf')});
}
module.exports={zip,mixed};
