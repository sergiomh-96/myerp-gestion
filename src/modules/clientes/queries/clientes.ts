import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { AppContext } from "@/lib/auth/context";

export async function listarClientes(
  ctx: AppContext,
  params: { q?: string; estado?: string; page?: number; pageSize?: number },
) {
  const supabase = await createClient();
  const page = Math.max(1, params.page ?? 1);
  const pageSize = params.pageSize ?? 20;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = supabase
    .from("clientes")
    .select("*", { count: "exact" })
    .eq("organizacion_id", ctx.organizacion.id)
    .is("eliminado_en", null)
    .order("creado_en", { ascending: false })
    .range(from, to);

  if (params.q?.trim()) {
    const term = `%${params.q.trim()}%`;
    query = query.or(
      `nombre.ilike.${term},nombre_comercial.ilike.${term},nif.ilike.${term},email.ilike.${term}`,
    );
  }

  if (params.estado && ["potencial", "activo", "inactivo"].includes(params.estado)) {
    query = query.eq("estado", params.estado as "potencial" | "activo" | "inactivo");
  }

  const { data, count, error } = await query;
  if (error) throw new Error(error.message);

  const itemsRaw = data ?? [];
  const clientIds = itemsRaw.map((c) => c.id);
  const docsCountByCliente = new Map<string, number>();

  if (clientIds.length > 0) {
    const { data: docs } = await supabase
      .from("documentos_venta")
      .select("cliente_id")
      .eq("organizacion_id", ctx.organizacion.id)
      .in("cliente_id", clientIds)
      .is("eliminado_en", null);

    for (const d of docs ?? []) {
      if (d.cliente_id) {
        docsCountByCliente.set(
          d.cliente_id,
          (docsCountByCliente.get(d.cliente_id) ?? 0) + 1,
        );
      }
    }
  }

  return {
    items: itemsRaw.map((c) => ({
      ...c,
      documentosCount: docsCountByCliente.get(c.id) ?? 0,
    })),
    total: count ?? 0,
    page,
    pageSize,
  };
}

export async function obtenerClienteDetalle(ctx: AppContext, clienteId: string) {
  const supabase = await createClient();
  const [clienteRes, contactosRes, direccionesRes, condRes, notasRes, formasRes, plazosRes, tarifasRes, irpfRes] =
    await Promise.all([
      supabase
        .from("clientes")
        .select("*")
        .eq("id", clienteId)
        .eq("organizacion_id", ctx.organizacion.id)
        .is("eliminado_en", null)
        .maybeSingle(),
      supabase
        .from("clientes_contactos")
        .select("*")
        .eq("cliente_id", clienteId)
        .is("eliminado_en", null)
        .order("es_principal", { ascending: false }),
      supabase
        .from("clientes_direcciones")
        .select("*")
        .eq("cliente_id", clienteId)
        .is("eliminado_en", null)
        .order("es_principal", { ascending: false }),
      supabase
        .from("clientes_condiciones")
        .select("*")
        .eq("cliente_id", clienteId)
        .maybeSingle(),
      supabase
        .from("notas")
        .select("*")
        .eq("organizacion_id", ctx.organizacion.id)
        .eq("entidad_tipo", "cliente")
        .eq("entidad_id", clienteId)
        .is("eliminado_en", null)
        .order("creado_en", { ascending: false }),
      supabase
        .from("formas_pago")
        .select("id, nombre")
        .eq("organizacion_id", ctx.organizacion.id)
        .eq("activa", true)
        .is("eliminado_en", null),
      supabase
        .from("plazos_pago")
        .select("id, nombre")
        .eq("organizacion_id", ctx.organizacion.id)
        .eq("activo", true)
        .is("eliminado_en", null),
      supabase
        .from("tarifas")
        .select("id, nombre")
        .eq("organizacion_id", ctx.organizacion.id)
        .eq("activa", true)
        .is("eliminado_en", null),
      supabase
        .from("impuestos")
        .select("id, nombre")
        .eq("organizacion_id", ctx.organizacion.id)
        .eq("tipo", "irpf")
        .eq("activo", true)
        .is("eliminado_en", null),
    ]);

  if (!clienteRes.data) return null;

  return {
    cliente: clienteRes.data,
    contactos: contactosRes.data ?? [],
    direcciones: direccionesRes.data ?? [],
    condiciones: condRes.data ?? null,
    notas: notasRes.data ?? [],
    catalogos: {
      formasPago: formasRes.data ?? [],
      plazosPago: plazosRes.data ?? [],
      tarifas: tarifasRes.data ?? [],
      irpf: irpfRes.data ?? [],
    },
  };
}
