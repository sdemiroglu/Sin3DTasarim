"""Doğrulanmış 1 kg filament ürünlerinin halka açık Product / Offer bilgilerini okur."""
from pathlib import Path
import concurrent.futures, datetime as dt, html.parser, json, re, time, urllib.request
from decimal import Decimal, InvalidOperation
from urllib.parse import urlsplit

ROOT=Path(__file__).resolve().parents[1]
SOURCES=json.loads((ROOT/'scripts/sources.json').read_text(encoding='utf-8'))
ALLOWED={'3dmanya.com','www.istanbulfilament.com','www.proff3d.com'}
class Products(html.parser.HTMLParser):
    def __init__(self):
        super().__init__()
        self.buf=None
        self.items=[]
    def handle_starttag(self,tag,attrs):
        if tag=='script' and 'application/ld+json' in (dict(attrs).get('type') or '').lower():
            self.buf=[]
    def handle_data(self,data):
        if self.buf is not None:self.buf.append(data)
    def handle_endtag(self,tag):
        if tag!='script' or self.buf is None:return
        try:
            doc=json.loads(''.join(self.buf))
            stack=doc if isinstance(doc,list) else [doc]
            for x in stack:
                if not isinstance(x,dict):continue
                if x.get('@type') in ('Product','ProductGroup'):self.items.append(x)
                if isinstance(x.get('@graph'),list):stack.extend(x['@graph'])
        except ValueError:pass
        self.buf=None

def extract(content,source):
    """TL/kg, stok durumu. Farklı gramaj, paket, öneri, taksit veya indirim öncesi tutarı almaz."""
    parser=Products()
    parser.feed(content)
    parser.close()
    available=[]
    unavailable=False
    for group in parser.items:
        if str(group.get('productGroupID') or group.get('sku'))!=source['code']:continue
        for item in group.get('hasVariant',[group]):
            if item.get('@type')!='Product':continue
            weight=item.get('weight')
            if weight:
                if not isinstance(weight,dict):continue
                grams=weight.get('value')
                unit=weight.get('unitCode')
                if not ((unit=='GRM' and str(grams) in ['1000','1000.0']) or (unit=='KGM' and str(grams) in ['1','1.0'])):continue
            elif not re.search(r'(?<![\d.,])(?:1\s*kg|1000\s*g(?:r)?)\b',item.get('name',''),re.I):continue
            offer=item.get('offers',{})
            if not isinstance(offer,dict) or offer.get('priceCurrency')!='TRY':continue
            stock=offer.get('availability','').rsplit('/',1)[-1]
            if stock in ('OutOfStock','SoldOut','Discontinued'):
                unavailable=True
                continue
            if stock!='InStock':continue
            try:amount=Decimal(str(offer['price']))
            except (KeyError,InvalidOperation):continue
            if amount.is_finite() and 50<=amount<=25000:
                available.append(int((amount*100).quantize(Decimal('1'))))
    if available:return min(available),'ok'
    if unavailable:return None,'out'
    raise ValueError('Ürün kodu, TL fiyatı, net ağırlık veya stok doğrulanamadı.')

def checked_url(url):
    u=urlsplit(url)
    if u.scheme!='https' or u.hostname not in ALLOWED:raise ValueError('Kaynak tanınmıyor.')
    return url
class CheckRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,req,fp,code,msg,headers,newurl):
        return super().redirect_request(req,fp,code,msg,headers,checked_url(newurl))

def read_one(source):
    req=urllib.request.Request(checked_url(source['url']),headers={'User-Agent':'TaiSoft3D/1.2.1 (public filament catalogue check)','Accept':'text/html','Accept-Language':'tr-TR,tr;q=0.9'})
    with urllib.request.build_opener(CheckRedirect()).open(req,timeout=18) as response:
        body=response.read(3500001)
    if len(body)>3500000:raise ValueError('Ürün sayfası fazla büyük.')
    return extract(body.decode('utf-8',errors='replace'),source)

def current_stamp():
    return dt.datetime.now(dt.timezone.utc).isoformat(timespec='seconds').replace('+00:00','Z')

def update(read=read_one,root=ROOT):
    path=root/'fiyatlar.json'
    old={x['id']:x for x in json.loads(path.read_text(encoding='utf-8'))['offers']} if path.exists() else {}
    stamp=current_stamp()
    def query(source):
        item={key:source[key] for key in ['id','kind','label','store','url']}
        try:
            cents,status=read(source)
            item.update(cents=cents,status=status,checked=stamp,attempt=stamp)
        except Exception as err:
            last=old.get(source['id'],{})
            status='out' if last.get('status')=='out' else 'error'
            item.update(cents=last.get('cents'),status=status,checked=last.get('checked'),attempt=stamp)
            print('UYARI',item['id'],str(err)[:145])
        if read is read_one:time.sleep(.6)
        return item
    with concurrent.futures.ThreadPoolExecutor(2) as pool:offers=list(pool.map(query,SOURCES))
    success=sum(x['status']=='ok' for x in offers)
    if not success:raise RuntimeError('Doğrulanmış fiyat alınamadı. Önceki dosyalar korunuyor.')
    data=json.dumps({'version':1,'currency':'TRY','grams':1000,'offers':offers},indent=2,ensure_ascii=False)
    for target,text in [(path,data+'\n'),(root/'rates.js',"'use strict';\nconst TS_RATES="+data+';\n')]:
        tmp=target.with_suffix('.tmp'+target.suffix)
        tmp.write_text(text,encoding='utf-8')
        tmp.replace(target)
    print('Doğrulanan ürünler',success,'/',len(offers))
    for k in dict.fromkeys(x['kind'] for x in offers):
        prices=[x['cents']/100 for x in offers if x['kind']==k and x['status']=='ok']
        print(k,min(prices) if prices else 'Fiyat doğrulanamadı')
if __name__=='__main__':update()
