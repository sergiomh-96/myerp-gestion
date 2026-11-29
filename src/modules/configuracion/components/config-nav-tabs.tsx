"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { es } from "@/lib/i18n/es";

const LINKS = [
  { href: "/configuracion/organizacion", label: es.configNav.organizacion },
  { href: "/configuracion/emisores", label: es.configNav.emisores },
  { href: "/configuracion/series", label: es.configNav.series },
  { href: "/configuracion/impuestos", label: es.configNav.impuestos },
  { href: "/configuracion/formas-pago", label: es.configNav.formasPago },
  { href: "/configuracion/usuarios", label: es.configNav.usuarios },
  { href: "/configuracion/roles", label: es.configNav.roles },
  { href: "/configuracion/integraciones", label: "Integraciones" },
];

export function ConfigNavTabs() {
  const pathname = usePathname();
  return (
    <div className="mb-6 flex gap-1 overflow-x-auto border-b pb-px">
      {LINKS.map((item) => {
        const active = pathname === item.href;
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium transition-colors",
              active
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </div>
  );
}
