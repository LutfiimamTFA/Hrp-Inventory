"use client";

import { useEffect, useState } from "react";
import { Loader2, ArrowLeft, ListChecks } from "lucide-react";
import { useRouter } from "next/navigation";
import RequireSuperAdmin from "@/components/RequireSuperAdmin";
import NavBar from "@/components/NavBar";
import { listAllBorrowings } from "@/lib/inventory";
import { InventoryBorrowing } from "@/lib/types";

function formatDate(ts: InventoryBorrowing["borrowedAt"]) {
  if (!ts) return "-";
  return ts.toDate().toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
}

function AdminBorrowingsContent() {
  const router = useRouter();
  const [items, setItems] = useState<InventoryBorrowing[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    listAllBorrowings().then((res) => {
      setItems(res);
      setLoading(false);
    });
  }, []);

  return (
    <div className="min-h-screen pb-20">
      <NavBar />
      <main className="mx-auto max-w-md px-4 py-6">
        <button
          onClick={() => router.push("/admin/items")}
          className="mb-4 flex items-center gap-1 text-sm text-gray-500"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali
        </button>

        <div className="mb-4 flex items-center gap-2 text-gray-800">
          <ListChecks className="h-5 w-5 text-brand-600" />
          <h1 className="text-lg font-semibold">Semua Peminjaman</h1>
        </div>

        {loading && (
          <div className="flex justify-center py-16">
            <Loader2 className="h-8 w-8 animate-spin text-brand-600" />
          </div>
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
              <p className="text-xs text-gray-500">Peminjam: {b.borrowedByName} ({b.borrowedByEmail})</p>
              <p className="text-xs text-gray-500">Dipinjam: {formatDate(b.borrowedAt)}</p>
              <p className="text-xs text-gray-500">Estimasi kembali: {formatDate(b.estimatedReturnAt)}</p>
              {b.status === "returned" && (
                <p className="text-xs text-gray-500">Dikembalikan: {formatDate(b.returnedAt)}</p>
              )}
            </li>
          ))}
        </ul>

        {!loading && items.length === 0 && (
          <p className="text-sm text-gray-500">Belum ada data peminjaman.</p>
        )}
      </main>
    </div>
  );
}

export default function AdminBorrowingsPage() {
  return (
    <RequireSuperAdmin>
      <AdminBorrowingsContent />
    </RequireSuperAdmin>
  );
}






