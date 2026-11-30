"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { COOKIE_EMISOR, COOKIE_ORG, getContexto } from "@/lib/auth/context";
import type { ActionResult } from "@/lib/actions/create-action";

const setEmisorSchema = z.object({
  emisorId: z.string().trim().min(1, "ID obligatorio"),
});

export async function cambiarEmisorActivo(
  rawInput: unknown,
): Promise<ActionResult<{ emisorId: string }>> {
  const parsed = setEmisorSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { success: false, error: "Emisor no válido" };
  }

  const ctx = await getContexto();
  if (!ctx) {
    return { success: false, error: "Sesión no válida" };
  }

  const permitido = ctx.emisores.some((e) => e.id === parsed.data.emisorId);
  if (!permitido) {
    return { success: false, error: "No tienes acceso a ese emisor" };
  }

  const cookieStore = await cookies();
  cookieStore.set(COOKIE_EMISOR, parsed.data.emisorId, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
  });

  revalidatePath("/", "layout");
  return { success: true, data: { emisorId: parsed.data.emisorId } };
}

const crearOrgSchema = z.object({
  nombre: z.string().trim().min(2, "Introduce un nombre de al menos 2 caracteres"),
  nif: z.string().trim().optional(),
});

export async function crearOrganizacionInicial(
  rawInput: unknown,
): Promise<ActionResult<{ organizacionId: string }>> {
  const parsed = crearOrgSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Datos no válidos",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Debes iniciar sesión" };
  }

  const { data, error } = await supabase.rpc("fn_crear_organizacion", {
    p_nombre: parsed.data.nombre,
    p_nif: parsed.data.nif || null,
  });

  if (error || !data) {
    return {
      success: false,
      error: error?.message ?? "No se pudo crear la organización",
    };
  }

  const cookieStore = await cookies();
  cookieStore.set(COOKIE_ORG, data, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
  });

  revalidatePath("/", "layout");
  return { success: true, data: { organizacionId: data } };
}

export async function cerrarSesion(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_ORG);
  cookieStore.delete(COOKIE_EMISOR);
  redirect("/login");
}
