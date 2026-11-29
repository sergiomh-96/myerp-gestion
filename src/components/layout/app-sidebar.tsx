"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  Package,
  FileText,
  ShoppingCart,
  Warehouse,
  Factory,
  Landmark,
  BarChart3,
  Settings,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { es } from "@/lib/i18n/es";
import { EmisorSwitcher, type EmisorOption } from "@/components/layout/emisor-switcher";

export interface NavItemConfig {
  key: string;
  label: string;
  href: string;
  modulo?: string;
  implementado: boolean;
}

const NAV_ITEMS: NavItemConfig[] = [
  { key: "panel", label: es.nav.panel, href: "/panel", implementado: true },
  { key: "clientes", label: es.nav.clientes, href: "/clientes", modulo: "clientes", implementado: true },
  { key: "catalogo", label: es.nav.catalogo, href: "/catalogo", modulo: "catalogo", implementado: true },
  { key: "ventas", label: es.nav.ventas, href: "/ventas", modulo: "ventas", implementado: false },
  { key: "compras", label: es.nav.compras, href: "/compras", modulo: "compras", implementado: false },
  { key: "stock", label: es.nav.stock, href: "/stock", modulo: "stock", implementado: false },
  { key: "produccion", label: es.nav.produccion, href: "/produccion", modulo: "produccion", implementado: false },
  { key: "finanzas", label: es.nav.finanzas, href: "/finanzas", modulo: "finanzas", implementado: false },
  { key: "informes", label: es.nav.informes, href: "/informes", modulo: "informes", implementado: false },
  { key: "configuracion", label: es.nav.configuracion, href: "/configuracion/organizacion", modulo: "configuracion", implementado: true },
];

const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  panel: LayoutDashboard,
  clientes: Users,
  catalogo: Package,
  ventas: FileText,
  compras: ShoppingCart,
  stock: Warehouse,
  produccion: Factory,
  finanzas: Landmark,
  informes: BarChart3,
  configuracion: Settings,
};

interface AppSidebarProps {
  organizacionNombre: string;
  emisores: EmisorOption[];
  emisorActivoId: string | null;
  permisos: string[];
  modulosActivos: Record<string, boolean>;
}

export function AppSidebar({
  organizacionNombre,
  emisores,
  emisorActivoId,
  permisos,
  modulosActivos,
}: AppSidebarProps) {
  const pathname = usePathname();
  const permSet = new Set(permisos);

  const visibleItems = NAV_ITEMS.filter((item) => {
    if (!item.modulo) return true;
    if (item.modulo !== "configuracion" && modulosActivos[item.modulo] === false) {
      return false;
    }
    return permSet.has(`${item.modulo}.ver`);
  });

  return (
    <aside className="hidden w-60 shrink-0 flex-col border-r bg-card md:flex">
      <div className="border-b p-3">
        <EmisorSwitcher
          emisores={emisores}
          emisorActivoId={emisorActivoId}
          organizacionNombre={organizacionNombre}
        />
      </div>

      <nav className="flex-1 space-y-1 p-3" aria-label="Navegación principal">
        {visibleItems.map((item) => {
          const Icon = ICONS[item.key] ?? LayoutDashboard;
          const isActive =
            pathname === item.href ||
            (item.href !== "/panel" &&
              pathname.startsWith(
                item.key === "configuracion" ? "/configuracion" : item.href,
              ));

          if (!item.implementado) {
            return (
              <div
                key={item.key}
                className="flex cursor-not-allowed items-center justify-between rounded-md px-2.5 py-2 text-sm text-muted-foreground/60"
                title="Disponible en próximas fases"
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4" />
                  {item.label}
                </span>
                <span className="rounded bg-muted px-1.5 py-0.5 text-[10px]">
                  Pronto
                </span>
              </div>
            );
          }

          return (
            <Link
              key={item.key}
              href={item.href}
              data-testid={`nav-${item.key}`}
              className={cn(
                "flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium transition-colors",
                isActive
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
