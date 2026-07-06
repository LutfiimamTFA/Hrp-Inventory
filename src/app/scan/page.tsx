"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Html5Qrcode } from "html5-qrcode";
import { ScanLine } from "lucide-react";
import RequireAuth from "@/components/RequireAuth";
import NavBar from "@/components/NavBar";

const CAMERA_ERROR_MESSAGE =
  "Kamera tidak bisa diakses. Silakan izinkan akses kamera atau masukkan kode barang manual.";

function ScanPageContent() {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const isScannerRunningRef = useRef(false);
  const hasNavigatedRef = useRef(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [manualError, setManualError] = useState<string | null>(null);
  const [manualCode, setManualCode] = useState("");
  const [starting, setStarting] = useState(true);

  useEffect(() => {
    let isMounted = true;
    let scannerStarted = false;

    setStarting(true);
    setCameraError(null);
    hasNavigatedRef.current = false;

    const stopAndClearScanner = async (
      scanner: Html5Qrcode,
      stopWarning: string
    ) => {
      try {
        await scanner.stop();
      } catch (err) {
        console.warn(stopWarning, err);
      } finally {
        if (scannerRef.current === scanner) {
          isScannerRunningRef.current = false;
          scannerRef.current = null;
        }
        clearScannerSafely(scanner);
      }
    };

    const startScanner = async () => {
      if (!isMounted || !containerRef.current) return;

      const scanner = new Html5Qrcode("qr-reader");
      scannerRef.current = scanner;

      try {
        await scanner.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 250, height: 250 } },
          async (decodedText) => {
            if (!isMounted || hasNavigatedRef.current) return;

            hasNavigatedRef.current = true;
            const value = decodedText.trim();
            const itemId = extractItemId(value);

            if (scannerRef.current === scanner && isScannerRunningRef.current) {
              await stopAndClearScanner(scanner, "Scanner stop ignored:");
            }

            router.push(`/item/${encodeURIComponent(itemId)}`);
          },
          () => {
            // ignore per-frame decode errors
          }
        );

        scannerStarted = true;

        if (!isMounted) {
          await stopAndClearScanner(scanner, "Scanner stop cleanup ignored:");
          return;
        }

        if (scannerRef.current === scanner) {
          isScannerRunningRef.current = true;
        }

        setStarting(false);
      } catch (err) {
        console.error("Gagal membuka kamera:", err);
        if (scannerRef.current === scanner) {
          isScannerRunningRef.current = false;
          scannerRef.current = null;
        }
        clearScannerSafely(scanner);

        if (isMounted) {
          setCameraError(CAMERA_ERROR_MESSAGE);
          setStarting(false);
        }
      }
    };

    const startTimer = window.setTimeout(startScanner, 0);

    return () => {
      isMounted = false;
      window.clearTimeout(startTimer);

      const scanner = scannerRef.current;
      if (!scanner) return;

      if (isScannerRunningRef.current) {
        void stopAndClearScanner(scanner, "Scanner stop cleanup ignored:");
        return;
      }

      if (scannerStarted) {
        clearScannerSafely(scanner);
      }

      if (scannerRef.current === scanner) {
        scannerRef.current = null;
      }
    };
  }, [router]);

  function handleManualSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const value = manualCode.trim();

    if (!value) {
      setManualError("Masukkan kode barang terlebih dahulu.");
      return;
    }

    setManualError(null);
    const itemId = extractItemId(value);
    router.push(`/item/${encodeURIComponent(itemId)}`);
  }

  return (
    <div className="min-h-screen pb-20">
      <NavBar />
      <main className="mx-auto max-w-md px-4 py-6">
        <div className="mb-4 flex items-center gap-2 text-gray-800">
          <ScanLine className="h-5 w-5 text-brand-600" />
          <h1 className="text-lg font-semibold">Scan QR Barang</h1>
        </div>

        {cameraError && (
          <div className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {cameraError}
          </div>
        )}

        <div
          id="qr-reader"
          ref={containerRef}
          className="overflow-hidden rounded-xl border border-gray-200 bg-black"
        />

        {starting && !cameraError && (
          <p className="mt-3 text-center text-sm text-gray-400">Membuka kamera...</p>
        )}
        {!starting && !cameraError && (
          <p className="mt-3 text-center text-sm text-gray-500">
            Arahkan kamera ke QR code pada barang.
          </p>
        )}

        <form onSubmit={handleManualSubmit} className="mt-5 space-y-3">
          <label htmlFor="manual-item-code" className="block text-sm font-medium text-gray-700">
            Kode barang manual
          </label>
          <div className="flex gap-2">
            <input
              id="manual-item-code"
              type="text"
              value={manualCode}
              onChange={(e) => {
                setManualCode(e.target.value);
                if (manualError) setManualError(null);
              }}
              placeholder="Masukkan kode barang"
              className="min-w-0 flex-1 rounded-lg border border-gray-300 px-3 py-2.5 text-sm focus:border-brand-500 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-700"
            >
              Buka
            </button>
          </div>
          {manualError && <p className="text-sm text-red-600">{manualError}</p>}
        </form>
      </main>
    </div>
  );
}

function clearScannerSafely(scanner: Html5Qrcode) {
  try {
    scanner.clear();
  } catch (err) {
    console.warn("Scanner clear ignored:", err);
  }
}

function extractItemId(scanned: string): string {
  try {
    const url = new URL(scanned);
    const parts = url.pathname.split("/").filter(Boolean);
    const idx = parts.indexOf("item");
    if (idx >= 0 && parts[idx + 1]) return parts[idx + 1];
  } catch {
    // not a URL, fall through and use the raw value
  }
  return scanned;
}

export default function ScanPage() {
  return (
    <RequireAuth>
      <ScanPageContent />
    </RequireAuth>
  );
}
