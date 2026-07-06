"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Loader2, ListChecks } from "lucide-react";
import RequireAuth from "@/components/RequireAuth";
import NavBar from "@/components/NavBar";
import { useAuth } from "@/lib/auth-context";
import { listMyBorrowings } from "@/lib/inventory";
import { InventoryBorrowing } from "@/lib/types";

function formatDate(ts: InventoryBorrowing["borrowedAt"]) {
  if (!ts) return "-";
  return ts.toDate().toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
}

function MyBorrowingsContent() {
  const { profile } = useAuth();
  const [items, setItems] = useState<InventoryBorrowing[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!profile) return;
    listMyBorrowings(profile.uid).then((res) => {
      setItems(res);
      setLoading(false);
    });
  }, [profile]);

  return (
    <div className="min-h-screen pb-20">
      <NavBar />
      <main className="mx-auto max-w-md px-4 py-6">
        <div className="mb-4 flex items-center gap-2 text-gray-800">
          <ListChecks className="h-5 w-5 text-brand-600" />
          <h1 className="text-lg font-semibold">Pinjaman Saya</h1>
        </div>

        {loading && (
          <div className="flex justify-center py-16">
            <Loader2 className="h-8 w-8 animate-spin text-brand-600" />
          </div>
        )}

        {!loading && items.length === 0 && (
          <p className="text-sm text-gray-500">Belum ada riwayat peminjaman.</p>
        )}

        <ul className="space-y-3">
          {items.map((b) => (
            <li key={b.id} className="rounded-xl border border-gray-200 bg-white p-4">
              <div className="mb-1 flex items-start justify-between">
                <div>
                  <p className="text-sm font-semibold text-gray-900">{b.itemName}</p>
                  <p className="text-xs text-gray-500">{b.itemCode}</p>
                </div>
                <span
                  className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                    b.status === "borrowed" ? "bg-amber-100 text-amber-700" : "bg-green-100 text-green-700"
                  }`}
                >
                  {b.status === "borrowed" ? "Dipinjam" : "Dikembalikan"}
                </span>
              </div>
              <p className="text-xs text-gray-500">Dipinjam: {formatDate(b.borrowedAt)}</p>
              <p className="text-xs text-gray-500">
                Estimasi kembali: {formatDate(b.estimatedReturnAt)}
              </p>
              {b.status === "borrowed" && (
                <Link
                  href={`/item/${b.itemId}`}
                  className="mt-2 inline-block text-xs font-medium text-brand-600 underline underline-offset-2"
                >
                  Kembalikan sekarang
                </Link>
              )}
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}

export default function MyBorrowingsPage() {
  return (
    <RequireAuth>
      <MyBorrowingsContent />
    </RequireAuth>
  );
}
