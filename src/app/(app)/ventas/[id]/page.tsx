import { notFound } from "next/navigation";
import { hasPermission, requireContexto } from "@/lib/auth/context";
import { SinPermiso } from "@/components/layout/sin-permiso";
import { obtenerDocumentoDetalle } from "@/modules/ventas/queries/ventas";
import { DocumentoEditorView } from "@/modules/ventas/components/documento-editor-view";

export default async function DocumentoDetallePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await requireContexto();
  if (
    !hasPermission(ctx, "ventas", "ver") &&
    !hasPermission(ctx, "facturacion", "ver")
  ) {
    return <SinPermiso />;
  }

  const { id } = await params;
  const detalle = await obtenerDocumentoDetalle(ctx, id);
  if (!detalle) notFound();

  return (
    <DocumentoEditorView
      {...detalle}
      puedeEmitir={hasPermission(ctx, "facturacion", "emitir")}
      puedeBorrar={hasPermission(ctx, "ventas", "borrar")}
    />
  );
}
