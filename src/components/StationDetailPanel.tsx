"use client";

import { useState } from "react";
import { shareRouteToTesla } from "@/lib/share-route";
import type { AuthUser, StationDetail, StationSummary } from "@/lib/types";

type Props = {
  station: StationSummary | null;
  detail: StationDetail | null;
  loading: boolean;
  user: AuthUser | null;
  isFavorite: boolean;
  sheetCollapsed?: boolean;
  onClose: () => void;
  onToggleSheetCollapsed?: () => void;
  onToggleFavorite: () => void;
  onRequireAuth: () => void;
  onGo?: (station: StationSummary, detail: StationDetail | null) => void;
};

function statusLabel(status?: string) {
  switch (status) {
    case "FREE":
      return "Müsait";
    case "BUSY":
    case "CHARGING":
      return "Meşgul";
    default:
      return status ?? "Bilinmiyor";
  }
}

export function StationDetailPanel({
  station,
  detail,
  loading,
  user,
  isFavorite,
  sheetCollapsed = false,
  onClose,
  onToggleSheetCollapsed,
  onToggleFavorite,
  onRequireAuth,
  onGo,
}: Props) {
  const [shareHint, setShareHint] = useState<string | null>(null);

  if (!station) return null;

  const lat = detail?.lat ?? station.lat;
  const lng = detail?.lng ?? station.lng;
  const title = detail?.title ?? station.title;
  const collapsedMobile = sheetCollapsed;

  async function shareTesla() {
    setShareHint(null);
    const result = await shareRouteToTesla({
      lat,
      lng,
      label: title,
    });
    if (result.ok && result.method === "open") {
      setShareHint("Harita açıldı. Tesla uygulamasına paylaşım listesinden de gönderebilirsiniz.");
    } else if (result.ok && result.method === "share") {
      setShareHint("Paylaşım listesinden Tesla’yı seçin.");
    }
  }

  return (
    <>
      {collapsedMobile && (
        <aside className="pointer-events-auto absolute inset-x-2 bottom-2 z-[960] sm:inset-x-3 sm:bottom-3 md:hidden">
          <button
            type="button"
            onClick={onToggleSheetCollapsed}
            className="mobile-sheet flex w-full flex-col items-stretch rounded-2xl border border-[var(--line)] bg-[rgba(18,32,26,0.94)] px-4 pt-2 pb-3 text-left text-white shadow-[var(--map-shadow)] backdrop-blur"
          >
            <span className="mx-auto mb-2 h-1 w-10 rounded-full bg-white/35" />
            <span className="flex items-center gap-3">
              <span className="min-w-0 flex-1">
                <span className="block text-[11px] font-semibold tracking-[0.14em] text-white/60 uppercase">
                  {station.brand}
                </span>
                <span className="block truncate font-[family-name:var(--font-display)] text-lg font-bold">
                  {title}
                </span>
              </span>
              <span className="shrink-0 rounded-xl bg-white/15 px-2.5 py-1.5 text-xs font-semibold">
                Aç
              </span>
            </span>
          </button>
        </aside>
      )}

      <aside
        className={`animate-panel mobile-sheet pointer-events-auto absolute inset-x-2 bottom-2 z-[960] max-h-[min(58vh,32rem)] overflow-auto rounded-2xl border border-[var(--line)] bg-[rgba(255,255,255,0.97)] p-3 shadow-[var(--map-shadow)] backdrop-blur sm:inset-x-3 sm:bottom-3 sm:rounded-3xl sm:p-4 md:inset-x-auto md:top-36 md:right-4 md:bottom-4 md:w-[380px] md:max-h-[calc(100%-10rem)] ${
          collapsedMobile ? "max-md:hidden" : ""
        }`}
      >
      <button
        type="button"
        onClick={onToggleSheetCollapsed}
        className="mb-2 flex w-full flex-col items-center gap-1 md:hidden"
        aria-label="Paneli küçült"
      >
        <span className="h-1 w-10 rounded-full bg-[var(--line)]" />
        <span className="text-[11px] font-semibold text-[var(--muted)]">
          Haritayı görmek için dokun veya haritaya tıkla
        </span>
      </button>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold tracking-[0.16em] text-[var(--accent)] uppercase">
            {station.brand}
          </p>
          <h2 className="mt-1 font-[family-name:var(--font-display)] text-xl font-bold leading-tight">
            {title}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-full px-2 py-1 text-sm text-[var(--muted)] hover:bg-[var(--bg)]"
        >
          ✕
        </button>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold ${
            station.available
              ? "bg-[var(--accent-soft)] text-[var(--accent-strong)]"
              : "bg-[#fff4e5] text-[var(--warn)]"
          }`}
        >
          {station.available ? "Müsait soket var" : "Şu an müsait değil"}
        </span>
        {station.green === "EVET" && (
          <span className="rounded-full bg-[#ecfdf5] px-3 py-1 text-xs font-semibold text-emerald-700">
            Yeşil enerji
          </span>
        )}
        <span className="rounded-full bg-[var(--bg)] px-3 py-1 text-xs font-semibold text-[var(--muted)]">
          {station.sockets.length} soket
        </span>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => {
            if (!user) {
              onRequireAuth();
              return;
            }
            onGo?.(station, detail);
          }}
          className="rounded-2xl bg-[var(--accent)] px-3 py-2.5 text-sm font-semibold text-white hover:bg-[var(--accent-strong)]"
        >
          Git
        </button>
        <button
          type="button"
          onClick={() => void shareTesla()}
          className="rounded-2xl border border-[var(--line)] px-3 py-2.5 text-sm font-semibold hover:bg-[var(--bg)]"
        >
          Tesla’ya paylaş
        </button>
        <button
          type="button"
          onClick={() => {
            if (!user) {
              onRequireAuth();
              return;
            }
            onToggleFavorite();
          }}
          className="rounded-2xl border border-[var(--line)] px-3 py-2.5 text-sm font-semibold hover:bg-[var(--bg)]"
        >
          {isFavorite ? "Favoriden çıkar" : "Favorile"}
        </button>
        {detail?.phone ? (
          <a
            href={`tel:${detail.phone}`}
            className="rounded-2xl border border-[var(--line)] px-3 py-2.5 text-center text-sm font-semibold hover:bg-[var(--bg)]"
          >
            Ara
          </a>
        ) : (
          <span className="rounded-2xl border border-dashed border-[var(--line)] px-3 py-2.5 text-center text-sm text-[var(--muted)]">
            Telefon yok
          </span>
        )}
      </div>

      {shareHint && (
        <p className="mt-2 rounded-2xl bg-[var(--accent-soft)] px-3 py-2 text-xs text-[var(--accent-strong)]">
          {shareHint}
        </p>
      )}

      {loading && (
        <p className="mt-4 text-sm text-[var(--muted)]">Detaylar yükleniyor...</p>
      )}

      {!loading && detail && (
        <div className="mt-4 space-y-4 text-sm">
          <div>
            <p className="text-[var(--muted)]">Adres</p>
            <p className="mt-1 font-medium">{detail.address}</p>
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${detail.lat},${detail.lng}`}
              target="_blank"
              rel="noreferrer"
              className="mt-2 inline-block text-xs font-semibold text-[var(--accent-strong)] hover:underline"
            >
              Google Maps’te aç ({detail.lat.toFixed(5)}, {detail.lng.toFixed(5)})
            </a>
          </div>

          <div>
            <p className="text-[var(--muted)]">Operatör</p>
            <p className="mt-1 font-medium">{detail.operatortitle}</p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <p className="text-[var(--muted)]">Hizmet</p>
              <p className="mt-1 font-medium">
                {detail.serviceType === "HALKA_ACIK" ? "Halka açık" : detail.serviceType}
              </p>
            </div>
            <div>
              <p className="text-[var(--muted)]">Akıllı istasyon</p>
              <p className="mt-1 font-medium">{detail.smart === "EVET" ? "Evet" : "Hayır"}</p>
            </div>
          </div>

          {detail.paymentTypes?.length > 0 && (
            <div>
              <p className="text-[var(--muted)]">Ödeme</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {detail.paymentTypes.map((p) => (
                  <span
                    key={p.name}
                    className="rounded-full bg-[var(--bg)] px-2.5 py-1 text-xs font-semibold"
                  >
                    {p.name}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div>
            <p className="mb-2 text-[var(--muted)]">Soketler</p>
            <div className="space-y-2">
              {detail.sockets.map((socket) => {
                const availability = socket.availability?.[0];
                return (
                  <div
                    key={socket.id}
                    className="rounded-2xl border border-[var(--line)] bg-white p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-semibold">
                        {socket.type} · {socket.subType.replaceAll("_", " ")}
                      </p>
                      <span className="text-xs font-semibold text-[var(--accent-strong)]">
                        {statusLabel(availability?.status)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[var(--muted)]">
                      {socket.socketNumber} · {socket.power} kW
                      {socket.price > 0 ? ` · ${socket.price} TL` : ""}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {(detail.reportUrl || detail.reservationUrl) && (
            <div
              className={`grid gap-2 pt-1 ${
                detail.reportUrl && detail.reservationUrl
                  ? "grid-cols-2"
                  : "grid-cols-1"
              }`}
            >
              {detail.reportUrl && (
                <a
                  href={detail.reportUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-2xl border border-[var(--line)] px-3 py-2.5 text-center text-sm font-semibold hover:bg-[var(--bg)]"
                >
                  Operatör sitesi
                </a>
              )}
              {detail.reservationUrl && (
                <a
                  href={detail.reservationUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-2xl border border-[var(--line)] px-3 py-2.5 text-center text-sm font-semibold hover:bg-[var(--bg)]"
                >
                  Rezervasyon
                </a>
              )}
            </div>
          )}
        </div>
      )}
      </aside>
    </>
  );
}
