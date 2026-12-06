# TURN sunucusu (sesli arama)

Aramalar önce doğrudan (P2P) bağlanmayı dener. Operatör NAT'ı (CGNAT) veya kurumsal
güvenlik duvarı arkasındaki cihazlar için TURN aktarıcısı gerekir.

1. DNS: `turn.sockettype.com` A kaydı → `178.208.187.65` (Cloudflare proxy KAPALI / DNS only).
2. Sunucu: `/opt/coturn` içine `docker-compose.yml` ve `turnserver.conf` (örnekten) koy,
   `static-auth-secret` olarak uzun rastgele bir değer yaz, `docker compose up -d`.
3. Traefik: `turn.traefik.yaml` dosyasını `/data/coolify/proxy/dynamic/turn.yaml` olarak kopyala.
4. Coolify ortam değişkenleri:
   - `TURN_SECRET` = coturn'daki `static-auth-secret`
   - `TURN_URLS` = `turn:178.208.187.65:3478?transport=udp,turn:178.208.187.65:3478?transport=tcp,turns:turn.sockettype.com:443?transport=tcp`
5. Güvenlik duvarı açıksa: 3478/udp+tcp ve 49160-49360/udp.

Kimlik bilgileri kısa ömürlüdür (TURN REST API şeması): `/api/calls/ice` her istekte
`süre:kullanıcıId` + HMAC-SHA1 imzası üretir.
