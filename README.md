# Inventory Portal

Aplikasi terpisah dari HRP untuk scan QR, pinjam, dan kembalikan barang inventaris.
Menggunakan **Firebase project yang sama dengan HRP** (Auth + Firestore), tetapi ini
adalah codebase Next.js yang berdiri sendiri — tidak mengubah apa pun di sistem HRP utama.

## Setup

1. `npm install`
2. Copy `.env.local.example` ke `.env.local` dan isi dengan kredensial Firebase project
   HRP (Project Settings → General → Your apps → SDK config), plus nama koleksi akun
   jika berbeda dari `users`.
3. `npm run dev` lalu buka `http://localhost:3002`.

## Asumsi skema akun (`users`)

HRP menyimpan akun (id dokumen = uid) di collection **`users`** — ini yang jadi sumber
kebenaran untuk status aktif dan role, bukan `employee_profiles` (yang cuma berisi data
HR detail dan tidak selalu ada untuk setiap karyawan). Auth-context
(`src/lib/auth-context.tsx`) membaca `users/{uid}` dan menghitung:

- `isEmployee` — dokumen ditemukan, `isActive == true`, dan `role !== "kandidat"`.
  Semua role lain (`karyawan`, `manager`, `hrd`, `super-admin`, dst) dianggap karyawan
  dan boleh masuk `/scan`, `/my-borrowings`, `/item/[itemId]`.
- `isAdmin` — `role` adalah `super-admin`, `hrd`, atau `admin_inventory` (atau field
  `isSuperAdmin` / `isAdmin` bernilai `true`). Hanya ini yang boleh masuk `/admin/*`.

Jika skema HRP berubah, sesuaikan `readActiveFlag` / `readRole` / `readIsEmployee` /
`readIsAdmin` di `src/lib/auth-context.tsx`.

## Struktur data Firestore

Koleksi baru khusus aplikasi ini (tidak menyentuh koleksi HRP lain):

- `inventory_items`
- `inventory_borrowings`
- `inventory_logs`

Lihat `src/lib/types.ts` untuk skema lengkap dan `firestore.rules` untuk contoh security
rules (silakan sesuaikan/gabungkan dengan rules HRP yang sudah ada di project yang sama).

## Alur QR

QR code yang di-generate di `/admin/items/new` berisi URL `\{origin\}/item/\{itemId\}`,
dengan `itemId` = Firestore document id dari `inventory_items`. Halaman scan
(`/scan`) juga bisa membaca QR yang isinya cuma document id polos.

## Halaman

- `/login` — login email/password atau Google, lalu dicek terhadap `users`.
- `/scan` — scan QR via kamera (html5-qrcode), redirect ke `/item/[itemId]`. Boleh semua karyawan aktif.
- `/item/[itemId]` — detail barang, tombol Pinjam/Kembalikan sesuai status. Boleh semua karyawan aktif.
- `/my-borrowings` — riwayat peminjaman user yang sedang login. Boleh semua karyawan aktif.
- `/admin/items`, `/admin/items/new`, `/admin/borrowings` — khusus role admin (`super-admin`/`hrd`/`admin_inventory`).

## Belum termasuk (di luar MVP)

- Notifikasi jatuh tempo pengembalian.
- Riwayat log per-barang di UI (data sudah dicatat di `inventory_logs`, fungsi
  `listLogsForItem` sudah tersedia di `src/lib/inventory.ts`).
- Pengaturan pengguna Super Admin dari dalam aplikasi ini (dikelola lewat data
  `employee_profiles` di HRP).
