# SocketType Brand Kit

Yazılı marka odaklı, sade kimlik. Mobil uygulamalar için ikon ve wordmark buradan alınır.

## Marka

- **Ad:** SocketType
- **Wordmark:** `Socket` (ink) + `Type` (accent)
- **Monogram:** `ST`
- **Ton:** sade, modern, harita/sürüş odaklı

## Renkler

| Token | Hex | Kullanım |
| --- | --- | --- |
| Ink | `#12201A` | Ana metin, koyu yüzey |
| Accent | `#0F8F6C` | Type, CTA, ikon zemin |
| Accent strong | `#0B6F54` | Hover / aktif |
| Accent soft | `#DFF5EC` | Soft yüzey |
| Line | `#D7E2DB` | Kenarlık |
| BG | `#F3F6F4` | Sayfa arka planı |
| Danger | `#C2410C` | Uyarı / iptal |

## Tipografi

- Display / logo: **Syne** (600–800)
- Body / UI: **Manrope** (400–700)
- Tracking: wordmark’ta hafif negatif (`-0.02em` civarı)

## Dosyalar

```
public/brand/
  logo-wordmark.svg          # Ana yazılı logo (açık zemin)
  logo-wordmark-light.svg    # Koyu zemin için
  logo-monochrome.svg        # Tek renk baskı
  icon-app.svg               # 1024 App Store / Play ikonu
  icon-app-dark.svg          # Koyu alternatif
  icon-foreground.svg        # Adaptive icon foreground (Android)
  exports/                   # Raster önizlemeler (jpg/png)
```

## Mobil kullanım

- **iOS:** `icon-app.svg` → 1024×1024 PNG export
- **Android adaptive:** background `#0F8F6C`, foreground `icon-foreground.svg`
- **Splash / header:** `logo-wordmark.svg` veya light varyant
- **Favicon / PWA:** monogram `ST` karesi

## Kullanım kuralları

1. Wordmark’ı sıkıştırmayın; en-boy oranını koruyun.
2. `Type` rengi accent kalmalı (monochrome hariç).
3. Logo etrafında en az ikon yüksekliğinin %20’si boşluk bırakın.
4. Gölge, gradient, outline veya ekstra ikon eklemeyin.
