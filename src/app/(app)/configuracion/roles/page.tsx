import { Check, Minus } from "lucide-react";
import { requireContexto } from "@/lib/auth/context";
import { listarMatrizRolesPermisos } from "@/modules/configuracion/queries/configuracion";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default async function RolesPage() {
  const ctx = await requireContexto();
  const { roles, permisos, asignaciones } = await listarMatrizRolesPermisos(ctx);

  const asignSet = new Set(asignaciones.map((a) => `${a.rol_id}:${a.permiso_id}`));

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold">Roles y permisos</h1>
        <p className="text-sm text-muted-foreground">
          Matriz de permisos por módulo y acción (solo lectura en Fase 0).
        </p>
      </div>

      <div className="overflow-x-auto rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Módulo</TableHead>
              <TableHead>Acción</TableHead>
              {roles.map((r) => (
                <TableHead key={r.id} className="text-center">
                  {r.nombre}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {permisos.map((p) => (
              <TableRow key={p.id}>
                <TableCell className="font-medium capitalize">{p.modulo}</TableCell>
                <TableCell className="text-sm text-muted-foreground">
                  {p.accion}
                </TableCell>
                {roles.map((r) => {
                  const has = asignSet.has(`${r.id}:${p.id}`);
                  return (
                    <TableCell key={r.id} className="text-center">
                      {has ? (
                        <Check className="mx-auto h-4 w-4 text-emerald-600" />
                      ) : (
                        <Minus className="mx-auto h-4 w-4 text-muted-foreground/30" />
                      )}
                    </TableCell>
                  );
                })}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
