TNT Games sınaq nüsxəsi. Əsas sayt: https://tanat97.github.io/TNT-Games/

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
