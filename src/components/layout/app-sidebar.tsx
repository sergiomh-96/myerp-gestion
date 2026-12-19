"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChevronDown,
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
  children?: { key: string; label: string; href: string }[];
}

const NAV_ITEMS: NavItemConfig[] = [
  { key: "panel", label: es.nav.panel, href: "/panel", implementado: true },
  {
    key: "clientes",
    label: es.nav.clientes,
    href: "/clientes",
    modulo: "clientes",
    implementado: true,
    children: [
      { key: "clientes-listado", label: "Clientes", href: "/clientes" },
      { key: "clientes-leads", label: "Leads", href: "/clientes/leads" },
    ],
  },
  { key: "catalogo", label: es.nav.catalogo, href: "/catalogo", modulo: "catalogo", implementado: true },
  { key: "ventas", label: es.nav.ventas, href: "/ventas", modulo: "ventas", implementado: true },
  {
    key: "compras",
    label: es.nav.compras,
    href: "/compras",
    modulo: "compras",
    implementado: true,
    children: [
      { key: "compras-pedidos", label: "Pedidos", href: "/compras" },
      { key: "compras-proveedores", label: "Proveedores", href: "/compras/proveedores" },
    ],
  },
  { key: "stock", label: es.nav.stock, href: "/stock", modulo: "stock", implementado: true },
  { key: "produccion", label: es.nav.produccion, href: "/produccion", modulo: "produccion", implementado: true },
  { key: "finanzas", label: es.nav.finanzas, href: "/finanzas", modulo: "finanzas", implementado: true },
  { key: "informes", label: es.nav.informes, href: "/informes", modulo: "informes", implementado: true },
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
  const [openGroups, setOpenGroups] = React.useState<Record<string, boolean>>(() => ({
    clientes: pathname.startsWith("/clientes"),
    compras: pathname.startsWith("/compras"),
  }));

  function toggleGroup(key: string) {
    setOpenGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  }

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

          if (item.children && item.children.length > 0) {
            const isOpen = openGroups[item.key] ?? isActive;
            return (
              <div key={item.key} className="space-y-0.5">
                <button
                  type="button"
                  data-testid={`nav-${item.key}`}
                  onClick={() => toggleGroup(item.key)}
                  className={cn(
                    "flex w-full items-center justify-between rounded-md px-2.5 py-2 text-sm font-medium transition-colors",
                    isActive
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </span>
                  <ChevronDown
                    className={cn(
                      "h-3.5 w-3.5 transition-transform",
                      isOpen ? "rotate-180" : "",
                    )}
                  />
                </button>
                {isOpen ? (
                  <div className="ml-4 space-y-0.5 border-l pl-2.5">
                    {item.children.map((sub) => {
                      const subActive = pathname === sub.href;
                      return (
                        <Link
                          key={sub.key}
                          href={sub.href}
                          data-testid={`nav-${sub.key}`}
                          className={cn(
                            "block rounded-md px-2.5 py-1.5 text-sm transition-colors",
                            subActive
                              ? "bg-primary/10 font-medium text-primary"
                              : "text-muted-foreground hover:bg-muted hover:text-foreground",
                          )}
                        >
                          {sub.label}
                        </Link>
                      );
                    })}
                  </div>
                ) : null}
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
