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
      <h2 className="text-xl font-bold">Kullanıcılar</h2>
      {message ? (
        <p className="mt-2 text-sm text-[#0654C7]">{message}</p>
      ) : null}
      <div className="mt-4 overflow-x-auto rounded-2xl border border-[#D5DEE8] bg-white">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-[#D5DEE8] bg-[#F3F6FB] text-xs uppercase text-[#5B6B7C]">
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
              <tr key={u.id} className="border-b border-[#D5DEE8]">
                <td className="px-3 py-2 font-semibold">{u.name}</td>
                <td className="px-3 py-2">{u.email}</td>
                <td className="px-3 py-2">{u.role}</td>
                <td className="px-3 py-2 text-[#5B6B7C]">
                  {u._count.savedRoutes} rota · {u._count.favoriteBrands} firma ·{" "}
                  {u._count.vehicles} araç
                </td>
                <td className="px-3 py-2">
                  <button
                    type="button"
                    className="rounded-lg border border-[#D5DEE8] px-2 py-1 text-xs font-semibold"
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
