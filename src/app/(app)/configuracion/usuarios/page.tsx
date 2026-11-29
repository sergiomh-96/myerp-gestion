import { requireContexto } from "@/lib/auth/context";
import {
  listarEmisores,
  listarMiembrosConDetalle,
} from "@/modules/configuracion/queries/configuracion";
import { UsuariosView } from "@/modules/configuracion/components/usuarios-view";

export default async function UsuariosPage() {
  const ctx = await requireContexto();
  const [{ miembros, roles }, emisores] = await Promise.all([
    listarMiembrosConDetalle(ctx),
    listarEmisores(ctx),
  ]);

  return (
    <UsuariosView
      miembros={miembros}
      roles={roles}
      emisores={emisores.map((e) => ({
        id: e.id,
        nombre_fiscal: e.nombre_fiscal,
        nif: e.nif,
      }))}
    />
  );
}
