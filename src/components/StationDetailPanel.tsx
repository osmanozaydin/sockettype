"use client";

import { StationCommunity } from "@/components/StationCommunity";
import { useState } from "react";
import {
  ArrowUpRight,
  ChevronUp,
  CreditCard,
  Leaf,
  MapPin,
  Navigation,
  Phone,
  PlugZap,
  Share2,
  Star,
  X,
  Zap,
} from "lucide-react";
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

type SocketNow = { status: string; since: string | null };

function socketState(now?: SocketNow) {
  switch (now?.status) {
    case "FREE":
      return { label: "Müsait", tone: "free" as const, note: null };
    case "IN_USE":
      return {
        label: "Şarjda",
        tone: "busy" as const,
        note: now.since ? `${now.since} itibarıyla kullanımda` : "Kullanımda",
      };
    case "RESERVED":
      return { label: "Rezerve", tone: "busy" as const, note: null };
    case "FAULT":
      return {
        label: "Arızalı",
        tone: "fault" as const,
        note: now.since ? `${now.since} itibarıyla arızalı` : null,
      };
    default:
      return { label: "Bilinmiyor", tone: "muted" as const, note: null };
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

  const freeCount = detail
    ? detail.sockets.filter((s) => s.now?.status === "FREE").length
    : null;
  // Detay geldiyse anlık soket durumunu esas al (liste birkaç dakika geride olabiliyor)
  const isAvailable = detail ? (freeCount ?? 0) > 0 : station.available;
  const maxPower = detail?.sockets.length
    ? Math.max(...detail.sockets.map((s) => s.power || 0))
    : null;

  return (
    <>
      {collapsedMobile && (
        <aside
          className="pointer-events-auto absolute inset-x-3 z-[960] md:hidden"
          style={{ bottom: "calc(max(14px, env(safe-area-inset-bottom)) + 78px)" }}
        >
          <button
            type="button"
            onClick={onToggleSheetCollapsed}
            className="glass-strong animate-panel flex w-full items-center gap-3 rounded-[20px] p-2.5 pr-3 text-left"
          >
            <span
              className={`grid h-11 w-11 shrink-0 place-items-center rounded-[14px] text-white ${
                isAvailable ? "bg-[var(--teal)]" : "bg-[var(--amber)]"
              }`}
            >
              <Zap size={20} strokeWidth={2.4} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="eyebrow block truncate text-[10px]">{station.brand}</span>
              <span className="mt-0.5 block truncate text-[15px] font-semibold">{title}</span>
            </span>
            <ChevronUp size={20} className="text-[var(--muted)]" />
          </button>
        </aside>
      )}

      <aside
        className={`animate-sheet glass-strong pointer-events-auto absolute inset-x-0 bottom-0 z-[960] flex max-h-[78dvh] flex-col rounded-t-[30px] md:inset-x-auto md:bottom-4 md:right-4 md:top-[92px] md:max-h-none md:w-[390px] md:rounded-[20px] ${
          collapsedMobile ? "max-md:hidden" : ""
        }`}
      >
        <button
          type="button"
          onClick={onToggleSheetCollapsed}
          className="flex w-full shrink-0 justify-center pb-1 pt-2.5 md:hidden"
          aria-label="Paneli küçült"
        >
          <span className="grabber" />
        </button>

        <div className="scroll-thin safe-bottom min-h-0 flex-1 overflow-y-auto px-5 pt-1 md:pb-5 md:pt-5">
          {/* Başlık */}
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <p className="eyebrow truncate">{station.brand}</p>
              <h2 className="font-display mt-1.5 text-[24px] leading-[1.1]">
                {title}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="btn btn-ghost btn-sm btn-icon shrink-0 rounded-full"
              aria-label="Kapat"
            >
              <X size={17} />
            </button>
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5">
            <span className={`badge ${isAvailable ? "badge-teal" : "badge-amber"}`}>
              <span className="dot" />
              {isAvailable
                ? detail
                  ? `${freeCount}/${detail.sockets.length} soket müsait`
                  : "Müsait soket var"
                : "Şu an dolu"}
            </span>
            {station.green === "EVET" && (
              <span className="badge badge-teal">
                <Leaf size={12} />
                Yeşil enerji
              </span>
            )}
            <span className="badge badge-muted num">{station.sockets.length} soket</span>
          </div>

          {/* Hızlı istatistik */}
          {detail && !loading && (
            <div className="mt-4 grid grid-cols-3 gap-2">
              <div className="panel-2 px-3 py-2.5">
                <p className="text-[10.5px] text-[var(--faint)]">Boş</p>
                <p className="num mt-0.5 text-[17px] text-[var(--teal)]">
                  {freeCount ?? "—"}
                  <span className="text-xs text-[var(--muted)]">/{detail.sockets.length}</span>
                </p>
              </div>
              <div className="panel-2 px-3 py-2.5">
                <p className="text-[10.5px] text-[var(--faint)]">Maks. güç</p>
                <p className="num mt-0.5 text-[17px]">
                  {maxPower ?? "—"}
                  <span className="text-xs text-[var(--muted)]"> kW</span>
                </p>
              </div>
              <div className="panel-2 px-3 py-2.5">
                <p className="text-[10.5px] text-[var(--faint)]">Tür</p>
                <p className="mt-0.5 truncate text-[14px] font-semibold">
                  {detail.smart === "EVET" ? "Akıllı" : "Standart"}
                </p>
              </div>
            </div>
          )}

          {/* Eylemler */}
          <div className="mt-4 flex gap-2">
            <button
              type="button"
              onClick={() => {
                if (!user) {
                  onRequireAuth();
                  return;
                }
                onGo?.(station, detail);
              }}
              className="btn btn-primary btn-lg flex-1"
            >
              <Navigation size={18} strokeWidth={2.4} />
              Buraya git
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
              className={`btn btn-ghost btn-lg w-[52px] px-0 ${
                isFavorite ? "!border-[rgba(183,119,15,0.35)] text-[var(--amber)]" : ""
              }`}
              aria-label={isFavorite ? "Favoriden çıkar" : "Favorile"}
              aria-pressed={isFavorite}
            >
              <Star size={19} fill={isFavorite ? "currentColor" : "none"} />
            </button>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button type="button" onClick={() => void shareTesla()} className="btn btn-ghost">
              <Share2 size={15} />
              Tesla’ya paylaş
            </button>
            {detail?.phone ? (
              <a href={`tel:${detail.phone}`} className="btn btn-ghost">
                <Phone size={15} />
                Ara
              </a>
            ) : (
              <span className="btn btn-ghost pointer-events-none opacity-40">
                <Phone size={15} />
                Telefon yok
              </span>
            )}
          </div>

          {shareHint && <p className="notice notice-info mt-3 text-xs">{shareHint}</p>}

          {loading && (
            <div className="mt-5 space-y-2">
              <div className="skeleton h-14 rounded-[14px]" />
              <div className="skeleton h-20 rounded-[14px]" />
              <div className="skeleton h-20 rounded-[14px]" />
            </div>
          )}

          {!loading && detail && (
            <div className="mt-5 space-y-5 text-sm">
              {/* Soketler */}
              <section>
                <h3 className="eyebrow mb-2.5">Soketler</h3>
                <div className="space-y-2">
                  {detail.sockets.map((socket) => {
                    const st = socketState(socket.now);
                    const free = st.tone === "free";
                    const busyS = st.tone === "busy";
                    const fault = st.tone === "fault";
                    return (
                      <div key={socket.id} className="panel-2 flex items-center gap-3 p-3">
                        <span
                          className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${
                            free
                              ? "bg-[var(--teal-soft)] text-[var(--teal)]"
                              : busyS
                                ? "bg-[var(--amber-soft)] text-[var(--amber)]"
                                : fault
                                  ? "bg-[var(--danger-soft)] text-[var(--danger)]"
                                  : "bg-black/[0.06] text-[var(--muted)]"
                          }`}
                        >
                          <PlugZap size={18} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-semibold">
                            {socket.type}{" "}
                            <span className="font-normal text-[var(--muted)]">
                              · {socket.subType.replaceAll("_", " ")}
                            </span>
                          </p>
                          <p className="num mt-0.5 text-xs text-[var(--muted)]">
                            #{socket.socketNumber} · {socket.power} kW
                            {socket.price > 0 ? ` · ${socket.price} TL` : ""}
                          </p>
                          {st.note && (
                            <p className={`mt-0.5 text-xs font-medium ${fault ? "text-[var(--danger)]" : "text-[var(--amber)]"}`}>
                              {st.note}
                            </p>
                          )}
                        </div>
                        <span
                          className={`badge ${free ? "badge-teal" : busyS ? "badge-amber" : fault ? "badge-danger" : "badge-muted"}`}
                        >
                          {st.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Konum */}
              <section className="panel-2 p-4">
                <div className="flex items-start gap-3">
                  <MapPin size={17} className="mt-0.5 shrink-0 text-[var(--muted)]" />
                  <div className="min-w-0">
                    <p className="leading-relaxed text-[var(--ink-2)]">{detail.address}</p>
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${detail.lat},${detail.lng}`}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)] hover:underline"
                    >
                      Google Maps’te aç
                      <ArrowUpRight size={13} />
                    </a>
                  </div>
                </div>
              </section>

              {/* Bilgiler */}
              <section className="divide-y divide-[var(--line)] overflow-hidden rounded-[14px] border border-[var(--line)]">
                {[
                  ["Operatör", detail.operatortitle],
                  [
                    "Hizmet",
                    detail.serviceType === "HALKA_ACIK" ? "Halka açık" : detail.serviceType,
                  ],
                  ["Akıllı istasyon", detail.smart === "EVET" ? "Evet" : "Hayır"],
                ].map(([k, v]) => (
                  <div key={k} className="flex items-center justify-between gap-4 px-4 py-3">
                    <span className="text-[var(--muted)]">{k}</span>
                    <span className="truncate text-right font-medium">{v}</span>
                  </div>
                ))}
              </section>

              {detail.paymentTypes?.length > 0 && (
                <section>
                  <h3 className="eyebrow mb-2.5">Ödeme</h3>
                  <div className="flex flex-wrap gap-1.5">
                    {detail.paymentTypes.map((p) => (
                      <span key={p.name} className="badge badge-muted">
                        <CreditCard size={12} />
                        {p.name}
                      </span>
                    ))}
                  </div>
                </section>
              )}

              {(detail.reportUrl || detail.reservationUrl) && (
                <div
                  className={`grid gap-2 ${
                    detail.reportUrl && detail.reservationUrl ? "grid-cols-2" : "grid-cols-1"
                  }`}
                >
                  {detail.reportUrl && (
                    <a
                      href={detail.reportUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn-ghost"
                    >
                      Operatör sitesi
                      <ArrowUpRight size={14} />
                    </a>
                  )}
                  {detail.reservationUrl && (
                    <a
                      href={detail.reservationUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn-ghost"
                    >
                      Rezervasyon
                      <ArrowUpRight size={14} />
                    </a>
                  )}
                </div>
              )}

              {station ? (
                <StationCommunity
                  key={station.id}
                  stationId={station.id}
                  stationName={station.title}
                  user={user}
                  onRequireAuth={onRequireAuth}
                />
              ) : null}
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
