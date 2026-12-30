// STL / 3MF / ZIP yükleme için ağ erişimi gerekmez. Birincil ve yedek yol aynı ayrıştırıcıyı çalıştırır.
let meshDirectEngine=null,threadUnavailable=false;
const cancelMeshMessage='İşlem iptal edildi.';
function meshThreadEntry(){
  const engine=makeMeshEngine();
  self.onmessage=async({data})=>{
    let input=data.bytes;
    if(input instanceof Blob){
      try{input=await input.arrayBuffer()}catch{self.postMessage({retry:true});return}
    }
    const reply=engine.read(input,data.format);
    const transfer=[];
    if(reply.result)for(const part of reply.result.parts)for(const solid of part.solids)transfer.push(solid.tri.buffer);
    self.postMessage(reply,transfer);
  };
  self.postMessage({ready:true});
}
function modelWorker(bytes,format,signal){
  return new Promise((resolve,reject)=>{
    let thread=null,url=null,timer=0,settled=false,direct=false,started=false;
    function release(){
      clearTimeout(timer);
      if(thread){
        thread.onmessage=thread.onerror=thread.onmessageerror=null;
        try{thread.terminate()}catch{}
        thread=null;
      }
      if(url){try{URL.revokeObjectURL(url)}catch{}url=null}
    }
    function finish(reply){
      if(settled)return;
      settled=true;release();signal?.removeEventListener('abort',abort);
      if(reply.error)reject(new Error(reply.error));else resolve(reply.result);
    }
    function abort(){finish({error:cancelMeshMessage})}
    function useDirect(){
      if(settled||direct)return;
      direct=true;threadUnavailable=true;release();
      // İlk çizim ve varsa iptal olayı için tarayıcıya sıra ver.
      timer=setTimeout(async()=>{
        if(settled||signal?.aborted)return abort();
        try{
          if(!meshDirectEngine)meshDirectEngine=makeMeshEngine();
          const input=bytes instanceof Blob?await readModelFile(bytes,signal||new AbortController().signal):bytes;
          if(!settled)finish(meshDirectEngine.read(input,format));
        }catch{
          finish({error:'Model bu tarayıcıda okunamadı. Dosyayı cihazınıza indirip güncel bir tarayıcıyla açın.'});
        }
      },20);
    }
    if(signal?.aborted)return abort();
    signal?.addEventListener('abort',abort,{once:true});
    try{
      if(threadUnavailable||typeof Worker!=='function'||typeof URL.createObjectURL!=='function')return useDirect();
      const code=["'use strict';\n",makeMeshEngine.toString(),'\n(',meshThreadEntry.toString(),')();'];
      url=URL.createObjectURL(new Blob(code,{type:'text/javascript'}));
      thread=new Worker(url);
      timer=setTimeout(useDirect,2800);
      thread.onerror=event=>{event.preventDefault?.();useDirect()};
      thread.onmessageerror=useDirect;
      thread.onmessage=({data})=>{
        if(settled||direct)return;
        if(data?.ready&&!started){
          started=true;clearTimeout(timer);
          // Blob işçide okunur. Ana sekmede ikinci bir büyük tampon oluşturulmaz.
          try{thread.postMessage({bytes,format})}catch{useDirect()}
        }else if(data?.result?.parts?.length||typeof data?.error==='string')finish(data);
        else useDirect();
      };
    }catch{useDirect()}
  });
}
async function readModelFile(file,signal){
  const unreadable='Dosya okunamadı. Dosyayı cihazınıza kaydedip Dosyalar veya İndirilenler klasöründen tekrar seçin.';
  if(signal.aborted)throw Error(cancelMeshMessage);
  if(typeof file.arrayBuffer==='function'){
    try{
      const bytes=await file.arrayBuffer();
      if(bytes.byteLength===file.size)return bytes;
    }catch{/* Bazı mobil dosya sağlayıcılarında FileReader çalışır. */}
  }
  if(signal.aborted)throw Error(cancelMeshMessage);
  if(typeof FileReader!=='function')throw Error(unreadable);
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    const abort=()=>reader.abort();
    const clear=()=>signal.removeEventListener('abort',abort);
    signal.addEventListener('abort',abort,{once:true});
    reader.onload=()=>{
      clear();
      if(reader.result?.byteLength===file.size)resolve(reader.result);
      else reject(Error(unreadable));
    };
    reader.onerror=()=>{clear();reject(Error(unreadable))};
    reader.onabort=()=>{clear();reject(Error(cancelMeshMessage))};
    try{reader.readAsArrayBuffer(file)}catch{clear();reject(Error(unreadable))}
  });
}
