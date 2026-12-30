# Tai_Soft 3D Baskı Hesaplayıcı v1.6.3

**STL, 3MF veya çok parçalı bir ZIP yükleyin, bir fotoğraftan ölçüm yapın ya da dilimleyici özetini okutun.** FDM/FFF baskılara yönelik Türkçe uygulama, dosyalarınızı cihazınızda işler ve baskı maliyetinizi hesaplar. PDF teklif ve yedek oluşturabilir. Mağaza kontrolü için API anahtarı gerekmez.

## Hızlı başlangıç

- **Windows’ta hemen kullanmak için** tek dosyalık HTML’yi Edge veya Chrome ile açın. Bu sürümün ilk fiyatları dosya oluşturulduğunda kontrol edilmiştir.
- **Günlük fiyat takibi, Android ve iPhone için** aşağıdaki GitHub Pages kurulumunu tamamlayıp HTTPS adresini açın.
- **Önceki sürümden geçerken** önce Ayarlar → Yedekle ile teklif ve ayarlarınızı indirin. Aynı site adresinde ve tarayıcıda eski kayıtlar okunur. Adres veya cihaz değiştiyse Ayarlar → İçe aktar ile yedeği yükleyin. Eski örnek birim fiyatları otomatik takibe geçer. Farklı kaydedilen alış fiyatları korunur. Kaydedilmiş teklifler, oluşturuldukları fiyatı kullanmaya devam eder.

## v1.6.3 · Herkese açık GitHub arşivi

**Hedef site** [Sin3DTasarim](https://sdemiroglu.github.io/Sin3DTasarim/). **Depo** [sdemiroglu/Sin3DTasarim](https://github.com/sdemiroglu/Sin3DTasarim). Site kodu ve model dosyaları ayrı dallardadır.

### Farklı bir cihazdan görüntüleme

1. Yayınlanmış v1.6.3 sitesini açıp **STL/3MF Arşivi** bölümüne geçin. Modelleri görmek için GitHub hesabı veya anahtar gerekmez.
2. Ziyaretçi galerisinde yayınlanan ürünleri ad veya dosya türüne göre arayın. **Yenile** ile son yayınları alın.
3. Bir modele veya **İncele** düğmesine basın. Model 3D görünüm için indirilir ve doğrulanır. Döndürme, yakınlaştırma ve çok parçalı modellerde parça seçimi kullanılabilir. Ziyaretçi olarak model açtığınızda cihazdaki özel arşive kayıt eklenmez.
4. **3D Fiyat Listesi → Tüm fiyatlar** altında satış tutarlarını görebilirsiniz. Model galerisinde yaptığınız arama ve tür seçimi burada korunur. **3D incele** ile modeli açın. Belirli bir parçaya ait fiyat satırı, görüntüleyicide o parçayı seçer.
5. Ziyaretçi ekranında dosya indirme, yükleme, miktar değiştirme ve düzenleme araçları yer almaz. GitHub deposu herkese açıktır. Yayınladığınız dosyalara uygulama dışında da erişilebilir.

### Ziyaretçi olarak fiyat listesi oluşturma

1. Ürün kartında, 3D görüntüleyicide veya **Tüm fiyatlar** bölümünde **Fiyat listeme ekle** düğmesini kullanın. Her modeli bir kez ekleyebilirsiniz.
2. **Listemde · Gör** ile listenize geçin. **3D Fiyat Listesi → Listem** altında tüm seçimleri ve yayınlanmış fiyatların toplamını görebilirsiniz. Fiyatı beklenen modeller ara toplama dahil edilmez.
3. Bir fiyat satırı, yayıncının belirlediği parça, set ve miktar için geçerlidir. Görüntüleyicide parçalar arasında geçiş yapılması yayınlanan tutarı değiştirmez. **Yenile** ile son fiyatları alın. Yayından kaldırılan modeller listede gösterilmez.
4. **Listemden çıkar** yalnızca kendi seçiminizi kaldırır. Listeye ekleme ve çıkarma işlemleri GitHub’a yazılmaz. Bu tarayıcıda yalnızca seçilen model kimlikleri saklanır. Site verilerini sildiğinizde liste temizlenir. Tarayıcı depolamayı engelliyorsa liste yalnızca açık sekmede geçerlidir.

### Yayıncı görünümü

- Sağ üstteki **Yayıncı girişi** ile oturum açın. **Model yükle** düğmesi solda, **Yayıncı çıkışı** sağda görünür. Sürükleyip bırakma alanı, **Dosya seç**, fiyat düzenleme araçları ve cihazda bekleyen kayıtlar açılır. GitHub’daki bir ürünü silme işlemi depo yöneticisine aittir.
- **GitHub** etiketi uzak kayıtları, **GitHub ve cihaz** her iki yerdeki modelleri, **Bu cihaz** yerel kayıtları gösterir. Çıkış yaptığınızda galeriye dönersiniz. Gönderilmemiş modelleriniz ve fiyat satırlarınız silinmez. Aynı tarayıcıda yeniden giriş yapınca tekrar görünürler.
- Model dosyası yüklemek için hesaplayıcıda da yayıncı oturumu gerekir. Fotoğraf, dilimleyici ekran görüntüsü, örnek model ve elle hesaplama giriş yapmadan kullanılabilir.

### Ziyaretçilere fiyat gösterme

- Yeni bir modeli GitHub’da yayınladığınızda hesaplanabilen satış fiyatı da görünür. İlk yüklemeden önce Ayarlar bölümündeki değerlerinizi gözden geçirin. Bir modelin tüm parçaları birlikte fiyatlandırıldığında tutar set içindir.
- Mevcut modeller için **Yayıncı girişi → 3D Fiyat Listesi → Fiyatları yayınla** yolunu izleyin. Fiyatı eksik olan modellerin geometri bilgisi cihazda yoksa uygulama özgün dosyaları sırayla indirip varsayılan baskı ayarlarıyla hesaplar. Büyük modellerde bu işlem zaman alabilir. Tutarları kontrol edin ve **Seçilenleri yayınla** düğmesine basın. Model dosyalarını tekrar yüklemeniz gerekmez.
- Bir fiyatı değiştirmek için modeli çalışma listenize ekleyin. **Ayarla** ile baskı seçeneklerini düzenleyin. Miktarı veya seçili parçayı değiştirdiğinizde **Fiyatları yayınla** ile güncel satış tutarını tekrar paylaşın. Sadece cihazınızdaki listeden çıkarılan bir ürünün son yayınlanan fiyatı korunur. Model ortak arşivden silindiğinde fiyat satırı da kalkar.
- Ziyaretçiler, satış tutarını, miktarı, varsa parça numarasını ve yayın tarihini görür. Birden çok adet için toplam ve yuvarlanmış birim tutarı gösterilir. Maliyet kalemleri, kâr oranı, müşteri bilgileri ve teklif kayıtları fiyatlarla birlikte gönderilmez. Ziyaretçinin kendi hesaplama ayarları yayınlanmış fiyatı etkilemez.
- Hesaplanamayan veya paylaşılmamış fiyatlar için **Fiyat henüz yayınlanmadı** yazılır. Önceden yayınlanmış tutar, yeni tutar doğrulanana kadar korunur.

### Yayıncı için kurulum

1. Aşağıdaki **GitHub Pages ve otomatik güncelleme** bölümüne göre uygulamayı mevcut depo kökünde güncelleyin. Depo herkese açık ve en az bir kayda sahip olmalıdır. Özel depolardaki dosyalar herkese açık arşivde görüntülenemez. Bu uygulama deponun görünürlüğünü değiştirmez.
2. [GitHub’da kısa süreli bir fine-grained token oluşturun](https://github.com/settings/personal-access-tokens/new). GitHub hesabının bu depoya yazma izni olmalıdır. **Resource owner** için `sdemiroglu`, **Only select repositories** için yalnızca `Sin3DTasarim`, **Repository permissions → Contents** için **Read and write** seçin. Anahtara ek Administration veya iş akışı izni vermeyin. Bu yetki depo içeriğine yazabilir. Anahtarı sohbet, e-posta, URL, dosya ve kaynak kodunda paylaşmayın.
3. Kendi güvendiğiniz uygulama kopyasında **STL/3MF Arşivi → Yayıncı girişi** ile anahtarı girin. **Yayınlamayı aç** düğmesi, açık oturumda arşivden veya hesaplayıcıdan yüklediğiniz ve geometri kontrolünden geçen yeni modelleri otomatik olarak yayınlar. Model dışı ekler içeren ZIP dosyaları için ayrıca onay istenir. Ürün adı, dosya adı, içerik, tarih ve varsa önizleme veya baskı fotoğrafı herkese açılır. 3MF dosyalarında proje ve yazıcı bilgileri bulunabilir. Sadece paylaşma hakkınız olan herkese açık dosyaları seçin.
4. Eski arşiv için ilk dosyaların bulunduğu cihazda, eski tarayıcı profilinde ve aynı site adresinde güncellenmiş uygulamayı açın. Bir modelin kartından **GitHub’da yayınla** veya **Yerel modelleri yayınla** düğmesini kullanın. İsimleri gözden geçirip onaylayın. Eski yerel HTML ile site adresi farklı depolama alanları kullanabilir. Gerekirse eski kopyadan dosyaları indirip yeni uygulamada seçin.
5. Sekmeyi açık tutun. Yayın tamamlandığında kartta **GitHub ve cihaz** görünür. Başka bir cihazda arşivi yenileyip açarak sonucu kontrol edin. İşiniz bitince **Yayıncı çıkışı** düğmesine basın. Bu işlem aynı site ve tarayıcı profilindeki yayıncı kaydını siler. Modeller ve fiyat listesi korunur. Anahtar açığa çıkarsa hemen GitHub’dan iptal edin.

### Yayıncı oturumu

- İlk kullanımda yayıncı girişi yapın. **Yenile**, F5, sayfayı yeniden yüklemek veya aynı adresi aynı tarayıcı profilinde tekrar açmak oturumu sonlandırmaz. İnternet kesilirse bağlantı geri geldiğinde **Yenile** düğmesiyle yeniden deneyin. Sayfayı yenilemek devam eden yüklemeyi kesebilir.
- Giriş yapılan tarayıcıda yeni modeller herkese açık paylaşılır. Ortak cihazlarda giriş yapmayın. Farklı cihazda arşiv herkese açık kalır ve yayınlama yetkisi için ayrı giriş gerekir.
- Uygulama erişim anahtarını IndexedDB’de AES-GCM ile şifreli olarak saklar. Şifreleme anahtarı da aynı tarayıcıda tutulur. Bu yöntem, tarayıcı profilinizi kullanan birine veya aynı site kökeninde çalışan kötü amaçlı bir betiğe karşı koruma sağlamaz. Erişim anahtarı model arşivine ve yedek dosyasına eklenmez.
- GitHub anahtarı geçersiz olursa veya site verileri silinirse tekrar giriş gerekir. Tarayıcı depolamaya izin vermezse yalnızca açık sayfada giriş yapılır ve bu durum arşivde gösterilir.

### Depolama ve erişim

- İlk başarılı yayın `taisoft-arsiv` dalını oluşturur. Ana dal ve site dosyaları değişmez. Katalog `taisoft-arsiv.json`, modeller ve önizlemeler `models/` altında tutulur. Tek dosya için GitHub kaydı, bütün parçaları hazır olduğunda yayınlanır. Eşzamanlı yayınlarda güncel dizin esas alınır ve dal zorla değiştirilmez.
- 8 MiB üzerindeki dosyalar parçalara ayrılır. Uygulamadaki **Dosyayı indir** düğmesi parçaların SHA-256 özetlerini doğrular ve tek dosya verir. GitHub’ın boyut, depo ve API kullanım sınırları ile tarayıcının bellek ve alan sınırları geçerlidir. Hata durumunda önce **Yenile** ile yayın durumunu kontrol edin ve gerekiyorsa karttan yeniden yayınlayın.
- **Cihazdan sil** yalnızca bu tarayıcıdaki kopyayı kaldırır. Genel arşivden kaldırmak için aşağıdaki yönetici işlemini kullanın.
- [GitHub erişim anahtarları](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens) · [GitHub depo sınırları](https://docs.github.com/en/repositories/creating-and-managing-repositories/repository-limits) · [GitHub REST API kullanımı](https://docs.github.com/en/rest/using-the-rest-api/best-practices-for-using-the-rest-api)

### Yönetici için ürün silme

1. **STL/3MF Arşivi → Yayıncı girişi** ile depo yöneticisinin anahtarını kullanın. Uygulama, GitHub'ın depo bilgileri içinde `permissions.admin` değerini doğruladığında **Yönetici** etiketini gösterir. Silme sırasında yetkiyi yeniden kontrol eder. Uygulamadaki bu kontrol GitHub'da doğrudan işlem yapabilen hesapların depo izinlerini değiştirmez.
2. **GitHub ve cihaz** etiketli ürünün **Cihazdan ve GitHub’dan sil** düğmesine basın. Dosya adını kontrol edin ve **İkisinden de sil** seçeneğini onaylayın. Dilerseniz **Yalnızca cihazdan sil** ile GitHub kopyasını koruyabilirsiniz. Sadece GitHub’da bulunan modeller için **GitHub’dan sil** seçeneği görünür.
3. Uygulama, seçilen modelin tüm parçalarını, önizlemesini ve dizin kaydını `taisoft-arsiv` dalından tek işlemde kaldırır. Aynı adlı diğer dosyalar korunur. GitHub işlemi doğrulandığında bu tarayıcıdaki bağlı model, önizleme ve varsa fiyat satırı silinir. İşlem sonuçlanana kadar sekmeyi açık bırakın.
4. Bağlantı veya izin hatasında **Yenile** ile durumu kontrol edin. GitHub işlemi doğrulanamadığında yerel veriler korunur. Diğer cihazlarda genel liste **Yenile** ile güncellenir. Önceden indirilmiş kopyalar, Git geçmişi ve kayıtlı teklifler silinmez.

## STL/3MF Arşivi ve 3D Fiyat Listesi

1. Üst menüde **STL/3MF Arşivi**’ni açıp **Yayıncı girişi** yapın. **Model yükle** ile bir veya daha fazla dosya seçin ya da dosyaları bırakma alanına sürükleyin. Hesaplayıcıdan seçtiğiniz veya bıraktığınız modeller de otomatik arşivlenir. Birden fazla dosya seçildiğinde arşiv açılır. Örnek model arşive eklenmez.
2. Kartlarda modelden üretilen önizleme, ölçüler, tahmini filament miktarı, süre ve satış fiyatı bulunur. İlk hesapta Ayarlar’daki malzeme ve giderler, %15 doluluk, 1,2 mm duvar, %100 ölçek ve sıfır destek kullanılır. STL birimi başlangıçta milimetredir. 3MF için dosyadaki birim kullanılır.
3. Önizlemeye veya **İncele** düğmesine basın. Döndürme, yakınlaştırma, birim, ölçek ve parça seçimi burada bulunur. **Listeye ekle** ile düzenlediğiniz baskı ayarlarını kaydedin. Karttaki **Listeye ekle** varsayılan ayarları kullanır.
4. **3D Fiyat Listesi** bölümünde modellerin adedini değiştirin. Her satır ayrı bir baskı işidir. Hazırlık gideri satır başına bir kez uygulanır. Otomatik fiyatlar kayıtlı güncel katalogdan, elle girilen fiyatlar satır ayarından alınır. Fiyat listesi teklif değildir. Giderler ve otomatik fiyatlar değiştikçe yeniden hesaplanır.
5. **Ayarla** ile değişiklik yapıp **Listeyi güncelle** düğmesine basın. **Hesaba aktar** seçili modelin adını, adedini, malzemesini, tahmini ağırlığını ve süresini hesaplayıcıya aktarır. Kaydedilmemiş bir hesabınız varsa değiştirmeden önce onay istenir. Hesaplayıcıda maliyetleri inceleyip teklif oluşturabilirsiniz. Hesaplayıcıdan model yükleyip **Listeye ekle** düğmesine basarsanız o hesap için değiştirdiğiniz gider ve marj değerleri ilgili satırda korunur.
6. **Listeden çıkar** yalnızca fiyat satırını kaldırır. Dosya arşivde kalır. Model kartındaki indirme düğmesi özgün dosyayı verir. Çöp kutusu onaydan sonra dosyanın cihazdaki kopyasını, yerel önizlemeyi ve fiyat satırını siler. Önceden kaydedilen teklifler korunur.

### ZIP ile çok parçalı ürün ekleme

1. Aynı ürünün STL ve 3MF dosyalarını tek bir **şifresiz ZIP** içine koyun. Alt klasörler korunur. STL dosyalarını milimetre cinsinden hazırlayın. 3MF ölçüleri dosyadaki birime göre dönüştürülür.
2. Yayıncı girişi yaptıktan sonra **STL/3MF Arşivi → Dosya seç** ile ZIP’i açın veya arşiv alanına bırakın. Her ZIP için tek ürün kartı oluşur. Bir 3MF birden fazla baskı öğesi içeriyorsa parça sayısı dosya sayısından fazla olabilir.
3. **İncele** ile seti döndürün. **Yan yana** görünümü, aynı noktada başlayan parçaları birbirinden ayırır. **Özgün konum** dosyadaki koordinatları gösterir. Montajı program kendiliğinden oluşturmaz. Görünüm seçimi dosyayı, ölçüleri ve tutarı değiştirmez.
4. Alttaki küçük görsellerden veya açılır listeden bir parça seçin. Dörtten fazla parça varsa oklarla ilerleyin. **Tüm set** ile set fiyatına dönün. **Listeye ekle** veya **Listeyi güncelle** seçili parça ya da set için tek bir fiyat satırı kaydeder. Setin tüm parçaları için ortak filament ve baskı ayarları kullanılır.
5. Karttaki indirme düğmesi özgün ZIP’i verir. Ortak arşive gönderdiğinizde ZIP’in tüm içeriği herkes tarafından indirilebilir. Yayıncı oturumu açıksa yalnızca model içeren ZIP otomatik paylaşılır. Ek dosyalar varsa önce içeriği kontrol edip **GitHub’da yayınla** ile onaylayın.

Standart sıkıştırma (Deflate) ve sıkıştırmasız ZIP (Store) desteklenir. İç içe ZIP dosyaları ayrıca açılmaz. Standart 3MF paketleri doğrudan işlenir. Bölünmüş, şifreli veya ZIP64 gerektiren arşivleri kullanmayın. Bir model dosyası okunamazsa set kaydedilmez. Geometri kontrolünde açık yüzey bulunursa bütün setin fiyatı için önce dosyayı düzeltin.

Ziyaretçi galerisini kullanmak için siteyi v1.6.3 sürümüne güncelleyin. Siteyi güncellemek için uygulama paketini açıp site dosyalarını yayınlayın. **taisoft-arsiv** dalındaki model dosyalarını koruyun.

### Ürün adı ve baskı önizlemesi

- **Ürün adı ver** düğmesi görselin hemen altındadır. 72 karaktere kadar bir ad yazıp kaydedin. Sonradan değiştirmek için ürün adına veya kaleme tıklayın. Bu ad arşivde, 3D fiyat listesinde ve hesaba aktarımda kullanılır. Ürün ve dosya adına göre arama yapabilirsiniz. İndirmede özgün dosya adı korunur.
- **Baskı simülasyonu** dosyadaki geometriyi kullanır. Katman dokusu, üst yüzey çizgileri, ışık ve gölgeler baskının yaklaşık görünümünü verir. Renk ve katman aralığı temsilidir. Gerçek sonuç filament ve baskı ayarlarına bağlıdır.
- **Baskı fotoğrafı seç** ile JPG, PNG veya WebP biçimindeki fotoğrafınızı karta ekleyin. Uygulama görselin uzun kenarını en çok 720 piksele indirir. **Modelden oluştur** yeniden simülasyon üretir. Bu işlem yalnızca GitHub’da bulunan bir modelde özgün dosyayı indirir. Her iki seçenekte de 3D modelin geometrisi ve fiyatı korunur.
- Kartları düzenlemek için **Yayıncı girişi** yapın. Ortak kartlarda **GitHub’a kaydet** düğmesine basın. Ürün adı ve önizlemesi herkes tarafından görülebilir. Diğer cihazlarda **Yenile** ile güncel listeyi alın. Önceki sürümde yayınlanmış ve yalnızca GitHub’da bulunan modellerin görselini güncellemek için **Modelden oluştur** seçeneğini kullanın.
- Cihazda kayıtlı eski önizlemeler arşiv açıldığında sırayla yenilenir. Fotoğraf seçtiğiniz kartların görselleri korunur.

### Saklama ve büyük dosyalar

- Dosyalar, görüntüleri ve düzenlenebilir çalışma listesi cihazdaki tarayıcının IndexedDB veritabanında saklanır. GitHub’da yayınlanan modeller ayrıca ortak arşivde görünür. Düzenli kullanım için aynı tarayıcı ve GitHub Pages adresini kullanın. Gizli pencere, tarayıcı verilerinin silinmesi, yerel HTML’ye uygulanan kısıtlamalar veya cihazda yer kalmaması kayıtları etkileyebilir.
- **Ayarlar → Yedekle** teklifleri ve ayarları kapsar. Model dosyalarını ayrıca indirin ve kendi yedeğinizi koruyun.
- Arşive eklemede uygulama dosya boyutu sınırı koymaz. Cihazın boş alanı, tarayıcının kotası ve dosya okuma kapasitesi geçerlidir. Bir arşiv kaydı yapılamazsa uygulama uyarır. Tekil STL ve 3MF önce kaydedilir. ZIP için önce model dosyalarının okunabildiği doğrulanır. Önizleme oluşturulamazsa kaydedilmiş dosyayı indirebilir ve okumayı yeniden deneyebilirsiniz.
- Dosya seçildiğinde ayrı bir yükleme yapılır. Aynı isimdeki eski modelin üzerine yazılmaz. Birden fazla modeli yüklerken tek tek işlenir. Durdur düğmesi kalan sırayı iptal eder.

### Kurulum ve deneme

- **Hemen denemek için** tek dosyalık HTML’yi indirin, tarayıcıda açın ve sayfa altında v1.6.3 yazdığını kontrol edin. STL / 3MF → Örnek model yoluyla iki dişliyi birlikte görebilirsiniz. Kendi modelinizi yüklemek için yayıncı girişi yapın.
- **GitHub Pages kullanıyorsanız** mevcut projenizin köküne güncel paketin içeriğini yükleyin. Alt klasörleri ve `.github/workflows/filament.yml` dosyasını da güncelleyin. Yayın işlemi tamamlandıktan sonra yeni sürüme geçmek için sayfayı yenileyin. Eski sekme açıksa kaydedilmemiş hesabı kaydedip sekmeyi kapatın ve siteyi tekrar açın.
- **Yerel kullanıyorsanız** ZIP’in tamamını çıkardığınızda `index.html` içinden yayıncı oturumuyla STL, 3MF ve ZIP açabilirsiniz. PDF ve ekran okuma dâhil yerel kullanım için tek dosyalık HTML sürümü tüm bileşenleri içerir.
- Model okuyucusu ve örnek 3MF uygulamaya gömülüdür. Model yüklenirken başka bir dosya indirilmez. Tarayıcı arka planda çalışmaya izin vermediğinde aynı model okuyucusu açık sekmede çalışır. Bu durumda büyük dosyalar işlenirken sekme kısa süreyle yanıt vermeyebilir.
- Dosya sağlayıcınız içeriği okuyamazsa dosyayı önce cihazın İndirilenler veya Dosyalar klasörüne kaydedin. Geçersiz dosya, eksik üçgen verisi veya açık kenar uyarısında modeli yeniden dışa aktarın. Başka dosya seç ile tekrar deneyebilirsiniz.

## STL, 3MF ve ZIP ile fiyat hesaplama

1. Yayıncı oturumu açtıktan sonra **Yeni hesap → STL / 3MF → Model yükle** ile dosyanızı açın. Bilgisayarda üstteki alana sürükleyip bırakabilirsiniz. **Örnek model** düğmesi, iki dişliden oluşan 3MF dosyasını açar.
2. Görünümü değiştirmek için modeli sürükleyin. Yaklaştırma, uzaklaştırma ve sıfırlama düğmeleri görünümü değiştirir. Aynı işlevler için model alanına odaklanıp yön tuşlarını, +, − ve Home tuşlarını kullanabilirsiniz.
3. **STL** için varsayılan birim milimetredir. Dosyayı santimetre, inç veya metre cinsinden hazırladıysanız doğru birimi seçin. **3MF** için birim dosyadan okunur. Birden çok baskı öğesi varsa **Fiyatlandırılacak parça** alanından bir öğe veya tüm seti seçin. Tek öğe içinde birleştirilmiş alt bileşenler birlikte kalır.
4. X, Y ve Z ölçülerini kontrol edin. **Ölçek** tüm boyutları birlikte değiştirir. %200 seçilirse uzunluk iki, geometrik hacim sekiz katına çıkar. Önizlemedeki yakınlaştırma baskı boyutunu değiştirmez.
5. **İç doluluk**, **Duvar kalınlığı**, **Destek payı** ve **Filament türü** alanlarını ayarlayın. **Yoğunluk ve baskı hızı** altında filament yoğunluğunu ve yazıcının saatte kullandığı ortalama gramı düzenleyebilirsiniz. Malzeme fiyatının kaynağı ve tarihi gösterilir.
6. **Hesaba aktar** ile tahmini gramaj ve süreyi ana ekrana taşıyın. Üretim ve satış ayarlarını kontrol edin. Tekrar incele ile modeli yeniden düzenleyin. Tüm parçaları seçtiyseniz ana formdaki 1 adet bir set anlamına gelir. Örneğin iki parçalı bir seti üç kez basmak için adet alanına 3 girin.
7. **Teklif oluştur** ile PDF hazırlayabilirsiniz. Kayıtta model türü, ölçeklenmiş ölçü özeti, doluluk ve malzeme tüketim hacmi saklanır. Model dosyası ve görüntüsü müşteri teklifine veya yedeğe eklenmez. Sayfa yenilendiğinde veya teklif tekrar açıldığında 3B önizleme için modeli arşivden açabilirsiniz.

### Tahminin kapsamı

- ASCII ve ikili STL ile ZIP tabanlı 3MF üçgen ağları okunur. Standart 3MF üretim listesi, ölçek, dönme, yansıma, tekrar eden parçalar ve arşiv içindeki model bağlantıları desteklenir. Tek işlemde bir dosya açılır. Bağımsız modelleri tek ZIP içine koyabilir veya aynı 3MF içinde ayrı üretim öğeleri olarak dışa aktarabilirsiniz.
- Kapalı üçgenlerin işaretli hacimleri toplanır. Modelin geometrik hacmi ile kullanılan plastik miktarı farklıdır. Tahminde eşdeğer yarıçap `3 × hacim / yüzey alanı` alınır. Duvar kalınlığı bu yarıçaptan düşülüp kalan oran küpüyle iç hacim tahmin edilir. Duvarların arası doluluk oranıyla hesaplanır. Destek payı bu miktara yüzde olarak eklenir. Nihai ağırlık, malzeme hacmi ile yoğunluğun çarpımıdır. Süre, tahmini ağırlığın saatte tüketilen grama bölünmesiyle bulunur.
- Örnek olarak 10 × 10 × 10 mm kapalı bir küpün hacmi 1 cm³ olur. %100 doluluk, sıfır destek ve 1,24 g/cm³ yoğunluk seçildiğinde 1,24 g hesaplanır.
- Açık kenarlar, tutarsız yüzey yönleri ve bozuk arşivler hesaplamayı engelleyebilir. Modeli onarıp tekrar dışa aktarın. Çok parçalı 3MF’de sağlam bir öğeyi ayrı seçebilirsiniz. Kesişen hacimler toplanır. Kendini kesen yüzeyler, çok ince ayrıntılar ve karmaşık iç boşluklar hataya yol açabilir.
- Her hesapta tek bir filament profili kullanılır. 3MF içindeki renkler, malzeme atamaları, yazıcı profilleri, G-code ve dilimleyici ayarları otomatik uygulanmaz. Önizleme renkleri parçaları ayırt etmeye yarar. Modeli dilimledikten sonra gerçek gramaj ve süre ile doğrulayın.
- Görüntüleme ve fiyatlandırma için modelin bellekte işlenebilmesi gerekir. 3MF veya ZIP açılırken sıkıştırılmış verinin genişlemesi, kopyalar dâhil geometri karmaşıklığı ve baskı listesi (en fazla 1.500 öğe) kontrol edilir. Düşük bellekli cihazlarda modeli sadeleştirin. Yalnızca G-code içeren arşivler, şifreli paketler ve dosya dışı bağlantılar desteklenmez.

[3MF çekirdek biçim tanımı](https://github.com/3MFConsortium/spec_core/blob/master/3MF%20Core%20Specification.md)

## Hangi fiyat kullanılır?

**Baskı bilgileri → Fiyatlar** bölümünde filament türünü seçin. Her satırda ürün, satıcı, doğrulama tarihi, stok durumu ve 1 kg bedeli yer alır. Mağaza adına dokunarak ürün sayfasına gidebilirsiniz.

- **Otomatik** seçim, izlenen mağazalarda ilgili tür için doğrulanabilen stoklu 1 kg’lık ürünlerin en düşük tek makara satış fiyatını kullanır. Renk ve alt tür fiyatı değiştirebilir. Kargo, havale ve çoklu alım indirimleri hesaba katılmaz.
- **Belirli ürün** için fiyat düğmesine dokunun. Yeni liste geldiğinde o ürünün fiyatı izlenir. Stok biterse yeni ürün veya alış fiyatı seçmeniz istenir.
- **Kendi fiyatınız** için ₺/kg alanına gerçek alış bedelinizi yazın. Sonraki hesaplara da uygulamak için Ayarlar’da ilgili filamentin fiyatını kaydedin. Otomatik takibe dönmek için **Stoklu en düşük fiyatı izle** seçeneğini işaretleyin.
- **Listeyi yenile** sitenin yayımladığı son veriyi getirir. Site açıldığında, görünür hâle geldiğinde ve açık kaldığı sürece saatte bir listeyi kontrol eder. Bağlantı kesilirse son liste ve tarihi korunur. Üç günü aşan veya yeniden doğrulanamayan fiyatların yanında uyarı görünür.
- **Yerel HTML** için Fiyatlar → Fiyat dosyası seç ile yenilenmiş `fiyatlar.json` dosyasını açın. Bu dosyayı yayımlanmış uygulamada Fiyatlar → Listeyi indir ile alabilirsiniz. Bu işlem müşteri yedeklerinden ayrıdır.

### 27 Aralık 2026 tarihinde doğrulanan örnek fiyatlar

Aşağıda takip edilen 16 ürün arasından her tür için birer örnek gösterilir. Tutarlar değişebilir. Güncel kontrol tarihini uygulamada doğrulayın.

| Filament | Ürün sayfası | TL/kg |
| --- | --- | ---: |
| PLA | [3DMANYA · microZEY PLA Pro Basic](https://3dmanya.com/urun/microzey-pla-pro-basic) | 459,00 |
| PLA+ | [İstanbul Filament · PLA+ 500 Siyah](https://www.istanbulfilament.com/pla-500mms-ten-rengi1kg-1885) | 459,00 |
| PETG | [3DMANYA · microZEY HS PETG](https://3dmanya.com/urun/microzey-hs-petg) | 419,00 |
| ABS | [İstanbul Filament · ABS Siyah](https://www.istanbulfilament.com/abs-siyah-1.75-mm-1kg-muhendislik-filament) | 575,00 |
| ASA | [3DMANYA · Filamix ASA](https://3dmanya.com/urun/filamix-asa) | 824,90 |
| TPU | [İstanbul Filament · TPU 95A Naturel](https://www.istanbulfilament.com/tpu-95a-filament-naturel-seffaf-1-kg-175mm-005-mm) | 850,00 |
| Naylon | [Proff 3D · Sunlu Easy PA Siyah](https://www.proff3d.com/sunlu-easy-pa-nylon-filament-black-siyah-1.75mm-1-kg) | 1.194,95 |

## GitHub Pages ve otomatik güncelleme

1. [Sin3DTasarim deposunu](https://github.com/sdemiroglu/Sin3DTasarim) açın. Varsayılan dalı `main` olarak kullanın.
2. ZIP’i açın. `index.html`, `assets`, `scripts`, `test` ve **`.github/workflows/filament.yml`** dahil tüm içeriği dizin yapısını koruyarak depo köküne ekleyin. GitHub Desktop veya Git kullanmak gizli klasörleri de taşımanızı kolaylaştırır. Tarayıcıdan yüklediyseniz iş akışı dosyasının depoda göründüğünü kontrol edin. Eksikse **Add file → Create new file** alanına `.github/workflows/filament.yml` yolunu yazıp aynı adlı dosyanın içeriğini ekleyin.
3. **Settings → Pages → Build and deployment → Source → GitHub Actions** seçeneğini kullanın. Gerekirse Actions sekmesinden iş akışlarını etkinleştirin.
4. **Actions → TaiSoft 3D fiyat kontrolü ve Pages yayını → Run workflow** ile ilk yayını başlatın. İşlem başarıyla tamamlanınca Settings → Pages bölümündeki site adresini açın. Önceki sürüm açıksa eski sekmeleri kapatıp sayfayı yeniden açın.
5. Akış `main` değiştiğinde ve her gün Türkiye saatiyle **07.17** için planlanmıştır. GitHub zamanlaması gecikebilir. Testlerden sonra ürün sayfaları kontrol edilir ve güncel dosyalar Pages’e yüklenir. Bu işlem kaynak dalınıza otomatik kayıt yazmaz. Görev durduysa en son başarılı yayının tarihi uygulamada kalır.

[Pages yayın kaynağı](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) · [Zamanlanmış iş akışları](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)

## Cihazınıza ekleme

| Cihaz | Uygulama olarak açma |
| --- | --- |
| Windows | Chrome veya Edge’de yayın adresini açın. Uygulamayı yükle düğmesini ya da tarayıcının yükleme menüsünü kullanın. |
| Android | Chrome’da yayın adresini açın. Tarayıcının menüsünde Ana ekrana ekle ve ardından Yükle seçeneğini kullanın. |
| iPhone | Safari’de yayın adresini açın. Paylaş → Ana Ekrana Ekle yolunu izleyin. Görünüyorsa Web Uygulaması Olarak Aç seçeneğini etkinleştirin. |

[Apple iPhone kılavuzu](https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/ios) · [Chrome web uygulamaları](https://support.google.com/chrome/answer/9658361?hl=tr)

İlk açılışta yaklaşık 11 MB uygulama dosyası önbelleğe alınır. Bir süre bağlantıyı açık tutun. Tarayıcı önbelleği temizlenirse ilk açılışta yeniden internet gerekir. Yükleme düğmesinin davranışı tarayıcıya göre değişebilir.

## Fotoğrafla hesaplama

1. **Yeni hesap → Ürün fotoğrafı → Fotoğraf çek** veya **Yükle** ile fotoğrafı açın. Baskının tamamını karşıdan, zıt renkli düz bir fon önünde ve gölgesiz çekin.
2. Birden fazla belirgin nesne varsa **Seç** ile yalnızca baskıya dokunun. Alternatif olarak baskının çevresinde bir kutu çizin. Kutunun dışı ölçülmez. Bitişik nesneler için **Renk** ile tek renkteki bağlı alanı seçin veya **Çiz** ile dış hattı çizin.
3. **Ekle** ve **Sil** ile kenarları, boşlukları ve gölgeleri düzeltin. **Geri al** son işlemi geri alır. **Sadece seçim** kutusunu açıp yalnızca istediğiniz parçanın kaldığını kontrol edin. Ölçümde ve sonuç önizlemesinde sadece seçili pikseller kullanılır.
4. **Gerçek yükseklik** değerini mm olarak girin. Örneğin 15 cm için 150 yazın. Genişlik önerisi görünen oranlardan türetilir. İsterseniz gerçek genişliği de yazın.
5. Yuvarlak kesitte yatay dilimler dairesel varsayılır. Vazo seçimi üstü açık, tabanı kapalı bir kabı modeller. Sabit derinlikli parçalarda gerçek derinliği girin.
6. Filament, yoğunluk, duvar kalınlığı, doluluk ve baskı hızını kontrol edin. Hız için yazıcınızın **saatte tükettiği gramı** kullanın. 100 g’lık bir iş 5 saat sürüyorsa 20 g/sa girin.
7. **Tahmini aktar** ile ana hesaba dönün. **Tekrar incele** ile seçim ve ölçüleri değiştirebilirsiniz.

Fotoğraf bir ön tahmin verir. Uygulama görünür alanı renk ve sınırlarından ayırır. Malzemeyi, görünmeyen derinliği, destekleri veya iç dolguyu tek kareden tespit edemez. Özellikle karmaşık modellerde kesin teklif için dilimleyici değerleriyle veya gerçek gramaj ve süreyle doğrulayın.

## Dilimleyici ekranı ve elle giriş

**Ekran görüntüsü** sekmesine toplam gramaj ve süreyi içeren net bir baskı özeti yükleyin. Türkçe ve İngilizce metinler cihazda okunur. **320 g**, **0,32 kg**, **18 saat**, **2h 35m** ve **02:35:00** gibi biçimler desteklenir. Otomatik okuma hatalı çıkarsa özeti kırpın veya bulunan değerleri elle düzeltin. İki alanı kontrol edip **Onayla ve aktar** düğmesini kullanın.

**Elle giriş** bölümünde destekler dahil bir parçanın gramajını, saatini ve dakikasını yazın. Çoklu tablanın toplamını aynen girip adedi tekrar çarpmayın. Virgül veya nokta ondalık ayırıcıdır. Binlik ayırıcı kullanmayın.

## Giderler ve satış

Otomatik güncelleme filament fiyatları için geçerlidir. Diğer ilk değerler örnektir. Elektrik ücretini, makine giderini, işçiliği, fire oranını ve hedef marjı kendinize göre düzenleyin. Ayarlara kaydettiğiniz varsayılanlar yeni hesaplarda uygulanır.

| Kalem | Hesap |
| --- | --- |
| Filament | Gram × TL/kg ÷ 1.000 |
| Elektrik | Ortalama watt × saat × TL/kWh ÷ 1.000 |
| Makine | Saat × makinenin saatlik bakım ve amortisman bedeli |
| Fire | İlk üç kalemin toplamı × başarısızlık oranı ÷ (1 − başarısızlık oranı) |
| İşçilik | Dakika × saatlik ücret ÷ 60 |
| Sipariş | Adet × (üretim + fire + işçilik) + tek seferlik hazırlık |
| Satış fiyatı | Toplam maliyet ÷ (1 − hedef kâr marjı) |
| Gerçekleşen kâr | Satış tutarı − gerçekleşen toplam maliyet |

Yüzdeler formüllerde kesir olarak kullanılır. Hedef marj, net satış tutarı üzerinden hesaplanır. Satış hesabında ara değerlerin hassasiyeti korunur. Ekrandaki gider satırları kuruşa yuvarlanır. Birim fiyat yuvarlaması çoklu işlerde birkaç kuruşluk fark oluşturabilir. Kâr hesabı yalnızca girdiğiniz giderleri kapsar.

**Örnek baskı** için 320 g PLA, 459 TL/kg, 18 saat, 150 W, 5 TL/kWh, 12 TL/sa makine, %10 başarısız baskı, 20 dakika işçilik ve 480 TL/sa işçilik ücreti kullanıldığında sonuç aşağıdaki gibidir.

| Örnek sonuç | Tutar |
| --- | ---: |
| Filament, elektrik, makine | 146,88 + 13,50 + 216,00 TL |
| Fire, işçilik | 41,82 + 160,00 TL |
| Toplam maliyet | **578,20 TL** |
| Satış fiyatı, %30 marj | **826,00 TL** |
| Tahmini kâr | 247,80 TL |

## Teklif, PDF ve yedek

Yeni hesaplar ve 3D fiyat listesi yalnızca yukarıdaki giderlerle fiyatlandırılır. Daha önce kaydedilmiş tekliflerin toplamları geçmişte ve doğrudan indirilen PDF’de korunur. Düzenlemek için açtığınızda güncel formül uygulanır. Aynı teklifin üzerine kaydettikten sonra yeni tutar geçerli olur.

- **Teklif oluştur** ile müşteri adını ve teslim koşullarını ekleyin. PDF’de Tai_Soft logosu, işletme iletişimi ve satış tutarları bulunur. Üretim maliyetleri ve kâr müşteriye gösterilmez.
- **Kaydet** teklifin geçerli tarayıcıdaki kopyasını oluşturur. **PDF indir** doğrudan çıktı verir. PDF indirmek tek başına kayıt oluşturmaz.
- **Tekliflerim** bölümünden bir teklifi düzenleyebilir, kopyalayabilir, arayabilir veya silebilirsiniz. Para simgesinden iş tamamlandığında tüm adetlerin gerçek toplam maliyetini girin.
- Hesaplamada kullanılan ölçüm fotoğrafları ve ekran görüntüleri tekliflere veya yedeğe eklenmez. Sayfa yenilendiğinde bu görüntüler silinir. Model önizlemeleri arşivde saklanır. Kaydetmediğiniz değişiklikler de sayfa yenilendiğinde kaybolur.
- Kayıtlar tarayıcıya ve site adresine bağlıdır. Cihazlar arasında otomatik eşitleme yoktur. **Ayarlar → Yedekle** ile JSON dosyası alın. Diğer cihazda **İçe aktar** ile yükleyin. Aynı numaralı teklifler korunur, ayarlar yedekten alınır.
- Müşteri bilgilerini içeren yedekleri ve teklifleri GitHub deposuna yüklemeyin.

## Bilgisayarda güncelleme ve testler

**Windows** bilgisayarda ZIP’in içeriğini yazma izniniz olan bir klasöre çıkarın. Bilgisayarınızda Python 3.10 veya üstü kuruluysa `Fiyatlari_Yenile.cmd` dosyasını çalıştırın. Bağlantı kurulunca fiyatları indirip yeni HTML’yi açar. Önceki HTML’deki kayıtlar için Fiyatlar → Fiyat dosyası seç yoluyla kaynak klasöründe oluşan `fiyatlar.json` dosyasını kullanabilirsiniz. HTML’yi kullanmak için Python gerekmez.

**Geliştiriciler** proje kökünden aşağıdaki komutları çalıştırabilir. Python betikleri ek paket gerektirmez. Testler Node.js 20 veya üstünü ve Python 3.10 veya üstünü kullanır.

```sh
python3 scripts/build.py --models-only
node --test test/*.test.js
python3 -m unittest discover -s test -p "test_*.py"
python3 scripts/prices.py
python3 scripts/build.py
python3 -m http.server 8080 --bind 127.0.0.1
```

[Yerel test adresi](http://127.0.0.1:8080/)

- `scripts/sources.json` takip edilen ürünleri içerir. `scripts/prices.py` ürün kimliğini, net ağırlığı, TL fiyatını ve stok durumunu doğrular. Tüm fiyat sorguları başarısız olursa mevcut dosyaları koruyarak işlemi durdurur. Mağaza sayfası değişirse kaynaklar yeniden kontrol edilmelidir.
- `scripts/build.py` çevrimdışı önbellek sürümünü yeniler. Yeni ZIP ve bağımsız HTML bir üst dizinde `TaiSoft_3D_v163_release` klasörüne yazılır.
- `github.js` herkese açık model dizinini okur, dosyaları doğrular ve yetkili yayınları ayrı dala yazar.
- `archive.js` model arşivini, önizlemeleri ve 3D fiyat listesi işlemlerini yönetir.
- `scripts/model-loader.js` arka planda ve sekmede dosya okuma yollarını, `scripts/model-ui.js` model ekranını yönetir. Kaynakları düzenledikten sonra `scripts/build.py` çalıştırın. Oluşturulan `models.js` derlemede yeniden yazılır.
- `assets/model/mesh.js` geometriyi okur ve yüzeyleri kontrol eder. `geometry.js` tüketimi, `viewer.js` etkileşimli görünümü, `models.js` dosya ve fiyat işlemlerini yönetir. `assets/model/disli.stl` ve `assets/model/disli-seti.3mf` deneme dosyalarıdır. `scripts/samples.py` ile yeniden üretilebilir.
- `mask.js` ve `media.js` seçimi, kamerayı ve ekran okumayı yönetir. `core.js` hacim ve maliyetleri, `prices.js` fiyatları, `app.js` form ve teklifleri, `pdf.js` baskıya hazır teklifi işler.
- Bağımlılıklar `assets` dizinindedir. Yazı tipi, 3MF okuyucu, OCR ve PDF bileşenlerinin lisans bilgileri `licenses` dizinindedir.
