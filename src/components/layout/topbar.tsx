"use client";

import Link from "next/link";
import { LogOut, Plus, Search, Settings, User } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cerrarSesion } from "@/modules/core/actions/context";
import { EmisorSwitcher, type EmisorOption } from "@/components/layout/emisor-switcher";

interface TopbarProps {
  nombreCompleto: string;
  email: string;
  rolNombre: string;
  puedeConfiguracion: boolean;
  organizacionNombre: string;
  emisores: EmisorOption[];
  emisorActivoId: string | null;
}

export function Topbar({
  nombreCompleto,
  email,
  rolNombre,
  puedeConfiguracion,
  organizacionNombre,
  emisores,
  emisorActivoId,
}: TopbarProps) {
  const initials = nombreCompleto
    .split(" ")
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b bg-background/95 px-4 backdrop-blur">
      {/* En móvil mostramos el selector de emisor en la barra superior */}
      <div className="w-48 md:hidden">
        <EmisorSwitcher
          emisores={emisores}
          emisorActivoId={emisorActivoId}
          organizacionNombre={organizacionNombre}
        />
      </div>

      {/* Búsqueda global (esqueleto F0, activa desde F1) */}
      <div className="relative hidden w-full max-w-md md:block">
        <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input
          disabled
          placeholder="Búsqueda global (disponible en Fase 1)..."
          className="h-9 bg-muted/40 pl-8 text-sm"
        />
      </div>

      <div className="flex items-center gap-2">
        {puedeConfiguracion ? (
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button size="sm" className="gap-1.5">
                  <Plus className="h-4 w-4" />
                  <span className="hidden sm:inline">Nuevo</span>
                </Button>
              }
            />
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>Accesos rápidos</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem render={<Link href="/ventas" />}>
                Nuevo presupuesto / factura
              </DropdownMenuItem>
              <DropdownMenuItem render={<Link href="/clientes" />}>
                Nuevo cliente
              </DropdownMenuItem>
              <DropdownMenuItem render={<Link href="/catalogo" />}>
                Nuevo artículo
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem render={<Link href="/configuracion/emisores" />}>
                Nuevo emisor
              </DropdownMenuItem>
              <DropdownMenuItem render={<Link href="/configuracion/series" />}>
                Nueva serie
              </DropdownMenuItem>
              <DropdownMenuItem render={<Link href="/configuracion/usuarios" />}>
                Invitar usuario
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}

        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="ghost"
                size="icon"
                className="rounded-full"
                data-testid="user-menu-trigger"
              >
                <Avatar className="h-8 w-8">
                  <AvatarFallback className="text-xs font-semibold">
                    {initials || "U"}
                  </AvatarFallback>
                </Avatar>
              </Button>
            }
          />
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel>
              <p className="truncate text-sm font-medium">{nombreCompleto}</p>
              <p className="truncate text-xs font-normal text-muted-foreground">
                {email} · {rolNombre}
              </p>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              render={<Link href="/panel" className="flex items-center gap-2" />}
            >
              <User className="h-4 w-4" />
              Mi perfil
            </DropdownMenuItem>
            {puedeConfiguracion ? (
              <DropdownMenuItem
                render={
                  <Link
                    href="/configuracion/organizacion"
                    className="flex items-center gap-2"
                  />
                }
              >
                <Settings className="h-4 w-4" />
                Configuración
              </DropdownMenuItem>
            ) : null}
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => cerrarSesion()}
              className="text-rose-600 focus:text-rose-600"
              data-testid="logout-button"
            >
              <LogOut className="mr-2 h-4 w-4" />
              Cerrar sesión
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
