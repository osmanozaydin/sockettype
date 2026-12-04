export type LegalDoc = {
  slug: string;
  title: string;
  updatedAt: string;
  sections: Array<{ heading: string; body: string }>;
};

export const LEGAL_DOCS: LegalDoc[] = [
  {
    slug: "kullanim-kosullari",
    title: "Kullanım Koşulları",
    updatedAt: "2026-05-04",
    sections: [
      {
        heading: "1. Hizmet",
        body: "SocketType; elektrikli araç şarj haritası, rota planlama, haberler ve ST Sosyal özelliklerini sunar. Hizmeti kullanarak bu koşulları kabul etmiş olursunuz.",
      },
      {
        heading: "2. Hesap ve yaş",
        body: "Hesap oluşturmak için 18 yaşını doldurmuş olmanız gerekir. Doğru ve güncel bilgi vermek sizin sorumluluğunuzdadır. Hesabınızı başkalarıyla paylaşmamalısınız.",
      },
      {
        heading: "3. İçerik",
        body: "ST Sosyal’de paylaştığınız metin, görsel ve hikayelerden siz sorumlusunuz. Yasa dışı, nefret içeren, yanıltıcı veya başkalarının haklarını ihlal eden içerik yasaktır. SocketType uygunsuz içeriği kaldırma hakkını saklı tutar.",
      },
      {
        heading: "4. Harita ve şarj verisi",
        body: "İstasyon bilgileri üçüncü taraf kaynaklardan derlenir; anlık uygunluk değişebilir. Rota önerileri yardımcı niteliktedir; sürüş güvenliği sürücüye aittir.",
      },
      {
        heading: "5. Değişiklikler",
        body: "Koşulları güncelleyebiliriz. Önemli değişikliklerde uygulamada veya web’de bilgilendirme yapılır.",
      },
    ],
  },
  {
    slug: "gizlilik",
    title: "Gizlilik Politikası",
    updatedAt: "2026-05-04",
    sections: [
      {
        heading: "1. Topladığımız veriler",
        body: "Hesap için ad, kullanıcı adı, e-posta, doğum tarihi ve şifre özeti; favoriler, araçlar, rotalar; sosyal paylaşımlar, beğeniler ve takipler; teknik günlükler ve çerez tercihleri işlenebilir.",
      },
      {
        heading: "2. Kullanım amacı",
        body: "Veriler hesabı yönetmek, harita/rota deneyimini kişiselleştirmek, haber ve sosyal özellikleri sunmak, güvenliği sağlamak ve yasal yükümlülükleri yerine getirmek için kullanılır.",
      },
      {
        heading: "3. Saklama ve güvenlik",
        body: "Veriler hizmet süresi boyunca ve yasal zorunluluklar ölçüsünde saklanır. Erişim kontrolleri ve oturum koruması uygulanır.",
      },
      {
        heading: "4. Haklarınız",
        body: "Hesabınızdaki profil bilgilerini güncelleyebilir, destek kanallarından erişim/silme talebi iletebilirsiniz. 18 yaş altı kullanıcı kabul edilmez.",
      },
      {
        heading: "5. İletişim",
        body: "Gizlilik talepleriniz için destek@sockettype.com adresine yazabilirsiniz.",
      },
    ],
  },
  {
    slug: "cerez",
    title: "Çerez Politikası",
    updatedAt: "2026-05-04",
    sections: [
      {
        heading: "1. Neden çerez kullanıyoruz?",
        body: "Oturumunuzu sürdürmek, tercihlerinizi hatırlamak ve temel site işlevlerini sağlamak için çerezler kullanırız.",
      },
      {
        heading: "2. Zorunlu çerezler",
        body: "Giriş oturumu (sockettype_session) gibi güvenlik ve oturum çerezleri hizmetin çalışması için gereklidir.",
      },
      {
        heading: "3. Tercih çerezleri",
        body: "Çerez onayı tercihiniz (kabul/red) tarayıcınızda saklanır. Reddettiğinizde yalnızca zorunlu çerezler kullanılır; analitik veya pazarlama çerezi işletilmez.",
      },
      {
        heading: "4. Yönetim",
        body: "Tercihinizi banner üzerinden değiştirebilir veya tarayıcı ayarlarından çerezleri silebilirsiniz. Zorunlu çerezler olmadan giriş yapılamayabilir.",
      },
    ],
  },
];

export function getLegalDoc(slug: string) {
  return LEGAL_DOCS.find((d) => d.slug === slug) ?? null;
}
