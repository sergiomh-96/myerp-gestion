import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export type StatusVariant =
  | "borrador"
  | "emitida"
  | "pagada"
  | "parcial"
  | "vencida"
  | "rectificada"
  | "activo"
  | "inactivo"
  | "invitado"
  | "desactivado";

const VARIANT_STYLES: Record<StatusVariant, { label: string; className: string }> = {
  borrador: {
    label: "Borrador",
    className: "bg-slate-100 text-slate-700 border-slate-200",
  },
  emitida: {
    label: "Emitida",
    className: "bg-blue-50 text-blue-700 border-blue-200",
  },
  pagada: {
    label: "Pagada",
    className: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  parcial: {
    label: "Parcial",
    className: "bg-amber-50 text-amber-700 border-amber-200",
  },
  vencida: {
    label: "Vencida",
    className: "bg-rose-50 text-rose-700 border-rose-200",
  },
  rectificada: {
    label: "Rectificada",
    className: "bg-purple-50 text-purple-700 border-purple-200",
  },
  activo: {
    label: "Activo",
    className: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  inactivo: {
    label: "Inactivo",
    className: "bg-slate-100 text-slate-600 border-slate-200",
  },
  invitado: {
    label: "Invitado",
    className: "bg-amber-50 text-amber-700 border-amber-200",
  },
  desactivado: {
    label: "Desactivado",
    className: "bg-rose-50 text-rose-700 border-rose-200",
  },
};

interface StatusBadgeProps {
  status: StatusVariant;
  label?: string;
  className?: string;
}

export function StatusBadge({ status, label, className }: StatusBadgeProps) {
  const cfg = VARIANT_STYLES[status];
  return (
    <Badge
      variant="outline"
      className={cn("font-medium capitalize", cfg.className, className)}
    >
      {label ?? cfg.label}
    </Badge>
  );
}
