import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { Tables } from "@/types/database.types";

export const COOKIE_ORG = "myerp_org";
export const COOKIE_EMISOR = "myerp_emisor";

export type PermisoKey = `${string}.${string}`;

export interface AppContext {
  userId: string;
  email: string;
  nombreCompleto: string;
  organizacion: Tables<"organizaciones">;
  organizaciones: Pick<Tables<"organizaciones">, "id" | "nombre">[];
  miembro: Tables<"miembros">;
  rol: Pick<Tables<"roles">, "id" | "nombre" | "codigo">;
  permisos: Set<PermisoKey>;
  emisores: Tables<"emisores">[];
  emisorActivo: Tables<"emisores"> | null;
}

export async function getSession() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
}

export async function getContexto(): Promise<AppContext | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const cookieStore = await cookies();
  const orgCookie = cookieStore.get(COOKIE_ORG)?.value;
  const emisorCookie = cookieStore.get(COOKIE_EMISOR)?.value;

  const { data: membresias } = await supabase
    .from("miembros")
    .select("*")
    .eq("usuario_id", user.id)
    .eq("estado", "activo")
    .is("eliminado_en", null);

  if (!membresias || membresias.length === 0) {
    return null;
  }

  const miembroActivo =
    membresias.find((m) => m.organizacion_id === orgCookie) ?? membresias[0];
  if (!miembroActivo) return null;

  const orgIds = membresias.map((m) => m.organizacion_id);

  const [orgsRes, rolRes, permsRes, emisoresRes, perfilRes] = await Promise.all([
    supabase
      .from("organizaciones")
      .select("*")
      .in("id", orgIds)
      .is("eliminado_en", null),
    supabase
      .from("roles")
      .select("id, nombre, codigo")
      .eq("id", miembroActivo.rol_id)
      .single(),
    supabase
      .from("roles_permisos")
      .select("permiso_id, permisos(modulo, accion)")
      .eq("rol_id", miembroActivo.rol_id),
    supabase
      .from("emisores")
      .select("*")
      .eq("organizacion_id", miembroActivo.organizacion_id)
      .is("eliminado_en", null)
      .order("creado_en", { ascending: true }),
    supabase
      .from("perfiles")
      .select("nombre_completo")
      .eq("id", user.id)
      .maybeSingle(),
  ]);

  const orgs = orgsRes.data ?? [];
  const organizacion = orgs.find((o) => o.id === miembroActivo.organizacion_id);
  if (!organizacion || !rolRes.data) return null;

  const permisos = new Set<PermisoKey>();
  for (const row of permsRes.data ?? []) {
    const raw = row.permisos;
    if (
      raw &&
      typeof raw === "object" &&
      !Array.isArray(raw) &&
      "modulo" in raw &&
      "accion" in raw &&
      typeof raw.modulo === "string" &&
      typeof raw.accion === "string"
    ) {
      permisos.add(`${raw.modulo}.${raw.accion}`);
    }
  }

  const emisores = emisoresRes.data ?? [];
  const emisorActivo =
    emisores.find((e) => e.id === emisorCookie) ?? emisores[0] ?? null;

  return {
    userId: user.id,
    email: user.email ?? "",
    nombreCompleto: perfilRes.data?.nombre_completo || user.email || "Usuario",
    organizacion,
    organizaciones: orgs.map((o) => ({ id: o.id, nombre: o.nombre })),
    miembro: miembroActivo,
    rol: rolRes.data,
    permisos,
    emisores,
    emisorActivo,
  };
}

export function hasPermission(
  ctx: Pick<AppContext, "permisos">,
  modulo: string,
  accion: string,
): boolean {
  return ctx.permisos.has(`${modulo}.${accion}`);
}

export async function requireContexto(): Promise<AppContext> {
  await connection();
  const user = await getSession();
  if (!user) redirect("/login");
  const ctx = await getContexto();
  if (!ctx) redirect("/onboarding");
  return ctx;
}

export async function requirePermission(
  modulo: string,
  accion: string,
): Promise<AppContext> {
  const ctx = await requireContexto();
  if (!hasPermission(ctx, modulo, accion)) {
    throw new Error(`FORBIDDEN:${modulo}.${accion}`);
  }
  return ctx;
}
