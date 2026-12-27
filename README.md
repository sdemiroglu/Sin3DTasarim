# Tai_Soft 3D Baskı Hesaplayıcı v1.0

FDM/FFF baskılar için Türkçe maliyet hesaplayıcı ve fiyat teklifi uygulaması. GitHub Pages üzerinde statik olarak çalışır. Görüntü işleme, Türkçe ve İngilizce ekran okuma, PDF oluşturma ve teklif kaydı tarayıcıda yapılır. Sunucu uygulaması, API anahtarı veya ücretli servis gerekmez.

## GitHub Pages kurulumu

1. [GitHub’da yeni bir depo açın](https://github.com/new). Örnek depo adı `TaiSoft_3D`.
2. ZIP dosyasını bilgisayarınızda açın. İçindeki dosya ve klasörleri depo köküne yükleyin. `index.html`, `sw.js`, `manifest.webmanifest` ve `assets` klasörü ana dizinde yan yana görünmeli. Alt klasörlerin yapısını koruyun. Kaynak paketin kendisini ZIP olarak yüklemek siteyi çalıştırmaz.
3. Dosyaları `main` dalına kaydedin. Deponun **Settings → Pages** bölümünde **Source → Deploy from a branch** seçeneğini kullanın. Dal olarak **main**, klasör olarak **/(root)** seçip **Save** düğmesine basın.
4. Yayın tamamlandığında aynı sayfadaki **Visit site** bağlantısını açın. Kamera ve uygulama kurulumu için HTTPS adresini kullanın.
5. Uygulamada **Ayarlar** bölümüne işletme adınızı, iletişim bilgilerinizi, filament ve üretim giderlerinizi yazıp kaydedin. Ardından **Yeni hesap** ile başlayın.

[GitHub Pages yayın kaynağı kılavuzu](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## Cihazınıza ekleme

| Cihaz | Uygulama olarak açma |
| --- | --- |
| Windows | Chrome veya Edge’de yayın adresini açın. Uygulamayı yükle düğmesini ya da tarayıcının yükleme menüsünü kullanın. |
| Android | Chrome’da yayın adresini açın. Tarayıcının menüsünde Ana ekrana ekle ve ardından Yükle seçeneğini kullanın. |
| iPhone | Safari’de yayın adresini açın. Paylaş → Ana Ekrana Ekle yolunu izleyin. Görünüyorsa Web Uygulaması Olarak Aç seçeneğini etkinleştirin. |

[Apple iPhone kılavuzu](https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/ios) · [Chrome web uygulamaları](https://support.google.com/chrome/answer/9658361?hl=tr)

İlk açılışta yaklaşık 11 MB uygulama dosyası önbelleğe alınır. Bir süre bağlantıyı açık tutun. Tarayıcı önbelleği temizlenirse ilk açılışta yeniden internet gerekir. Yükleme düğmesinin davranışı tarayıcıya göre değişebilir.

## Fotoğrafla hesaplama

1. **Ürün fotoğrafı → Fotoğraf çek** ile çekim yapın. **Yükle** ile galeriden seçim yapabilirsiniz. Masaüstünde sürükleyip bırakma ve panodan görüntü yapıştırma da desteklenir.
2. Tek ürünü düz ve zıt renkli bir fon önünde, tam karşıdan ve tüm kenarları görünecek şekilde çekin. Gölgenin zemine yayılmamasına dikkat edin.
3. Parçanın gerçek yüksekliğini mm cinsinden yazın. Örneğin 15 cm için 150 girin. Görünen yatay ve dikey oranlardan genişlik önerilir. Bildiğiniz genişliği kendiniz de girebilirsiniz.
4. Mavi sınır ürünü doğru izlemiyorsa eşik ayarını değiştirin. Fotoğrafta sürükleyerek inceleme alanını daraltın. Düzeltilemeyen sınırda başka fotoğraf kullanın.
5. Şekli seçin. Yuvarlak kesitli parça, yatay kesitlerin dairesel olduğu varsayımını kullanır. Vazo seçimi üstü açık, tabanı kapalı, içi boş bir kabı modeller. Sabit derinlikli parça için üçüncü ölçü olan derinliği de girin.
6. Filament, yoğunluk, duvar kalınlığı ve doluluğu kontrol edin. Baskı hızı, **saatte kullanılan ortalama gramdır**. Örneğin 100 gramlık bir iş 5 saat sürüyorsa 20 g/sa girin. Bu ortalamayı aynı yazıcı ve katman ayarlarıyla ölçün.
7. Ön fiyatı görüp **Tahmini aktar** düğmesine dokunun. Gerekirse adı, adedi, gramajı veya süreyi değiştirin.

Tek cephe fotoğrafı gerçek ağırlığı, görünmeyen boşlukları, destekleri, iç dolguyu ve yazıcı hızını tek başına vermez. Fotoğraf yöntemi bir ön tahmindir. Organik, delikli, asimetrik veya çok parçalı modellerde hata yüksek olabilir. Kesin teklif öncesinde dilimleyici çıktısı ya da gerçek tartım ve süreyle doğrulayın.

## Dilimleyici ekranı ve elle giriş

**Ekran görüntüsü** sekmesine toplam gramaj ve süreyi içeren net bir baskı özeti yükleyin. Türkçe ve İngilizce metinler cihazda okunur. **320 g**, **0,32 kg**, **18 saat**, **2h 35m** ve **02:35:00** gibi biçimler desteklenir. Otomatik okuma hatalı çıkarsa özeti kırpın veya bulunan değerleri elle düzeltin. İki alanı kontrol edip **Onayla ve aktar** düğmesini kullanın.

**Elle giriş** bölümünde destekler dahil bir parçanın gramajını, saatini ve dakikasını yazın. Çoklu tablanın toplamını aynen girip adedi tekrar çarpmayın. Virgül veya nokta ondalık ayırıcıdır. Binlik ayırıcı kullanmayın.

## Giderler ve satış

Tüm ilk değerler örnektir. Ücretler, filament profilleri, elektrik fiyatı ve KDV otomatik güncellenmez. Kendi maliyetlerinizi ve geçerli oranı girin. Ayarlar sayfasına kaydedilen varsayılanlar bir sonraki yeni hesapta uygulanır.

| Kalem | Hesap |
| --- | --- |
| Filament | Gram × TL/kg ÷ 1.000 |
| Elektrik | Ortalama watt × saat × TL/kWh ÷ 1.000 |
| Makine | Saat × makinenin saatlik bakım ve amortisman bedeli |
| Fire | İlk üç kalemin toplamı × başarısızlık oranı ÷ (1 − başarısızlık oranı) |
| İşçilik | Dakika × saatlik ücret ÷ 60 |
| Sipariş | Adet × (üretim + fire + işçilik + paketleme) + tek seferlik hazırlık |
| KDV hariç satış | Toplam maliyet ÷ (1 − hedef kâr marjı) |
| Müşteri toplamı | KDV hariç satış + KDV |
| Gerçekleşen kâr | KDV hariç satış − gerçekleşen toplam maliyet |

Yüzdeler formüllerde kesir olarak kullanılır. Hedef marj, net satış tutarı üzerinden hesaplanır. Satış hesabında ara değerlerin hassasiyeti korunur. Ekrandaki gider satırları kuruşa yuvarlanır. Birim fiyat yuvarlaması çoklu işlerde birkaç kuruşluk fark oluşturabilir. Kâr hesabı yalnızca girdiğiniz giderleri kapsar.

**Örnek baskı** 320 g PLA, 800 TL/kg, 18 saat, 150 W, 5 TL/kWh, 12 TL/sa makine, %10 başarısız baskı, 20 dakika işçilik, 480 TL/sa işçilik ücreti ve 40 TL paketleme ile hesaplanır.

| Örnek sonuç | Tutar |
| --- | ---: |
| Filament, elektrik, makine | 256,00 + 13,50 + 216,00 TL |
| Fire, işçilik, paketleme | 53,94 + 160,00 + 40,00 TL |
| Toplam maliyet | 739,44 TL |
| KDV hariç satış, %30 marj | 1.056,35 TL |
| Örnek KDV, %20 | 211,27 TL |
| Müşteri toplamı | **1.267,62 TL** |
| Tahmini kâr | 316,91 TL |
| Gerçek maliyet 712 TL ise kâr | 344,35 TL |

## Teklif, PDF ve yedek

- **Teklif oluştur** ile müşteri adını ve teslim koşullarını ekleyin. PDF’de Tai_Soft logosu, işletme iletişimi ve satış tutarları bulunur. Üretim maliyetleri ve kâr müşteriye gösterilmez.
- **Kaydet** teklifin geçerli tarayıcıdaki kopyasını oluşturur. **PDF indir** doğrudan çıktı verir. PDF indirmek tek başına kayıt oluşturmaz.
- **Tekliflerim** bölümünden bir teklifi düzenleyebilir, kopyalayabilir, arayabilir veya silebilirsiniz. Para simgesinden iş tamamlandığında tüm adetlerin KDV hariç gerçek toplam maliyetini girin.
- Görüntüler kayıtlara veya yedeğe eklenmez. Görselin kendisi sayfa yenilendiğinde silinir. Kaydetmediğiniz değişiklikler de sayfa yenilendiğinde kaybolur.
- Kayıtlar tarayıcıya ve site adresine bağlıdır. Cihazlar arasında otomatik eşitleme yoktur. **Ayarlar → Yedekle** ile JSON dosyası alın. Diğer cihazda **İçe aktar** ile yükleyin. Aynı numaralı teklifler korunur, ayarlar yedekten alınır.
- Müşteri bilgilerini içeren yedekleri ve teklifleri GitHub deposuna yüklemeyin.

## Geliştirici notları

Hazır paketi kullanmak için derleme gerekmez. Yerel test için proje klasöründe `python -m http.server 8080 --bind 127.0.0.1` çalıştırın ve [yerel sunucuyu](http://127.0.0.1:8080/) açın. ZIP içindeki çok dosyalı sürümün tüm özellikleri için bir HTTP sunucusu gerekir. Tek dosyalık HTML sürümü ayrıca doğrudan açılabilir.

- `core.js` maliyet hesaplarını, süre ve gram ayrıştırmasını, silüet ve hacim tahminini içerir.
- `media.js` kamerayı ve tarayıcıdaki Tesseract OCR işçisini yönetir.
- `app.js` formu, ayarları, kayıtları ve geçişleri yönetir. `pdf.js` A4 teklifi üretir.
- `node --test test/core.test.js` komutu Node.js 20 ve üstünde ek paket gerektirmeden 19 testi çalıştırır.
- Kaynağı düzenledikten sonra `python scripts/build.py` ile önbellek sürümünü güncelleyin. Python 3.10+ kullanın. Betik projenin bir üst dizinindeki `TaiSoft_3D_release` klasörüne ZIP ve tek dosyalık HTML yazar. Değişiklikleri güncel `sw.js` ile birlikte yayınlayın.
- Bağımlılıklar yerel `assets` klasöründedir. Lisanslar ve OCR işçisi üzerindeki düzeltme `licenses` dizininde açıklanmıştır.

Masaüstü Chromium ile Android ve iPhone ekranlarını taklit eden Chromium ve WebKit oturumlarında form, ekran okuma, ürün görseli, PDF ve teklif işlemleri denendi. Masaüstü kamera testi sanal kamera kullanır. Fiziksel telefon kameralarının izin ve görüntü biçimi davranışları cihaz üzerinde ayrıca doğrulanmalıdır.
