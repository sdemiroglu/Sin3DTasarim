'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const app=fs.readFileSync(__dirname+'/../models.js','utf8');
const files=['disli.stl','disli-seti.3mf'].map(name=>fs.readFileSync(__dirname+'/../assets/model/'+name));
function environment(Worker,options={}){
  const env={Worker,Blob,URL,TextDecoder,Uint8Array,ArrayBuffer,clearTimeout,atob,setTimeout,...options};
  vm.createContext(env);
  vm.runInContext(app,env,{filename:'models.js'});
  return env;
}
const stl=async(env)=>{
  const res=await env.modelWorker(files[0],'STL');
  assert.equal(res.format,'STL');assert.ok(Math.abs(res.parts[0].solids[0].volume-20453.063)<.002);
};
const multi=async(env)=>{
  const res=await env.modelWorker(files[1],'3MF');
  assert.equal(res.parts.length,2);assert.equal(res.parts[1].name,'Küçük dişli');
};
test('Dosya veya ağ isteği olmadan örnek modele, STL ve 3MF okuyucusuna ulaşılır',async()=>{
  const env=environment(undefined);
  assert.ok(Buffer.from(env.modelExampleBytes()).equals(files[1]));
  await stl(env);await multi(env);
});
test('Arka plan işçisi başlatılamazsa iki biçim de doğrudan okunur',async()=>{
  const env=environment(class {constructor(){throw Error('Worker kapalı')}});
  await multi(env);await stl(env);
});
test('İşçi açılışının gecikmesi sonsuz beklemeye neden olmaz',async()=>{
  const env=environment(class{terminate(){}},{setTimeout:(fn,ms)=>setTimeout(fn,ms===2800?12:ms)});
  await stl(env);await multi(env);
});
test('Arka planda iletişim kesilirse aktarılan model kaybolmaz',async()=>{
  let attempts=0,closed=0;
  class FailedWorker{
    constructor(){setImmediate(()=>this.onmessage({data:{ready:true}}))}
    postMessage(message,transfer){
      attempts++;structuredClone(message,{transfer:transfer||[]});
      setImmediate(()=>this.onmessageerror());
    }
    terminate(){closed++}
  }
  const env=environment(FailedWorker);
  const bytes=files[1].slice().buffer.slice(files[1].byteOffset,files[1].byteOffset+files[1].byteLength);
  const info=await env.modelWorker(bytes,'3MF');
  assert.equal(info.parts.length,2);assert.equal(bytes.byteLength,files[1].length);assert.equal(attempts,1);assert.equal(closed,1);
});
test('Hazırlanırken iptal edilen okuma, önceki hesabı etkilemeden sonlanır',async()=>{
  const env=environment(undefined),controller=new AbortController();
  const job=env.modelWorker(files[0],'STL',controller.signal);controller.abort();
  await assert.rejects(job,/iptal/);await multi(env);
});
test('Bozuk dosyada gerçek uyarı korunur ve sonraki geçerli 3MF açılır',async()=>{
  const env=environment(null);
  await assert.rejects(env.modelWorker(new Uint8Array([97,98]),'3MF'),/3MF arşivi/);
  await assert.rejects(env.modelWorker(new Uint8Array([97,98]),'STL'),/STL başlığı/);
  await multi(env);
});
test('Mobil dosya sağlayıcısında arrayBuffer yoksa veya hata verirse FileReader kullanılır',async()=>{
  const env=environment(null,{FileReader:class{
    readAsArrayBuffer(f){this.result=files[0];setImmediate(()=>this.onload())}
  }});
  for(const arrayBuffer of [undefined,async()=>{throw new Error('Okunamadı')}]){
    const bytes=await env.readModelFile({size:files[0].length,arrayBuffer},new AbortController().signal);
    assert.equal(bytes,files[0]);
  }
});
test('İşçi Blob kaynağını okuyup geometriyi döndürür ve orijinal dosyayı korur',async()=>{
  const {Worker}=require('node:worker_threads');
  let source=null,started=0;
  class ModelWorker{
    constructor(){
      source.text().then(text=>{
        this.thread=new Worker(
          'const {parentPort}=require("node:worker_threads");global.self=global;self.postMessage=(...args)=>parentPort.postMessage(...args);'+
          'parentPort.on("message",data=>self.onmessage({data}));\n'+text,{eval:true});
        this.thread.on('message',data=>{if(data.ready)started++;this.onmessage?.({data})});
        this.thread.on('error',error=>this.onerror?.(error));
      });
    }
    postMessage(m){this.thread.postMessage(m)}
    terminate(){this.thread?.terminate()}
  }
  const env=environment(ModelWorker,{URL:{createObjectURL(blob){source=blob;return 'blob:test'},revokeObjectURL(){}}});
  for(const [i,format] of ['STL','3MF','ZIP'].entries()){
    const input=i===2?require('./zip-fixture.js').mixed():files[i],blob=new Blob([input]);
    const result=await env.modelWorker(blob,format,new AbortController().signal);
    assert.equal(result.format,format);assert.equal(result.parts.length,i+1);
    assert.ok(Buffer.from(await blob.arrayBuffer()).equals(input));
  }
  assert.equal(started,3);assert.equal(vm.runInContext('threadUnavailable',env),false);
});
