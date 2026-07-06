"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { QRCodeCanvas } from "qrcode.react";
import { Loader2, ArrowLeft, Printer } from "lucide-react";
import RequireSuperAdmin from "@/components/RequireSuperAdmin";
import NavBar from "@/components/NavBar";
import { useAuth } from "@/lib/auth-context";
import { createItem } from "@/lib/inventory";

function NewItemContent() {
  const router = useRouter();
  const { profile } = useAuth();

  const [form, setForm] = useState({
    itemName: "",
    itemCode: "",
    category: "",
    brand: "",
    serialNumber: "",
    location: "",
    condition: "Baik",
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdItemId, setCreatedItemId] = useState<string | null>(null);

  function update<K extends keyof typeof form>(key: K, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;
    setError(null);
    setSubmitting(true);
    try {
      const id = await createItem({
        ...form,
        createdByUid: profile.uid,
        createdByName: profile.name,
      });
      setCreatedItemId(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menambahkan barang.");
    } finally {
      setSubmitting(false);
    }
  }

  const qrUrl =
    createdItemId && typeof window !== "undefined"
      ? `${window.location.origin}/item/${createdItemId}`
      : "";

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

        <h1 className="mb-4 text-lg font-semibold text-gray-800">Tambah Barang</h1>

        {!createdItemId && (
          <form onSubmit={handleSubmit} className="space-y-3 rounded-xl border border-gray-200 bg-white p-4">
            {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}

            {[
              { key: "itemName", label: "Nama Barang" },
              { key: "itemCode", label: "Kode Barang" },
              { key: "category", label: "Kategori" },
              { key: "brand", label: "Merek" },
              { key: "serialNumber", label: "Nomor Seri" },
              { key: "location", label: "Lokasi" },
              { key: "condition", label: "Kondisi" },
            ].map(({ key, label }) => (
              <div key={key}>
                <label className="mb-1 block text-xs text-gray-500">{label}</label>
                <input
                  required={key === "itemName" || key === "itemCode"}
                  value={form[key as keyof typeof form]}
                  onChange={(e) => update(key as keyof typeof form, e.target.value)}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
                />
              </div>
            ))}

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-brand-600 px-3 py-2.5 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Simpan & Buat QR
            </button>
          </form>
        )}

        {createdItemId && (
          <div className="space-y-4 rounded-xl border border-gray-200 bg-white p-4 text-center">
            <p className="text-sm font-medium text-gray-800">Barang berhasil ditambahkan</p>
            <div className="flex justify-center">
              <QRCodeCanvas id="qr-canvas" value={qrUrl || createdItemId} size={200} />
            </div>
            <p className="break-all text-xs text-gray-400">{qrUrl}</p>
            <div className="flex gap-2">
              <button
                onClick={() => window.print()}
                className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700"
              >
                <Printer className="h-4 w-4" />
                Cetak
              </button>
              <button
                onClick={() => router.push("/admin/items")}
                className="flex-1 rounded-lg bg-brand-600 px-3 py-2 text-sm font-medium text-white"
              >
                Selesai
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default function NewItemPage() {
  return (
    <RequireSuperAdmin>
      <NewItemContent />
    </RequireSuperAdmin>
  );
}
