"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { Loader2 } from "lucide-react";
import RequireAuth from "./RequireAuth";

function Guard({ children }: { children: React.ReactNode }) {
  const { loading, isSuperAdmin } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !isSuperAdmin) {
      router.replace("/scan");
    }
  }, [loading, isSuperAdmin, router]);

  if (loading || !isSuperAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50">
        <Loader2 className="h-8 w-8 animate-spin text-brand-600" />
      </div>
    );
  }

  return <>{children}</>;
}

export default function RequireSuperAdmin({ children }: { children: React.ReactNode }) {
  return (
    <RequireAuth>
      <Guard>{children}</Guard>
    </RequireAuth>
  );
}
