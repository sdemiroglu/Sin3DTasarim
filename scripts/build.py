"""Tai_Soft 3D için çevrimdışı önbellek, taşınabilir HTML ve GitHub arşivi oluşturur."""
from pathlib import Path
import json,re,base64,hashlib,zipfile
root=Path(__file__).resolve().parents[1]
out=root.parent/'TaiSoft_3D_release'
out.mkdir(exist_ok=True,parents=True)
(root/'.nojekyll').touch()
assets=sorted([p for p in root.rglob('*') if p.is_file() and (p.name in ('app.js','core.js','icons.js','media.js','pdf.js','style.css','manifest.webmanifest','index.html') or 'assets' in p.relative_to(root).parts) and p.suffix in ('.html','.css','.js','.ttf','.png','.woff2','.webp','.webmanifest','.gz') and p.name!='sw.js'])
key=hashlib.sha256(b''.join(p.read_bytes() for p in assets)).hexdigest()[:12]
sw="""'use strict';
// Önbellek anahtarı bu projenin yayın dizinine göre ayrılır.
const prefix='taisoft-3d-'+self.registration.scope+'-';
const version=prefix+'REVISION';
const files=FILES;
const urls=new Set(files.map(p=>new URL(p,self.registration.scope).href));
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const cache=await caches.open(version);
 await cache.addAll(files.map(p=>new Request(new URL(p,self.registration.scope),{cache:'reload'})));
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
"""
(root/'sw.js').write_text(sw.replace('REVISION',key).replace('FILES',json.dumps(['./']+['./'+p.relative_to(root).as_posix() for p in assets],indent=2)))
html=(root/'index.html').read_text()
html=re.sub(r'\s*<link rel="manifest"[^>]+>','',html)
def b64file(path):return base64.b64encode((root/path).read_bytes()).decode('ascii')
def inline(match):
 path=match[0];mime={'.png':'image/png','.webp':'image/webp','.woff2':'font/woff2'}[Path(path).suffix]
 return 'data:'+mime+';base64,'+b64file(path)
css=(root/'style.css').read_text()
html=html.replace('<link rel="stylesheet" href="style.css">','<style>'+css+'</style>')
html=re.sub(r'assets/(?:fonts/)?[\w.-]+\.(?:png|webp|woff2)',inline,html)
mapping={p.relative_to(root).as_posix():b64file(p.relative_to(root)) for p in assets if 'ocr' in p.parts or 'pdf' in p.parts or p.name=='icon-192.png'}
inlineJS='<script>window.TSFiles='+json.dumps(mapping,separators=(',',':'))+';</script>\n'
html=html.replace('<script src="icons.js">',inlineJS+'<script src="icons.js">')
def embedScript(m):return '<script>\n'+(root/m[1]).read_text().replace('</script>','<\\/script>')+'\n</script>'
html=re.sub(r'<script src="([a-z]+\.js)"></script>',embedScript,html)
html=html.replace('</body>', '<!--\n'+'\n'.join(('LICENSE '+p.name+'\n'+p.read_text()).replace('--','—') for p in sorted((root/'licenses').iterdir()))+'\n--></body>')
dst=out/'TaiSoft_3D_Hesaplayici_v1.0.html'
dst.write_text(html)
zipname=out/'TaiSoft_3D_GitHub_v1.0.zip'
with zipfile.ZipFile(zipname,'w',zipfile.ZIP_DEFLATED,compresslevel=8) as z:
 for p in sorted(root.rglob('*')):
  rel=p.relative_to(root)
  keep=rel.parts[0] in ('assets','test','scripts','licenses') or rel.name in ('.nojekyll','README.md','manifest.webmanifest','index.html','style.css','core.js','media.js','icons.js','pdf.js','app.js','sw.js')
  if p.is_file() and keep and not p.is_symlink() and '__pycache__' not in p.parts:z.write(p,rel.as_posix())
with zipfile.ZipFile(zipname) as z:
 assert z.testzip() is None
 print(key,len(z.namelist()),zipname.stat().st_size,dst.stat().st_size)

