# Minik Transformer · Dil modeli atölyesi

[Türkçe demoyu aç](https://navycoder70.github.io/minik-transformer/?lang=tr) · [English](README.md)

Tarayıcıda rastgele ağırlıklardan başlayan küçük bir dil modeli eğit. Bir sonraki kelimeyi tahmin et, dikkat ağırlıklarını gör ve modelini bilgisayarına indir.

![Atölye](docs/demo.png)

## İlk deney

- Sayfadaki 100 örnekle eğitimi izle. Başlangıca **mavi** yaz ve modelin hangi kelimeye ağırlık verdiğine bak.
- Sıcaklığı artırıp olasılıkları karşılaştır. Ardından birkaç kez metin üret.
- Her satıra bir örnek gelecek şekilde kendi metnini yaz. En fazla 500 satır ve satır sonlarıyla birlikte 6000 birim kullanabilirsin.
- Ağırlıkları indir. Daha sonra **Model aç** ile aynı tahmin modeline dönebilirsin. Sözlük verindeki kelimeleri içerdiği için kişisel bilgi kullanma.

Örnek Türkçe modelin 1.808 parametresi var. İlk doğrulama kaybı 3,388, seçilen 280. adımda 0,799. Yalnız önceki birime bakan karşılaştırma modelinin kaybı 1,257. Doğrulama verisi adım seçiminde de kullanıldığı için bu değer bağımsız bir test sonucu değildir.

Node 22 ile `npm ci`, `npm run dev`, `npm test`, `npm run build` ve Chrome kuruluysa `npm run browser` çalıştır. [Teknik açıklama](docs/architecture.md).
