import { requireContexto } from "@/lib/auth/context";
import { OrganizacionForm } from "@/modules/configuracion/components/organizacion-form";

function parseModulos(raw: unknown): Record<string, boolean> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: Record<string, boolean> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (typeof v === "boolean") out[k] = v;
  }
  return out;
}

export default async function OrganizacionPage() {
  const ctx = await requireContexto();
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold">Organización</h1>
        <p className="text-sm text-muted-foreground">
          Ajustes generales y módulos activos de {ctx.organizacion.nombre}.
        </p>
      </div>
      <OrganizacionForm
        nombreInicial={ctx.organizacion.nombre}
        nifInicial={ctx.organizacion.nif ?? ""}
        modulosIniciales={parseModulos(ctx.organizacion.modulos_activos)}
      />
    </div>
  );
}
