# SocketType iOS (Native)

Expo Router + `react-native-maps`. WebView yok. API: `https://sockettype.com`.

## Çalıştırma

```bash
cd mobile
npm install
npx expo start
```

## TestFlight için senden gerekenler

PC başında olmana gerek yok; bunları sohbete yapıştırman yeterli:

1. **Expo hesabı**  
   - Expo e-posta + şifre (veya `EXPO_TOKEN`)  
   - Yoksa https://expo.dev üzerinden ücretsiz oluştur

2. **Apple Developer Team ID**  
   - developer.apple.com → Account → Membership → Team ID

3. **App Store Connect API Key** (tercih edilen)  
   - appstoreconnect.apple.com → Users and Access → Integrations → App Store Connect API  
   - **Issuer ID**  
   - **Key ID**  
   - **.p8 dosyasının içeriği** (AuthKey_XXXXX.p8)  
   - Role: **Admin** veya **App Manager**

4. **Uygulama adı / Bundle ID onayı**  
   - Şu an: `SocketType` / `com.sockettype.app`  
   - Değişsin dersen söyle

Bunları alınca sırayla:
- `eas init` / Apple credentials kaydı  
- iOS production build (cloud)  
- App Store Connect’te app kaydı  
- TestFlight submit  

## API

Mobil auth `Authorization: Bearer <token>` kullanır. Login/register yanıtında `token` döner.
