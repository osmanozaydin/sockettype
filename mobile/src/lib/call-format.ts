/** Sohbet akışındaki arama kaydı (DM mesajları API'sindeki `calls`). */
export type CallLog = {
  id: string;
  callerId: string;
  /** ended | missed | declined | busy | failed */
  status: string;
  createdAt: string;
  durationSec: number;
};

/** 45 sn · 12 dk · 1 sa 5 dk */
export function formatCallDuration(sec: number) {
  if (sec < 60) return `${Math.max(1, sec)} sn`;
  const min = Math.round(sec / 60);
  if (min < 60) return `${min} dk`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} sa ${m} dk` : `${h} sa`;
}

/** WhatsApp benzeri başlık ve alt satır. */
export function describeCall(call: CallLog, meId: string | null) {
  const outgoing = call.callerId === meId;
  const answered = call.status === "ended" && call.durationSec > 0;
  const missed = !answered && !outgoing;
  const title = answered
    ? outgoing
      ? "Giden sesli arama"
      : "Gelen sesli arama"
    : missed
      ? "Cevapsız sesli arama"
      : "Sesli arama";
  const detail = answered
    ? formatCallDuration(call.durationSec)
    : outgoing
      ? call.status === "declined"
        ? "Reddedildi"
        : call.status === "busy"
          ? "Meşgul"
          : call.status === "failed"
            ? "Bağlanamadı"
            : "Cevap yok"
      : call.status === "declined"
        ? "Reddettin"
        : "Cevapsız";
  return { outgoing, answered, missed, title, detail };
}
