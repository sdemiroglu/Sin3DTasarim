'use strict';
// Önbellek anahtarı bu projenin yayın dizinine göre ayrılır.
const prefix='taisoft-3d-'+self.registration.scope+'-';
const version=prefix+'954051ebae34';
const files=[
  "./",
  "./app.js",
  "./archive.js",
  "./assets/fonts/inter-latin-ext-wght-normal.woff2",
  "./assets/fonts/inter-latin-wght-normal.woff2",
  "./assets/icon-180.png",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./assets/ocr/eng.traineddata.gz",
  "./assets/ocr/tesseract-core-lstm.wasm.js",
  "./assets/ocr/tesseract.min.js",
  "./assets/ocr/tur.traineddata.gz",
  "./assets/ocr/worker.min.js",
  "./assets/pdf/Bold.ttf",
  "./assets/pdf/fontkit.umd.min.js",
  "./assets/pdf/pdf-lib.min.js",
  "./assets/pdf/Regular.ttf",
  "./assets/spiral.webp",
  "./assets/taisoft.webp",
  "./core.js",
  "./geometry.js",
  "./github.js",
  "./icons.js",
  "./index.html",
  "./manifest.webmanifest",
  "./mask.js",
  "./media.js",
  "./models.js",
  "./pdf.js",
  "./prices.js",
  "./rates.js",
  "./style.css",
  "./viewer.js"
];
const urls=new Set(files.map(p=>new URL(p,self.registration.scope).href));
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const cache=await caches.open(version);
 await cache.addAll(files.map(p=>new Request(new URL(p,self.registration.scope),{cache:'reload'})));
 await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 const stale=(await caches.keys()).filter(k=>k.startsWith(prefix)&&k!==version);
 await Promise.all(stale.map(k=>caches.delete(k)));await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET')return;
 const url=new URL(e.request.url);url.search='';url.hash='';
 if(!urls.has(url.href))return;
 e.respondWith((async()=>{
  const cache=await caches.open(version);
  const hit=await cache.match(url.href);if(hit)return hit;
  const response=await fetch(e.request);
  if(response.ok)await cache.put(url.href,response.clone());
  return response;
 })());
});
