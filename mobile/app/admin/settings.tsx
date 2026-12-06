import { useState } from "react";
import { adminApi, type AdminAppSettings } from "@/src/api/admin";
import { AdminGate, AdminScroll, Btn, Card, Field, Intro, Loading, Notice, SectionTitle, ToggleRow, useAdminData } from "@/src/components/admin/ui";

export default function AdminSettings() {
  return (
    <AdminGate>
      <Settings />
    </AdminGate>
  );
}

function Settings() {
  const { data, error } = useAdminData(() => adminApi.settings());
  const [edited, setForm] = useState<AdminAppSettings | null>(null);
  const form = edited ?? data?.settings ?? null;
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);

  if (!form) {
    return (
      <AdminScroll>
        <Notice text={error} error />
        {!error ? <Loading /> : null}
      </AdminScroll>
    );
  }

  const site = (p: Partial<AdminAppSettings["site"]>) => setForm({ ...form, site: { ...form.site, ...p } });
  const mobile = (p: Partial<AdminAppSettings["mobile"]>) => setForm({ ...form, mobile: { ...form.mobile, ...p } });
  const llm = (p: Partial<AdminAppSettings["llm"]>) => setForm({ ...form, llm: { ...form.llm, ...p } });

  const save = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const d = await adminApi.saveSettings(form);
      setForm(d.settings);
      setMessage({ text: "Ayarlar kaydedildi", ok: true });
    } catch (e) {
      setMessage({ text: e instanceof Error ? e.message : "Kaydedilemedi", ok: false });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminScroll>
      <Intro>Değişiklikler kaydedildiği anda web ve mobil uygulamada geçerli olur.</Intro>

      <SectionTitle>Site</SectionTitle>
      <Card>
        <Field label="Başlık" value={form.site.title} onChangeText={(title) => site({ title })} />
        <Field
          label="Destek e-posta"
          value={form.site.supportEmail}
          onChangeText={(supportEmail) => site({ supportEmail })}
          autoCapitalize="none"
          keyboardType="email-address"
        />
        <ToggleRow label="Bakım modu" value={form.site.maintenanceMode} onChange={(maintenanceMode) => site({ maintenanceMode })} />
      </Card>

      <SectionTitle>Mobil</SectionTitle>
      <Card>
        <Field label="Min sürüm" value={form.mobile.minAppVersion} onChangeText={(minAppVersion) => mobile({ minAppVersion })} autoCapitalize="none" />
        <ToggleRow label="Zorunlu güncelleme" value={form.mobile.forceUpdate} onChange={(forceUpdate) => mobile({ forceUpdate })} />
        <ToggleRow
          label="Rotada favori firmaları kullan"
          value={form.mobile.routeUsesFavoriteBrands}
          onChange={(routeUsesFavoriteBrands) => mobile({ routeUsesFavoriteBrands })}
        />
        <ToggleRow
          label="Favori yetmezse uyarı göster"
          value={form.mobile.showBrandFallbackPrompt}
          onChange={(showBrandFallbackPrompt) => mobile({ showBrandFallbackPrompt })}
        />
      </Card>

      <SectionTitle>LLM</SectionTitle>
      <Card>
        <ToggleRow label="LLM açık" value={form.llm.enabled} onChange={(enabled) => llm({ enabled })} />
        <Field label="Chat model (DeepSeek)" value={form.llm.chatModel} onChangeText={(chatModel) => llm({ chatModel })} autoCapitalize="none" />
        <Field label="Karar model (Laya)" value={form.llm.layaModel} onChangeText={(layaModel) => llm({ layaModel })} autoCapitalize="none" />
        <ToggleRow label="Laya kapısı" value={form.llm.useLayaGate} onChange={(useLayaGate) => llm({ useLayaGate })} />
        <ToggleRow label="DeepSeek tool-calling" value={form.llm.useDeepSeekTools} onChange={(useDeepSeekTools) => llm({ useDeepSeekTools })} />
        <Field
          label="Max tool turu (1–12)"
          value={String(form.llm.maxToolRounds)}
          keyboardType="number-pad"
          onChangeText={(v) => {
            const n = Number.parseInt(v.replace(/\D/g, ""), 10);
            llm({ maxToolRounds: Number.isFinite(n) ? Math.min(12, Math.max(1, n)) : 1 });
          }}
        />
      </Card>

      <Notice text={message?.text ?? null} error={message ? !message.ok : false} />
      <Btn label={busy ? "Kaydediliyor…" : "Kaydet"} variant="primary" small={false} disabled={busy} onPress={() => void save()} />
    </AdminScroll>
  );
}
