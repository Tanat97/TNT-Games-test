TNT Games sınaq nüsxəsi. Əsas sayt: https://tanat97.github.io/TNT-Games/

## Qəhvə Küçəsi (kofe/)

Birinci şəxsdən 3D co-op simulyator, 1–4 oyunçu: köhnə küçədə balaca qəhvəxana işlədirsən. Janrı və əsas dövrəsi Tea Runners tipli "dəmlə, daşı, yığ, yu" oyunlarından ilham alır; adı, küçəsi, modelləri, məhsulları və qaydaları bizimdir.
- Avadanlıq: espresso maşını (yaşıl işıqda götür, gecikəndə acılaşır), filtr qəhvə (bir dəmləmə 8 fincan), süd köpükləyən (sarı zona latte, narıncı kapuçino, qırmızı yanıq), soba (kruassan), toster (sendviç), soyuducu (limonad), yuyucu (basılı saxlayıb yu), zibil qabı.
- Müştərilər masalarda oturub istəyini başının üstündə göstərir, 8 qonşu dükan qapıdan zəng vurub sifariş verir, bahşiş sürətə və keyfiyyətə görədir. Fincanlar sayılıdır: masalardan və qonşuların qapısından boşları yığmaq lazımdır.
- Gün 08:00–20:00 (5 dəqiqə), sonda satış, bahşiş, xərc və icarə hesabatı. 7 səviyyə, reytinq ulduzları, kassadan masa, terras, böyük sini, fincan, ikinci başlıq, sürətli maşın, şagird, radio, neon lövhə, divar rəngi.
- Məntiq `sim.js`-dədir (qrafikasız, node-da test olunur). Onlayn: otağı quran qəhvəxananı hesablayır və 0,2 saniyədə vəziyyəti göndərir, qonaqlar əməllərini göndərir; sini hər oyunçunun özünündür, pul və alınanlar ortaqdır. PeerJS adı `tnt-kofe-v1-<kod>`, dəvət linki `?otaq=KOD`.
- Qrafika Blender 5.3-də: 7 prosedur tekstura (taxta döşəmə, kərpic, mərmər, daş küçə, kafel, əhəng daşı, tente), 40-dan çox model, küçənin və qəhvəxananın panoraması (əks), göy, örtük şəkli, buxar, tüstü və sikkə hissəcikləri. Skriptlər layihə qovluğunda `/mnt/project-files/kofe/scripts/`.
- three.js 0.170 CDN-dən yüklənir.

## Göl Qurudanlar (gol/)

Birinci şəxsdən 3D co-op simulyator, 1–4 oyunçu: kəndin lilli su anbarını qurudursan. Janrı və əsas dövrəsi Desert Cleaner tipli "təmizlə, daşı, sat, aləti yenilə" oyunlarından ilham alır; adı, məkanı, modelləri və qaydaları bizimdir.
- Su iki mərhələdə çəkilir: əvvəl bütün göl bəndlərə qədər bir səviyyədə, sonra 4 hövzə ayrıca. Lil qatı 121×121 şəbəkədədir, yalnız sudan çıxan yerdən götürülür. Məntiq `sim.js`-dədir (qrafikasız, node-da test olunur).
- Onlayn: otağı quran gölü hesablayır, 0,4 saniyədə vəziyyəti, 0,25 saniyədə lil dəyişikliklərini göndərir; çən hər oyunçunun özünündür, pul və alınanlar ortaqdır. PeerJS adı `tnt-gol-v1-<kod>`, səsli söhbət platformadan özü qoşulur. Dəvət linki `?otaq=KOD`.
- Qrafika Blender 5.3-də: teksturlar (ot, lil, çatlamış gil, qum, pas, su dalğası), 30 model, vadinin panoraması (əks və səma), səhər dumanı, su və lil hissəcikləri. Skriptlər layihə qovluğunda `/mnt/project-files/gol/scripts/`.
- three.js 0.170 CDN-dən yüklənir.

## OILROT: Abşeron (oilrot/)

Birinci şəxsdən 3D co-op zombi atıcısı, 1–4 oyunçu, boş yerləri botlar doldurur. Kompüter üçündür (klaviatura və siçan). Eyni oyunun Steam üçün Windows versiyası ayrıca yığılır; bu qovluq onun sayt nüsxəsidir.
- Onlayn: otağı quran oyunu hesablayır (`js/sim.js`), qalanlar ona qoşulur. Sayt körpüsü `js/webbridge.js`: PeerJS adı `tnt-oilrot-v1-<kod>`, ona görə səsli söhbət və Firebase ehtiyat yolu platformadan özü qoşulur. Dəvət linki `?otaq=KOD`.
- Səsli söhbət: saytın səs zolağı, oyunun içində V mikrofonu açır və bağlayır. Mikrofon yalnız açılanda istənir, söhbət yazılmır.
- Mikrofonsuz əlaqə: Z nişan alınan yerə işarə qoyur (zombiyə, əşyaya və ya yerə), B hazır sözlər siyahısını açır (1–8). Sözlər `assets/vo/` qovluğundadır: eSpeak NG ilə Azərbaycan dilində sintez olunub, radio filtrindən keçirilib, hər qəhrəmanın öz səsi var.
- Qrafika: Blender modelləri, insanlar Microsoft Rocketbox (MIT), silahlar Poly Haven (CC0) və CC BY 4.0 müəllifləri. Tam siyahı `oilrot/CREDITS.md` faylında və oyunun menyusundadır.
- three.js 0.170 CDN-dən yüklənir.
