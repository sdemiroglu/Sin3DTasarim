"""Tai_Soft 3D için çevrimdışı önbellek, taşınabilir HTML ve GitHub arşivi oluşturur."""
from pathlib import Path
import json,re,base64,hashlib,zipfile,sys
root=Path(__file__).resolve().parents[1]
out=root.parent/'TaiSoft_3D_v161_release'
out.mkdir(exist_ok=True,parents=True)
(root/'.nojekyll').touch()
def b64file(path):return base64.b64encode((root/path).read_bytes()).decode('ascii')
def source(name):return (root/name).read_text(encoding='utf-8')
# Aynı kaynak GitHub Pages, yerel index ve tek dosyalık HTML içinde çalışır.
# Model için fetch, dinamik betik yüklemesi ya da ayrı bir kitaplık adresi gerekmez.
def bundle_models():
    reader=source('assets/model/reader.js').split('if(typeof module!=="undefined")module.exports=TSReader;')[0]
    engine=source('assets/model/mesh.js').split('// Node.js tests')[0]
    sample=b64file('assets/model/disli-seti.3mf')
    assert 'function createMeshParser(' in engine and 'var TSReader=' in reader
    combined='\n'.join([
        "'use strict';",
        '// Otomatik derleme. scripts/model-ui.js, scripts/model-loader.js ve assets/model kaynaklarından üretilir.',
        source('scripts/model-ui.js'),source('scripts/model-loader.js'),
        'function makeMeshEngine(){',reader,engine,'return createMeshParser(TSReader);','}',
        "function modelExampleBytes(){return Uint8Array.from(atob('"+sample+"'),c=>c.charCodeAt(0))}",''])
    (root/'models.js').write_text(combined,encoding='utf-8',newline='\n')
bundle_models()
if '--models-only' in sys.argv:sys.exit(0)
assets=sorted([p for p in root.rglob('*') if p.is_file() and p.parent!=root/'assets/model' and (p.name in ('app.js','archive.js','github.js','models.js','viewer.js','geometry.js','core.js','mask.js','rates.js','prices.js','icons.js','media.js','pdf.js','style.css','manifest.webmanifest','index.html') or 'assets' in p.relative_to(root).parts) and p.suffix in ('.html','.css','.js','.ttf','.png','.woff2','.webp','.webmanifest','.gz','.stl','.3mf') and p.name!='sw.js'])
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
"""
(root/'sw.js').write_text(sw.replace('REVISION',key).replace('FILES',json.dumps(['./']+['./'+p.relative_to(root).as_posix() for p in assets],indent=2)),encoding="utf-8")
html=(root/'index.html').read_text(encoding='utf-8')
html=re.sub(r'\s*<link rel="manifest"[^>]+>','',html)
def inline(match):
 path=match[0];mime={'.png':'image/png','.webp':'image/webp','.woff2':'font/woff2'}[Path(path).suffix]
 return 'data:'+mime+';base64,'+b64file(path)
css=(root/'style.css').read_text(encoding='utf-8')
html=html.replace('<link rel="stylesheet" href="style.css">','<style>'+css+'</style>')
html=re.sub(r'assets/(?:fonts/)?[\w.-]+\.(?:png|webp|woff2)',inline,html)
mapping={p.relative_to(root).as_posix():b64file(p.relative_to(root)) for p in assets if 'ocr' in p.parts or 'pdf' in p.parts or p.name=='icon-192.png'}
inlineJS='<script>window.TSFiles='+json.dumps(mapping,separators=(',',':'))+';</script>\n'
html=html.replace('<script src="icons.js">',inlineJS+'<script src="icons.js">')
def embedScript(m):return '<script>\n'+(root/m[1]).read_text(encoding='utf-8').replace('</script>','<\\/script>')+'\n</script>'
html=re.sub(r'<script src="([a-z]+\.js)"></script>',embedScript,html)
html=html.replace('</body>', '<!--\n'+'\n'.join(('LICENSE '+p.name+'\n'+p.read_text(encoding='utf-8')).replace('--','—') for p in sorted((root/'licenses').iterdir()))+'\n--></body>')
dst=out/'TaiSoft_3D_Hesaplayici_v1.6.1.html'
dst.write_text(html,encoding='utf-8')
zipname=out/'TaiSoft_3D_GitHub_v1.6.1.zip'
with zipfile.ZipFile(zipname,'w',zipfile.ZIP_DEFLATED,compresslevel=8) as z:
 for p in sorted(root.rglob('*')):
  rel=p.relative_to(root)
  keep=rel.parts[0] in ('assets','test','scripts','licenses','.github') or rel.name in ('.nojekyll','Fiyatlari_Yenile.cmd','README.md','manifest.webmanifest','index.html','style.css','models.js','viewer.js','geometry.js','core.js','media.js','mask.js','rates.js','prices.js','fiyatlar.json','icons.js','pdf.js','app.js','archive.js','github.js','sw.js')
  if p.is_file() and keep and not p.is_symlink() and '__pycache__' not in p.parts:z.write(p,rel.as_posix())
with zipfile.ZipFile(zipname) as z:
 assert z.testzip() is None
 print(key,len(z.namelist()),zipname.stat().st_size,dst.stat().st_size)

