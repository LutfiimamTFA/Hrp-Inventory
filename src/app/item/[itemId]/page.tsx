"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import { Loader2, PackageCheck, PackageX, ArrowLeft } from "lucide-react";
import RequireAuth from "@/components/RequireAuth";
import NavBar from "@/components/NavBar";
import { useAuth } from "@/lib/auth-context";
import { getItemByQrValue, borrowItem, returnItem } from "@/lib/inventory";
import { InventoryItem } from "@/lib/types";

const STATUS_LABEL: Record<InventoryItem["status"], string> = {
  available: "Tersedia",
  borrowed: "Dipinjam",
  maintenance: "Perawatan",
  broken: "Rusak",
  inactive: "Nonaktif",
};

const STATUS_COLOR: Record<InventoryItem["status"], string> = {
  available: "bg-green-100 text-green-700",
  borrowed: "bg-amber-100 text-amber-700",
  maintenance: "bg-blue-100 text-blue-700",
  broken: "bg-red-100 text-red-700",
  inactive: "bg-gray-100 text-gray-600",
};

function ItemDetailContent() {
  const { itemId } = useParams<{ itemId: string }>();
  const router = useRouter();
  const { profile } = useAuth();

  const [item, setItem] = useState<InventoryItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [estimatedReturn, setEstimatedReturn] = useState("");
  const [borrowNotes, setBorrowNotes] = useState("");

  const [returnCondition, setReturnCondition] = useState("Baik");
  const [returnNotes, setReturnNotes] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setNotFound(false);
    const found = await getItemByQrValue(itemId);
    if (!found) {
      setNotFound(true);
    } else {
      setItem(found);
    }
    setLoading(false);
  }, [itemId]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleBorrow(e: React.FormEvent) {
    e.preventDefault();
    if (!item || !profile) return;
    setError(null);
    setSubmitting(true);
    try {
      await borrowItem({
        itemId: item.id,
        estimatedReturnAt: new Date(estimatedReturn),
        borrowNotes,
        borrowedByUid: profile.uid,
        borrowedByName: profile.name,
        borrowedByEmail: profile.email,
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal meminjam barang.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleReturn(e: React.FormEvent) {
    e.preventDefault();
    if (!item || !profile) return;
    setError(null);
    setSubmitting(true);
    try {
      await returnItem({
        itemId: item.id,
        returnCondition,
        returnNotes,
        returnedByUid: profile.uid,
        returnedByName: profile.name,
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengembalikan barang.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen pb-20">
      <NavBar />
      <main className="mx-auto max-w-md px-4 py-6">
        <button
          onClick={() => router.push("/scan")}
          className="mb-4 flex items-center gap-1 text-sm text-gray-500"
        >
          <ArrowLeft className="h-4 w-4" />
          Scan lagi
        </button>

        {loading && (
          <div className="flex justify-center py-16">
            <Loader2 className="h-8 w-8 animate-spin text-brand-600" />
          </div>
        )}

        {!loading && notFound && (
          <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
            Barang tidak ditemukan untuk QR ini.
          </div>
        )}

        {!loading && item && (
          <div className="space-y-5">
            <div className="rounded-xl border border-gray-200 bg-white p-4">
              <div className="mb-2 flex items-start justify-between">
                <div>
                  <h1 className="text-lg font-semibold text-gray-900">{item.itemName}</h1>
                  <p className="text-sm text-gray-500">{item.itemCode}</p>
                </div>
                <span
                  className={`rounded-full px-2.5 py-1 text-xs font-medium ${STATUS_COLOR[item.status]}`}
                >
                  {STATUS_LABEL[item.status]}
                </span>
              </div>

              <dl className="mt-3 grid grid-cols-2 gap-y-2 text-sm">
                <dt className="text-gray-400">Kategori</dt>
                <dd className="text-gray-800">{item.category || "-"}</dd>
                <dt className="text-gray-400">Merek</dt>
                <dd className="text-gray-800">{item.brand || "-"}</dd>
                <dt className="text-gray-400">No. Seri</dt>
                <dd className="text-gray-800">{item.serialNumber || "-"}</dd>
                <dt className="text-gray-400">Lokasi</dt>
                <dd className="text-gray-800">{item.location || "-"}</dd>
                <dt className="text-gray-400">Kondisi</dt>
                <dd className="text-gray-800">{item.condition || "-"}</dd>
                {item.status === "borrowed" && (
                  <>
                    <dt className="text-gray-400">Dipinjam oleh</dt>
                    <dd className="text-gray-800">{item.currentBorrowerName || "-"}</dd>
                  </>
                )}
              </dl>
            </div>

            {error && (
              <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>
            )}

            {item.status === "available" && (
              <form onSubmit={handleBorrow} className="space-y-3 rounded-xl border border-gray-200 bg-white p-4">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-gray-800">
                  <PackageCheck className="h-4 w-4 text-brand-600" />
                  Pinjam Barang
                </h2>
                <div>
                  <label className="mb-1 block text-xs text-gray-500">Estimasi tanggal kembali</label>
                  <input
                    type="date"
                    required
                    min={new Date().toISOString().slice(0, 10)}
                    value={estimatedReturn}
                    onChange={(e) => setEstimatedReturn(e.target.value)}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-gray-500">Catatan (opsional)</label>
                  <textarea
                    value={borrowNotes}
                    onChange={(e) => setBorrowNotes(e.target.value)}
                    rows={2}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-brand-600 px-3 py-2.5 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  Pinjam Barang
                </button>
              </form>
            )}

            {item.status === "borrowed" && item.currentBorrowerUid === profile?.uid && (
              <form onSubmit={handleReturn} className="space-y-3 rounded-xl border border-gray-200 bg-white p-4">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-gray-800">
                  <PackageX className="h-4 w-4 text-brand-600" />
                  Kembalikan Barang
                </h2>
                <div>
                  <label className="mb-1 block text-xs text-gray-500">Kondisi barang</label>
                  <select
                    value={returnCondition}
                    onChange={(e) => setReturnCondition(e.target.value)}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
                  >
                    <option>Baik</option>
                    <option>Rusak Ringan</option>
                    <option>Rusak Berat</option>
                    <option>Hilang</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs text-gray-500">Catatan (opsional)</label>
                  <textarea
                    value={returnNotes}
                    onChange={(e) => setReturnNotes(e.target.value)}
                    rows={2}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-brand-600 px-3 py-2.5 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  Kembalikan Barang
                </button>
              </form>
            )}

            {item.status === "borrowed" && item.currentBorrowerUid !== profile?.uid && (
              <div className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
                Barang ini sedang dipinjam oleh orang lain.
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

export default function ItemDetailPage() {
  return (
    <RequireAuth>
      <ItemDetailContent />
    </RequireAuth>
  );
}
