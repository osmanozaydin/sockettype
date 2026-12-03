# SarjMap (Web)

Türkiye’deki EPDK şarj istasyonlarını Leaflet haritasında gösteren web uygulaması.

## Özellikler

- EPDK istasyon listesi + detay API proxy
- Leaflet harita ve marker clustering
- Marka / müsaitlik / yeşil enerji filtreleri
- Kullanıcı kayıt / giriş (SQLite + JWT cookie)
- Favori istasyonlar

## Kurulum

```bash
npm install
npm run db:push
npm run dev
```

Uygulama: [http://localhost:3000](http://localhost:3000)
