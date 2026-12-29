'use strict';
// Teklif PDF'si daima satış verilerinden hazırlanır. İç giderler eklenmez.
async function makePDF(rec){
  const d=rec.data,c=offerTotals(rec);
  if(c.error)throw Error(c.error);
  const [regularBytes,boldBytes,logoBytes]=await Promise.all([
    fileBytes('assets/pdf/Regular.ttf'),fileBytes('assets/pdf/Bold.ttf'),fileBytes('assets/icon-192.png'),
    addScript('assets/pdf/pdf-lib.min.js'),addScript('assets/pdf/fontkit.umd.min.js')
  ]);
  const {PDFDocument,rgb}=PDFLib,pdf=await PDFDocument.create();
  pdf.registerFontkit(window.fontkit);
  const [font,bold,logo]=await Promise.all([pdf.embedFont(regularBytes),pdf.embedFont(boldBytes),pdf.embedPng(logoBytes)]);
  const H=842,W=595,pg=pdf.addPage([W,H]),supported=new Set(font.getCharacterSet());
  const blue=rgb(.114,.33,.89),ink=rgb(.075,.135,.24),muted=rgb(.32,.39,.49),line=rgb(.85,.89,.94),pale=rgb(.935,.96,1),white=rgb(1,1,1);
  const safe=s=>[...String(s||'').normalize('NFC').replace(/₺/g,'TL')].map(x=>supported.has(x.codePointAt(0))?x:' ').join('');
  const label=(s,x,y,size=11,face=font,color=ink,align='left',max=W)=>{
    const str=safe(s),len=face.widthOfTextAtSize(str,size);
    const actual=len>max?size*max/len:size;
    pg.drawText(str,{x:align==='right'?x-face.widthOfTextAtSize(str,actual):x,y:H-y,size:actual,font:face,color});
  };
  const box=(x,y,width,height,color)=>pg.drawRectangle({x,y:H-y-height,width,height,color});
  const bar=(y,x=43,width=509)=>box(x,y,width,1,line);
  const paragraph=(txt,x,y,limit,size,gap)=>{
    const words=safe(txt).split(/\s+/);let str='';
    const emit=()=>{label(str,x,y,size,font,muted);y+=gap;str=''};
    for(const word of words){
      if(str&&font.widthOfTextAtSize(str+' '+word,size)>limit)emit();
      if(str)str+=' ';
      for(const letter of word){
        if(font.widthOfTextAtSize(str+letter,size)>limit)emit();
        str+=letter;
      }
    }
    if(str)emit();return y;
  };
  const cash=cents=>fmt.format(cents/100)+' TL';
  pdf.setTitle('3D Baskı Fiyat Teklifi • '+rec.id);pdf.setAuthor(safe(rec.company));
  box(0,0,W,7,blue);
  pg.drawImage(logo,{x:41,y:H-94,width:56,height:56});
  label(rec.company||'Tai_Soft',108,61,17,bold,ink,'left',266);
  label(rec.contact||'3D baskı hizmetleri',108,80,10,font,muted,'left',266);
  label('FİYAT TEKLİFİ',551,60,18,bold,blue,'right');
  label(rec.id,551,81,10,bold,muted,'right');
  bar(117);
  label('MÜŞTERİ',43,151,9,bold,muted);
  label(rec.customer||'Genel teklif',43,177,14,bold,ink,'left',330);
  label('TEKLİF TARİHİ',551,151,9,bold,muted,'right');
  label(dateText(rec.created),551,177,12,bold,ink,'right');
  box(43,214,509,36,ink);
  label('Ürün / Malzeme',56,237,10,bold,white);
  label('Adet',289,237,10,bold,white,'right');
  label('Birim fiyat',407,237,10,bold,white,'right');
  label('Tutar',539,237,10,bold,white,'right');
  label(d.product,56,280,12,bold,ink,'left',186);
  label(d.material+' filament',56,301,10,font,muted,'left',190);
  label(String(d.qty),289,283,11,bold,ink,'right');
  label(cash(Math.round(c.gross/d.qty)),407,283,11,font,ink,'right',101);
  label(cash(c.gross),539,283,11,bold,ink,'right',119);
  bar(326);
  label('Birim fiyatlar kuruşa yuvarlanmıştır.',43,348,9,font,muted);
  box(267,366,285,55,pale);
  label('Genel toplam',282,399,12,bold,blue);
  label(cash(c.gross),539,399,17,bold,blue,'right',150);
  if(rec.note){
    label('TEKLİF NOTU',43,475,10,bold,blue);
    paragraph(rec.note.replace(/\s*\n\s*/g,'  '),43,500,505,10.5,16);
  }
  if(rec.method==='estimate')label('Fotoğrafa dayalı ön tahmindir. Kesin tutar, model dilimlendikten sonra doğrulanmalıdır.',43,711,10,bold,muted,'left',507);
  if(rec.method==='model'){
    if(rec.model)label(rec.model.label,43,690,10,font,muted,'left',507);
    label('3D modelden yapılan ön tahmindir. Kesin tutar, model dilimlendikten sonra doğrulanmalıdır.',43,711,10,bold,muted,'left',507);
  }
  bar(745);label('Bu belge fiyat teklifi niteliğindedir. Fatura yerine geçmez.',43,770,10,font,muted);
  label('Tai_Soft 3D',43,800,10,bold,ink);label('1 / 1',552,800,10,bold,muted,'right');
  const bytes=await pdf.save();
  download(new Blob([bytes],{type:'application/pdf'}),'TaiSoft_Teklif_'+rec.id+'.pdf');
}
