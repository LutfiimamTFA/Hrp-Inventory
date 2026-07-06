"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { QrCode, ListChecks, ShieldCheck, LogOut } from "lucide-react";
import { useAuth } from "@/lib/auth-context";

export default function NavBar() {
  const pathname = usePathname();
  const { profile, isSuperAdmin, logout } = useAuth();

  const tabs = [
    { href: "/scan", label: "Scan", icon: QrCode },
    { href: "/my-borrowings", label: "Pinjaman Saya", icon: ListChecks },
    ...(isSuperAdmin ? [{ href: "/admin/items", label: "Admin", icon: ShieldCheck }] : []),
  ];

  return (
    <>
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-gray-200 bg-white px-4 py-3">
        <div>
          <p className="text-sm font-semibold text-gray-900">Inventory Portal</p>
          {profile?.name && <p className="text-xs text-gray-500">{profile.name}</p>}
        </div>
        <button
          onClick={() => logout()}
          className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs text-gray-500 hover:bg-gray-100"
        >
          <LogOut className="h-4 w-4" />
          Keluar
        </button>
      </header>

      <nav className="fixed inset-x-0 bottom-0 z-10 flex border-t border-gray-200 bg-white">
        {tabs.map(({ href, label, icon: Icon }) => {
          const active = pathname?.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className={`flex flex-1 flex-col items-center gap-0.5 py-2.5 text-xs ${
                active ? "text-brand-600" : "text-gray-400"
              }`}
            >
              <Icon className="h-5 w-5" />
              {label}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
