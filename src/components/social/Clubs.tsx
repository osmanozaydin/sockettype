"use client";

import { useEffect, useState } from "react";
import { Car, Check, Loader2, Plus, Search, Settings2, Users } from "lucide-react";
import { Sheet } from "@/components/ui/Sheet";

export type Club = {
  key: string;
  name: string;
  brand: string;
  model: string;
  members: number;
  joined: boolean;
  ownsVehicle: boolean;
};

export type ClubLists = { joined: Club[]; suggested: Club[]; clubs: Club[] };

export async function fetchClubs(q = ""): Promise<ClubLists> {
  const res = await fetch(`/api/social/clubs${q ? `?q=${encodeURIComponent(q)}` : ""}`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Kulüpler yüklenemedi");
  return data;
}

export async function setClubMembership(clubKey: string, join: boolean): Promise<{ joined: boolean; members: number }> {
  const res = await fetch("/api/social/clubs", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ clubKey, join }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "İşlem başarısız");
  return data;
}

/** Kulüp akışındaki seçim çubuğu: “Tüm kulüplerim” + üye olunan kulüpler. */
export function ClubBar({
  joined,
  active,
  onSelect,
  onManage,
}: {
  joined: Club[];
  active: string | null;
  onSelect: (key: string | null) => void;
  onManage: () => void;
}) {
  return (
    <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
      <button type="button" className="chip shrink-0" data-active={active == null} onClick={() => onSelect(null)}>
        <Users size={13} />
        Tüm kulüplerim
      </button>
      {joined.map((c) => (
        <button key={c.key} type="button" className="chip shrink-0" data-active={active === c.key} onClick={() => onSelect(c.key)}>
          <Car size={13} />
          {c.name}
        </button>
      ))}
      <button type="button" className="chip shrink-0" onClick={onManage}>
        <Settings2 size={13} />
        Kulüpler
      </button>
    </div>
  );
}

function ClubRow({ club, onToggle, onOpen }: { club: Club; onToggle: (c: Club) => Promise<void>; onOpen?: (c: Club) => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <div className="flex items-center gap-3 rounded-[12px] border border-[var(--line)] p-2.5">
      <button
        type="button"
        onClick={() => onOpen?.(club)}
        className="flex min-w-0 flex-1 items-center gap-3 text-left"
        disabled={!onOpen || !club.joined}
      >
        <span className="tile shrink-0" style={{ ["--tone" as string]: club.ownsVehicle ? "var(--c-teal, var(--teal))" : "var(--c-blue, var(--accent))" }}>
          <Car size={16} />
        </span>
        <span className="min-w-0">
          <span className="block truncate text-[14px] font-semibold">{club.name}</span>
          <span className="block text-xs text-[var(--muted)]">
            {club.members.toLocaleString("tr-TR")} üye{club.ownsVehicle ? " · garajında var" : ""}
          </span>
        </span>
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={() => {
          setBusy(true);
          void onToggle(club).finally(() => setBusy(false));
        }}
        className={`btn btn-sm ${club.joined ? "btn-ghost" : "btn-social"}`}
      >
        {busy ? <Loader2 size={14} className="animate-spin" /> : club.joined ? <Check size={14} /> : <Plus size={14} />}
        {club.joined ? "Üyesin" : "Katıl"}
      </button>
    </div>
  );
}

/** Kulüpleri keşfet / yönet. */
export function ClubsSheet({
  open,
  onClose,
  onChanged,
  onOpenClub,
}: {
  open: boolean;
  onClose: () => void;
  onChanged: () => void;
  onOpenClub: (key: string) => void;
}) {
  const [q, setQ] = useState("");
  const [data, setData] = useState<{ q: string; lists: ClubLists } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const term = q.trim();
    const handle = window.setTimeout(
      () =>
        void fetchClubs(term)
          .then((lists) => !cancelled && (setData({ q: term, lists }), setError(null)))
          .catch((e) => !cancelled && setError(e instanceof Error ? e.message : "Kulüpler yüklenemedi")),
      term ? 300 : 0,
    );
    return () => {
      cancelled = true;
      window.clearTimeout(handle);
    };
  }, [open, q]);

  const toggle = async (club: Club) => {
    try {
      const r = await setClubMembership(club.key, !club.joined);
      const patch = (list: Club[]) => list.map((c) => (c.key === club.key ? { ...c, joined: r.joined, members: r.members } : c));
      setData((d) =>
        d
          ? {
              ...d,
              lists: {
                joined: r.joined
                  ? [...d.lists.joined.filter((c) => c.key !== club.key), { ...club, joined: true, members: r.members }]
                  : d.lists.joined.filter((c) => c.key !== club.key),
                suggested: patch(d.lists.suggested),
                clubs: patch(d.lists.clubs),
              },
            }
          : d,
      );
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : "İşlem başarısız");
    }
  };

  const lists = data?.lists;
  const searching = q.trim().length > 0;
  const open_ = (c: Club) => {
    onOpenClub(c.key);
    onClose();
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      eyebrow="ST Sosyal"
      title="Araç kulüpleri"
      description="Aynı aracı kullananlarla deneyim, menzil ve şarj ipuçlarını paylaş."
      toolbar={
        <label className="field flex items-center gap-2">
          <Search size={15} className="shrink-0 text-[var(--faint)]" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Marka ya da model ara (ör. Togg T10X)"
            className="min-w-0 flex-1 bg-transparent outline-none"
          />
        </label>
      }
    >
      {error ? <p className="notice notice-error mb-3">{error}</p> : null}
      {!lists ? (
        <div className="space-y-2">
          <div className="skeleton h-14 rounded-[12px]" />
          <div className="skeleton h-14 rounded-[12px]" />
          <div className="skeleton h-14 rounded-[12px]" />
        </div>
      ) : (
        <div className="space-y-5">
          {!searching && lists.joined.length ? (
            <section className="space-y-2">
              <p className="field-label">Kulüplerin</p>
              {lists.joined.map((c) => (
                <ClubRow key={c.key} club={c} onToggle={toggle} onOpen={open_} />
              ))}
            </section>
          ) : null}
          {!searching && lists.suggested.length ? (
            <section className="space-y-2">
              <p className="field-label">Garajına göre önerilen</p>
              {lists.suggested.map((c) => (
                <ClubRow key={c.key} club={c} onToggle={toggle} onOpen={open_} />
              ))}
            </section>
          ) : null}
          <section className="space-y-2">
            <p className="field-label">{searching ? "Sonuçlar" : "Tüm kulüpler"}</p>
            {lists.clubs.length ? null : <p className="text-sm text-[var(--muted)]">Kulüp bulunamadı.</p>}
            {lists.clubs.slice(0, searching ? 60 : 40).map((c) => (
              <ClubRow key={c.key} club={c} onToggle={toggle} onOpen={open_} />
            ))}
          </section>
        </div>
      )}
    </Sheet>
  );
}
