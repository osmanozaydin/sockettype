"use client";

import { useEffect, useState } from "react";
import { AdminGate } from "@/components/admin/AdminGate";

type UserRow = {
  id: string;
  email: string;
  name: string;
  role: string;
  createdAt: string;
  _count: {
    vehicles: number;
    favorites: number;
    favoriteBrands: number;
    savedRoutes: number;
  };
};

export default function AdminUsersPage() {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [message, setMessage] = useState<string | null>(null);

  async function load() {
    const data = await fetch("/api/admin/users").then((r) => r.json());
    setUsers(data.users ?? []);
  }

  useEffect(() => {
    void load();
  }, []);

  async function setRole(userId: string, role: "USER" | "ADMIN") {
    setMessage(null);
    const res = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, role }),
    });
    if (!res.ok) {
      setMessage("Rol güncellenemedi");
      return;
    }
    setMessage("Rol güncellendi");
    await load();
  }

  return (
    <AdminGate>
      <h2 className="font-display text-[22px] font-semibold tracking-tight">Kullanıcılar</h2>
      {message ? (
        <p className="mt-2 text-sm text-[var(--accent)]">{message}</p>
      ) : null}
      <div className="mt-4 overflow-x-auto panel">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-[var(--line)] bg-[var(--surface-2)] text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--faint)]">
            <tr>
              <th className="px-3 py-2">Ad</th>
              <th className="px-3 py-2">E-posta</th>
              <th className="px-3 py-2">Rol</th>
              <th className="px-3 py-2">Özet</th>
              <th className="px-3 py-2">İşlem</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className="border-b border-[var(--line)]">
                <td className="whitespace-nowrap px-3 py-2 font-semibold">{u.name}</td>
                <td className="whitespace-nowrap px-3 py-2">{u.email}</td>
                <td className="whitespace-nowrap px-3 py-2">{u.role}</td>
                <td className="whitespace-nowrap px-3 py-2 text-[var(--muted)]">
                  {u._count.savedRoutes} rota · {u._count.favoriteBrands} firma ·{" "}
                  {u._count.vehicles} araç
                </td>
                <td className="whitespace-nowrap px-3 py-2">
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() =>
                      void setRole(u.id, u.role === "ADMIN" ? "USER" : "ADMIN")
                    }
                  >
                    {u.role === "ADMIN" ? "USER yap" : "ADMIN yap"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminGate>
  );
}
