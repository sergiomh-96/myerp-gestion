"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, FileText, Warehouse, Settings, Menu } from "lucide-react";
import { cn } from "@/lib/utils";

interface MobileBottomNavProps {
  puedeConfiguracion: boolean;
}

export function MobileBottomNav({ puedeConfiguracion }: MobileBottomNavProps) {
  const pathname = usePathname();

  const items = [
    { label: "Inicio", href: "/panel", icon: LayoutDashboard, enabled: true },
    { label: "Ventas", href: "/panel", icon: FileText, enabled: false },
    { label: "Stock", href: "/panel", icon: Warehouse, enabled: false },
    {
      label: puedeConfiguracion ? "Ajustes" : "Más",
      href: puedeConfiguracion ? "/configuracion/organizacion" : "/panel",
      icon: puedeConfiguracion ? Settings : Menu,
      enabled: true,
    },
  ];

  return (
    <nav
      aria-label="Navegación móvil"
      className="fixed inset-x-0 bottom-0 z-30 flex h-16 items-center justify-around border-t bg-background md:hidden"
    >
      {items.map((item) => {
        const Icon = item.icon;
        const active =
          item.enabled &&
          (pathname === item.href ||
            (item.href.startsWith("/configuracion") &&
              pathname.startsWith("/configuracion")));
        if (!item.enabled) {
          return (
            <span
              key={item.label}
              className="flex flex-col items-center gap-0.5 text-[11px] text-muted-foreground/40"
            >
              <Icon className="h-5 w-5" />
              {item.label}
            </span>
          );
        }
        return (
          <Link
            key={item.label}
            href={item.href}
            className={cn(
              "flex flex-col items-center gap-0.5 text-[11px] font-medium",
              active ? "text-primary" : "text-muted-foreground",
            )}
          >
            <Icon className="h-5 w-5" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
