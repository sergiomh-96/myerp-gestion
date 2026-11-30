import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { AppContext } from "@/lib/auth/context";

export async function listarEmisores(ctx: AppContext, q?: string) {
  const supabase = await createClient();
  let query = supabase
    .from("emisores")
    .select("*")
    .eq("organizacion_id", ctx.organizacion.id)
    .is("eliminado_en", null)
    .order("creado_en", { ascending: true });

  if (q?.trim()) {
    const term = `%${q.trim()}%`;
    query = query.or(
      `nombre_fiscal.ilike.${term},nombre_comercial.ilike.${term},nif.ilike.${term}`,
    );
  }

  const { data, error } = await query;
  if (error) throw new Error(error.message);
  const rows = data ?? [];

  const paths = rows
    .map((e) => e.logo_path)
    .filter((p): p is string => Boolean(p));

  const urlByPath = new Map<string, string>();
  if (paths.length > 0) {
    const { data: signed } = await supabase.storage
      .from("logos")
      .createSignedUrls(paths, 3600);
    for (const s of signed ?? []) {
      if (s.path && s.signedUrl) urlByPath.set(s.path, s.signedUrl);
    }
  }

  return rows.map((e) => ({
    ...e,
    logoUrl: e.logo_path ? (urlByPath.get(e.logo_path) ?? null) : null,
  }));
}

export async function listarSeries(ctx: AppContext, q?: string) {
  const supabase = await createClient();
  let query = supabase
    .from("series_numeracion")
    .select("*")
    .eq("organizacion_id", ctx.organizacion.id)
    .is("eliminado_en", null)
    .order("ejercicio", { ascending: false })
    .order("codigo", { ascending: true });

  if (q?.trim()) {
    const term = `%${q.trim()}%`;
    query = query.or(`nombre.ilike.${term},prefijo.ilike.${term},codigo.ilike.${term}`);
  }

  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function listarImpuestos(ctx: AppContext, q?: string) {
  const supabase = await createClient();
  let query = supabase
    .from("impuestos")
    .select("*")
    .eq("organizacion_id", ctx.organizacion.id)
    .is("eliminado_en", null)
    .order("tipo", { ascending: true })
    .order("porcentaje", { ascending: false });

  if (q?.trim()) {
    const term = `%${q.trim()}%`;
    query = query.or(`nombre.ilike.${term},codigo.ilike.${term}`);
  }

  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function listarFormasYPlazos(ctx: AppContext) {
  const supabase = await createClient();
  const [formasRes, plazosRes] = await Promise.all([
    supabase
      .from("formas_pago")
      .select("*")
      .eq("organizacion_id", ctx.organizacion.id)
      .is("eliminado_en", null)
      .order("nombre", { ascending: true }),
    supabase
      .from("plazos_pago")
      .select("*")
      .eq("organizacion_id", ctx.organizacion.id)
      .is("eliminado_en", null)
      .order("nombre", { ascending: true }),
  ]);

  if (formasRes.error) throw new Error(formasRes.error.message);
  if (plazosRes.error) throw new Error(plazosRes.error.message);

  return {
    formas: formasRes.data ?? [],
    plazos: plazosRes.data ?? [],
  };
}

export async function listarMiembrosConDetalle(ctx: AppContext) {
  const supabase = await createClient();
  const [miembrosRes, rolesRes, perfilesRes, meRes] = await Promise.all([
    supabase
      .from("miembros")
      .select("*")
      .eq("organizacion_id", ctx.organizacion.id)
      .is("eliminado_en", null)
      .order("creado_en", { ascending: true }),
    supabase
      .from("roles")
      .select("*")
      .eq("organizacion_id", ctx.organizacion.id)
      .is("eliminado_en", null)
      .order("nombre", { ascending: true }),
    supabase.from("perfiles").select("*"),
    supabase.from("miembros_emisores").select("*"),
  ]);

  if (miembrosRes.error) throw new Error(miembrosRes.error.message);

  const rolesMap = new Map((rolesRes.data ?? []).map((r) => [r.id, r]));
  const perfilesMap = new Map((perfilesRes.data ?? []).map((p) => [p.id, p]));
  const emisoresByMiembro = new Map<string, string[]>();

  for (const row of meRes.data ?? []) {
    const arr = emisoresByMiembro.get(row.miembro_id) ?? [];
    arr.push(row.emisor_id);
    emisoresByMiembro.set(row.miembro_id, arr);
  }

  return {
    miembros: (miembrosRes.data ?? []).map((m) => ({
      ...m,
      perfil: perfilesMap.get(m.usuario_id) ?? null,
      rol: rolesMap.get(m.rol_id) ?? null,
      emisor_ids: emisoresByMiembro.get(m.id) ?? [],
    })),
    roles: rolesRes.data ?? [],
  };
}

export async function listarMatrizRolesPermisos(ctx: AppContext) {
  const supabase = await createClient();
  const [rolesRes, permisosRes, rpRes] = await Promise.all([
    supabase
      .from("roles")
      .select("*")
      .eq("organizacion_id", ctx.organizacion.id)
      .is("eliminado_en", null)
      .order("nombre", { ascending: true }),
    supabase
      .from("permisos")
      .select("*")
      .order("modulo", { ascending: true })
      .order("accion", { ascending: true }),
    supabase.from("roles_permisos").select("*"),
  ]);

  if (rolesRes.error) throw new Error(rolesRes.error.message);
  if (permisosRes.error) throw new Error(permisosRes.error.message);

  return {
    roles: rolesRes.data ?? [],
    permisos: permisosRes.data ?? [],
    asignaciones: rpRes.data ?? [],
  };
}
