import { promises as fs } from "fs";
import path from "path";
import { getStationDetail } from "@/lib/epdk";
import type { StationDetail } from "@/lib/types";

/**
 * EPDK istasyon listesi soket tipi / güç / fiyat içermez; bunlar yalnızca
 * istasyon detayında gelir. Rota tercihleri (DC/AC, en ucuz, en hızlı) için
 * her istasyonun özetini önbellekte tutarız. Güç ve soket tipi nadiren değişir,
 * fiyatlar daha sık değişebildiği için kayıtlar 12 saatte bir tazelenir.
 */
export type StationSpecs = {
  /** En yüksek DC gücü (kW), DC soket yoksa 0 */
  dcKw: number;
  /** En yüksek AC gücü (kW), AC soket yoksa 0 */
  acKw: number;
  dcCount: number;
  acCount: number;
  /** En düşük DC / AC birim fiyatı (TL/kWh), bilinmiyorsa null */
  dcPrice: number | null;
  acPrice: number | null;
  at: number;
};

const FILE = path.join(process.cwd(), "data", "station-specs.json");
const TTL_MS = 12 * 60 * 60 * 1000;

let cache: Map<number, StationSpecs> | null = null;
let loading: Promise<Map<number, StationSpecs>> | null = null;
let writeTimer: ReturnType<typeof setTimeout> | null = null;
const inflight = new Map<number, Promise<StationSpecs | null>>();
/** EPDK art arda hata verirse bir süre hiç denemeyiz (devre kesici). */
let failStreak = 0;
let downUntil = 0;

export function specsSourceDown() {
  return Date.now() < downUntil;
}

async function load() {
  if (cache) return cache;
  loading ??= fs
    .readFile(FILE, "utf8")
    .then((raw) => new Map<number, StationSpecs>(Object.entries(JSON.parse(raw)).map(([k, v]) => [Number(k), v as StationSpecs])))
    .catch(() => new Map<number, StationSpecs>())
    .then((m) => (cache = m));
  return loading;
}

function scheduleWrite() {
  if (writeTimer) return;
  writeTimer = setTimeout(() => {
    writeTimer = null;
    if (!cache) return;
    const obj = Object.fromEntries(cache);
    void fs
      .mkdir(path.dirname(FILE), { recursive: true })
      .then(() => fs.writeFile(FILE, JSON.stringify(obj), "utf8"))
      .catch((e) => console.error("[station-specs] yazılamadı", e));
  }, 2000);
}

export function specsFromDetail(detail: Pick<StationDetail, "sockets">): StationSpecs {
  const s: StationSpecs = { dcKw: 0, acKw: 0, dcCount: 0, acCount: 0, dcPrice: null, acPrice: null, at: Date.now() };
  for (const socket of detail.sockets ?? []) {
    const dc = String(socket.type).toUpperCase().includes("DC");
    const power = Number(socket.power) || 0;
    const price = Number(socket.price) > 0 ? Number(socket.price) : null;
    if (dc) {
      s.dcCount++;
      s.dcKw = Math.max(s.dcKw, power);
      if (price != null) s.dcPrice = s.dcPrice == null ? price : Math.min(s.dcPrice, price);
    } else {
      s.acCount++;
      s.acKw = Math.max(s.acKw, power);
      if (price != null) s.acPrice = s.acPrice == null ? price : Math.min(s.acPrice, price);
    }
  }
  return s;
}

/** İstasyon detayı başka bir yerden alındığında önbelleği besler. */
export async function rememberSpecs(id: number, detail: Pick<StationDetail, "sockets">) {
  const m = await load();
  m.set(id, specsFromDetail(detail));
  scheduleWrite();
}

async function fetchOne(id: number): Promise<StationSpecs | null> {
  const existing = inflight.get(id);
  if (existing) return existing;
  const p = getStationDetail(id, { timeoutSec: 8 })
    .then(async (d) => {
      failStreak = 0;
      const s = specsFromDetail(d);
      (await load()).set(id, s);
      scheduleWrite();
      return s;
    })
    .catch(() => {
      if (++failStreak >= 4) {
        downUntil = Date.now() + 90_000;
        failStreak = 0;
        console.warn("[station-specs] EPDK detay yanıt vermiyor, 90 sn ara veriliyor");
      }
      return null;
    })
    .finally(() => inflight.delete(id));
  inflight.set(id, p);
  return p;
}

/**
 * Verilen istasyonların özelliklerini döner. Eksik/eskimiş olanları
 * sınırlı eşzamanlılıkla EPDK'dan çeker; süre bütçesi dolarsa elde olanla döner.
 */
export async function getSpecs(
  ids: number[],
  opts: { budgetMs?: number; maxFetch?: number; concurrency?: number } = {},
): Promise<Map<number, StationSpecs>> {
  const m = await load();
  const now = Date.now();
  const missing = ids.filter((id) => {
    const s = m.get(id);
    return !s || now - s.at > TTL_MS;
  });
  const queue = missing.slice(0, opts.maxFetch ?? 60);
  if (queue.length && !specsSourceDown()) {
    const deadline = now + (opts.budgetMs ?? 9000);
    const workers = Array.from({ length: Math.min(opts.concurrency ?? 6, queue.length) }, async () => {
      while (queue.length && Date.now() < deadline && !specsSourceDown()) {
        const id = queue.shift()!;
        await Promise.race([fetchOne(id), new Promise((r) => setTimeout(r, Math.max(0, deadline - Date.now())))]);
      }
    });
    await Promise.all(workers);
  }
  const out = new Map<number, StationSpecs>();
  for (const id of ids) {
    const s = m.get(id);
    if (s) out.set(id, s);
  }
  return out;
}
