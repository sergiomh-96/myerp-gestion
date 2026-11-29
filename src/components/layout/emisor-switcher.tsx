"use client";

import * as React from "react";
import { Building2, Check, ChevronsUpDown } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cambiarEmisorActivo } from "@/modules/core/actions/context";

export interface EmisorOption {
  id: string;
  nombre_fiscal: string;
  nombre_comercial: string | null;
  nif: string;
}

interface EmisorSwitcherProps {
  emisores: EmisorOption[];
  emisorActivoId: string | null;
  organizacionNombre: string;
}

export function EmisorSwitcher({
  emisores,
  emisorActivoId,
  organizacionNombre,
}: EmisorSwitcherProps) {
  const [isPending, startTransition] = React.useTransition();
  const activo = emisores.find((e) => e.id === emisorActivoId) ?? emisores[0];

  function handleSelect(id: string) {
    if (id === activo?.id) return;
    startTransition(async () => {
      const res = await cambiarEmisorActivo({ emisorId: id });
      if (!res.success) {
        toast.error(res.error);
      } else {
        toast.success("Emisor activo actualizado");
      }
    });
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="outline"
            disabled={isPending}
            data-testid="emisor-switcher"
            className="h-auto w-full justify-between px-2.5 py-2 text-left"
          >
            <div className="flex min-w-0 items-center gap-2">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
                <Building2 className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold leading-tight">
                  {activo?.nombre_comercial || activo?.nombre_fiscal || organizacionNombre}
                </p>
                <p className="truncate text-[11px] text-muted-foreground">
                  {activo ? activo.nif : "Sin emisor"}
                </p>
              </div>
            </div>
            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 text-muted-foreground" />
          </Button>
        }
      />
      <DropdownMenuContent className="w-60" align="start">
        <DropdownMenuLabel className="text-xs text-muted-foreground">
          {organizacionNombre} · Emisores
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {emisores.length === 0 ? (
          <DropdownMenuItem disabled>Sin emisores configurados</DropdownMenuItem>
        ) : (
          emisores.map((e) => (
            <DropdownMenuItem
              key={e.id}
              onClick={() => handleSelect(e.id)}
              data-testid={`emisor-option-${e.nif}`}
              className="flex items-center justify-between"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">
                  {e.nombre_comercial || e.nombre_fiscal}
                </p>
                <p className="truncate text-xs text-muted-foreground">{e.nif}</p>
              </div>
              {e.id === activo?.id ? (
                <Check className="h-4 w-4 shrink-0 text-primary" />
              ) : null}
            </DropdownMenuItem>
          ))
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
