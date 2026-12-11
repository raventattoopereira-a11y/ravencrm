"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import type { Profile } from "@/lib/types/database";
import {
  LayoutDashboard,
  Wallet,
  Boxes,
  Package,
  ClipboardList,
  Sparkles,
  CalendarDays,
  Users,
  Contact,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import { useState } from "react";

const NAV = [
  { href: "/dashboard", label: "Resumen", icon: LayoutDashboard, adminOnly: false },
  { href: "/cuadre", label: "Cuadre diario", icon: Wallet, adminOnly: false },
  { href: "/productos", label: "Productos", icon: Package, adminOnly: false },
  { href: "/inventario", label: "Inventario", icon: Boxes, adminOnly: false },
  { href: "/kardex", label: "Kardex", icon: ClipboardList, adminOnly: false },
  { href: "/servicios", label: "Servicios", icon: Sparkles, adminOnly: false },
  { href: "/clientes", label: "Clientes", icon: Contact, adminOnly: false },
  { href: "/calendario", label: "Calendario", icon: CalendarDays, adminOnly: false },
  { href: "/usuarios", label: "Usuarios", icon: Users, adminOnly: true },
];

export function Sidebar({ profile }: { profile: Profile }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  const items = NAV.filter((item) => !item.adminOnly || profile.role === "admin");

  const content = (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 px-5 py-5">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-sm font-bold text-accent-foreground">
          M
        </div>
        <div>
          <p className="text-sm font-semibold leading-none">Estudio CRM</p>
          <p className="mt-1 text-[11px] text-muted">Panel interno</p>
        </div>
      </div>

      <nav className="flex-1 space-y-1 px-3">
        {items.map((item) => {
          const active = pathname === item.href || pathname?.startsWith(item.href + "/");
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setOpen(false)}
              data-press
              className={cn(
                "relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium",
                active
                  ? "bg-accent/15 text-foreground"
                  : "text-muted hover:bg-surface-2 hover:text-foreground"
              )}
            >
              {active && (
                <span className="absolute left-0 top-1/2 h-4 w-[3px] -translate-y-1/2 rounded-r-full bg-accent" />
              )}
              <Icon size={17} className={active ? "text-accent" : undefined} />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-border px-3 py-4">
        <div className="mb-3 px-2">
          <p className="truncate text-sm font-medium">{profile.full_name || "Usuario"}</p>
          <p className="text-xs capitalize text-muted">{profile.role}</p>
        </div>
        <button
          onClick={handleSignOut}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-muted hover:bg-surface-2 hover:text-foreground"
        >
          <LogOut size={17} />
          Cerrar sesión
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile top bar */}
      <div className="glass sticky top-0 z-40 flex items-center justify-between border-b border-border bg-surface/80 px-4 py-3 backdrop-blur-xl backdrop-saturate-150 md:hidden">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-accent text-xs font-bold text-accent-foreground">
            M
          </div>
          <span className="text-sm font-semibold">Estudio CRM</span>
        </div>
        <button onClick={() => setOpen(true)} className="p-1 text-foreground">
          <Menu size={22} />
        </button>
      </div>

      {/* Desktop sidebar */}
      <aside className="glass sticky top-0 hidden h-screen w-64 shrink-0 self-start border-r border-border bg-surface/80 backdrop-blur-xl md:block">
        {content}
      </aside>

      {/* Mobile drawer: siempre montado para poder animar entrada y salida */}
      <div
        className={cn("fixed inset-0 z-50 md:hidden", open ? "pointer-events-auto" : "pointer-events-none")}
        aria-hidden={!open}
      >
        <div
          className={cn(
            "absolute inset-0 bg-black/60 backdrop-blur-[2px] transition-opacity duration-200 ease-out",
            open ? "opacity-100" : "opacity-0"
          )}
          onClick={() => setOpen(false)}
        />
        <div
          className={cn(
            "drawer-panel glass absolute inset-y-0 left-0 w-64 bg-surface/95 shadow-2xl backdrop-blur-xl",
            "transition-[transform,opacity] duration-300 [transition-timing-function:var(--ease-drawer)]",
            open ? "translate-x-0 opacity-100" : "-translate-x-full opacity-0"
          )}
        >
          <button onClick={() => setOpen(false)} className="absolute right-3 top-3 p-1 text-muted">
            <X size={20} />
          </button>
          {content}
        </div>
      </div>
    </>
  );
}
