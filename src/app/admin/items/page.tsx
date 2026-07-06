"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Loader2, Plus, ShieldCheck } from "lucide-react";
import RequireSuperAdmin from "@/components/RequireSuperAdmin";
import NavBar from "@/components/NavBar";
import { listItems } from "@/lib/inventory";
import { InventoryItem } from "@/lib/types";

const STATUS_COLOR: Record<InventoryItem["status"], string> = {
  available: "bg-green-100 text-green-700",
  borrowed: "bg-amber-100 text-amber-700",
  maintenance: "bg-blue-100 text-blue-700",
  broken: "bg-red-100 text-red-700",
  inactive: "bg-gray-100 text-gray-600",
};

function AdminItemsContent() {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    listItems().then((res) => {
      setItems(res);
      setLoading(false);
    });
  }, []);

  return (
    <div className="min-h-screen pb-20">
      <NavBar />
      <main className="mx-auto max-w-md px-4 py-6">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2 text-gray-800">
            <ShieldCheck className="h-5 w-5 text-brand-600" />
            <h1 className="text-lg font-semibold">Daftar Barang</h1>
          </div>
          <Link
            href="/admin/items/new"
            className="flex items-center gap-1 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-medium text-white"
          >
            <Plus className="h-4 w-4" />
            Tambah
          </Link>
        </div>

        <Link
          href="/admin/borrowings"
          className="mb-4 inline-block text-xs font-medium text-brand-600 underline underline-offset-2"
        >
          Lihat semua peminjaman
        </Link>

        {loading && (
          <div className="flex justify-center py-16">
            <Loader2 className="h-8 w-8 animate-spin text-brand-600" />
          </div>
        )}

        <ul className="space-y-2">
          {items.map((item) => (
            <li key={item.id}>
              <Link
                href={`/item/${item.id}`}
                className="flex items-center justify-between rounded-xl border border-gray-200 bg-white p-3"
              >
                <div>
                  <p className="text-sm font-semibold text-gray-900">{item.itemName}</p>
                  <p className="text-xs text-gray-500">{item.itemCode}</p>
                </div>
                <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${STATUS_COLOR[item.status]}`}>
                  {item.status}
                </span>
              </Link>
            </li>
          ))}
        </ul>

        {!loading && items.length === 0 && (
          <p className="text-sm text-gray-500">Belum ada barang. Tambahkan barang baru.</p>
        )}
      </main>
    </div>
  );
}

export default function AdminItemsPage() {
  return (
    <RequireSuperAdmin>
      <AdminItemsContent />
    </RequireSuperAdmin>
  );
}
