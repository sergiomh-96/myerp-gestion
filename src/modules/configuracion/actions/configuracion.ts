"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createAction } from "@/lib/actions/create-action";
import {
  actualizarMiembroSchema,
  emisorSchema,
  formaPagoSchema,
  idSchema,
  impuestoSchema,
  invitarUsuarioSchema,
  organizacionSchema,
  serieSchema,
} from "@/modules/configuracion/schemas/configuracion";

export const actualizarOrganizacion = createAction({
  schema: organizacionSchema,
  permission: { modulo: "configuracion", accion: "editar" },
  handler: async (input, ctx) => {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("organizaciones")
      .update({
        nombre: input.nombre,
        nif: input.nif || null,
        ...(input.modulos_activos
          ? { modulos_activos: input.modulos_activos }
          : {}),
      })
      .eq("id", ctx.organizacion.id)
      .select("*")
      .single();

    if (error) throw new Error(error.message);
    revalidatePath("/", "layout");
    return data;
  },
});

export const guardarEmisor = createAction({
  schema: emisorSchema,
  permission: { modulo: "configuracion", accion: "crear" },
  handler: async (input, ctx) => {
    const supabase = await createClient();
    const payload = {
      organizacion_id: ctx.organizacion.id,
      nif: input.nif,
      nombre_fiscal: input.nombre_fiscal,
      nombre_comercial: input.nombre_comercial || null,
      regimen: input.regimen,
      direccion: input.direccion || null,
      codigo_postal: input.codigo_postal || null,
      ciudad: input.ciudad || null,
      provincia: input.provincia || null,
      pais: input.pais || "ES",
      email: input.email || null,
      telefono: input.telefono || null,
      iban: input.iban || null,
      pie_legal: input.pie_legal || null,
      irpf_defecto_id: input.irpf_defecto_id || null,
      activo: input.activo,
    };

    if (input.id) {
      const { data, error } = await supabase
        .from("emisores")
        .update(payload)
        .eq("id", input.id)
        .eq("organizacion_id", ctx.organizacion.id)
        .select("*")
        .single();
      if (error) throw new Error(error.message);
      revalidatePath("/configuracion/emisores");
      revalidatePath("/", "layout");
      return data;
    }

    const { data, error } = await supabase
      .from("emisores")
      .insert(payload)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    revalidatePath("/configuracion/emisores");
    revalidatePath("/", "layout");
    return data;
  },
});

export const archivarEmisor = createAction({
  schema: idSchema,
  permission: { modulo: "configuracion", accion: "borrar" },
  handler: async (input, ctx) => {
    const supabase = await createClient();
    const { error } = await supabase
      .from("emisores")
      .update({ eliminado_en: new Date().toISOString(), activo: false })
      .eq("id", input.id)
      .eq("organizacion_id", ctx.organizacion.id);
    if (error) throw new Error(error.message);
    revalidatePath("/configuracion/emisores");
    revalidatePath("/", "layout");
    return { id: input.id };
  },
});

export const guardarSerie = createAction({
  schema: serieSchema,
  permission: { modulo: "configuracion", accion: "crear" },
  handler: async (input, ctx) => {
    const supabase = await createClient();
    const payload = {
      organizacion_id: ctx.organizacion.id,
      emisor_id: input.emisor_id,
      tipo_documento: input.tipo_documento,
      codigo: input.codigo,
      nombre: input.nombre,
      prefijo: input.prefijo,
      ejercicio: input.ejercicio,
      siguiente_numero: input.siguiente_numero,
      digitos: input.digitos,
      por_defecto: input.por_defecto,
      activa: input.activa,
    };

    if (input.id) {
      const { data, error } = await supabase
        .from("series_numeracion")
        .update(payload)
        .eq("id", input.id)
        .eq("organizacion_id", ctx.organizacion.id)
        .select("*")
        .single();
      if (error) throw new Error(error.message);
      revalidatePath("/configuracion/series");
      return data;
    }

    const { data, error } = await supabase
      .from("series_numeracion")
      .insert(payload)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    revalidatePath("/configuracion/series");
    return data;
  },
});

export const guardarImpuesto = createAction({
  schema: impuestoSchema,
  permission: { modulo: "configuracion", accion: "crear" },
  handler: async (input, ctx) => {
    const supabase = await createClient();
    const payload = {
      organizacion_id: ctx.organizacion.id,
      tipo: input.tipo,
      codigo: input.codigo,
      nombre: input.nombre,
      porcentaje: input.porcentaje,
      clave_fiscal: input.clave_fiscal || null,
      por_defecto: input.por_defecto,
      activo: input.activo,
    };

    if (input.id) {
      const { data, error } = await supabase
        .from("impuestos")
        .update(payload)
        .eq("id", input.id)
        .eq("organizacion_id", ctx.organizacion.id)
        .select("*")
        .single();
      if (error) throw new Error(error.message);
      revalidatePath("/configuracion/impuestos");
      return data;
    }

    const { data, error } = await supabase
      .from("impuestos")
      .insert(payload)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    revalidatePath("/configuracion/impuestos");
    return data;
  },
});

export const guardarFormaPago = createAction({
  schema: formaPagoSchema,
  permission: { modulo: "configuracion", accion: "crear" },
  handler: async (input, ctx) => {
    const supabase = await createClient();
    const payload = {
      organizacion_id: ctx.organizacion.id,
      nombre: input.nombre,
      tipo: input.tipo,
      por_defecto: input.por_defecto,
      activa: input.activa,
    };

    if (input.id) {
      const { data, error } = await supabase
        .from("formas_pago")
        .update(payload)
        .eq("id", input.id)
        .eq("organizacion_id", ctx.organizacion.id)
        .select("*")
        .single();
      if (error) throw new Error(error.message);
      revalidatePath("/configuracion/formas-pago");
      return data;
    }

    const { data, error } = await supabase
      .from("formas_pago")
      .insert(payload)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    revalidatePath("/configuracion/formas-pago");
    return data;
  },
});

export const invitarUsuario = createAction({
  schema: invitarUsuarioSchema,
  permission: { modulo: "configuracion", accion: "crear" },
  handler: async (input, ctx) => {
    const admin = createAdminClient();
    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

    const { data: invited, error: inviteErr } =
      await admin.auth.admin.inviteUserByEmail(input.email, {
        data: { nombre_completo: input.nombre_completo },
        redirectTo: `${appUrl}/auth/callback?next=/panel`,
      });

    if (inviteErr || !invited.user) {
      throw new Error(inviteErr?.message ?? "No se pudo enviar la invitación");
    }

    const supabase = await createClient();
    const { data: miembro, error: mErr } = await supabase
      .from("miembros")
      .insert({
        organizacion_id: ctx.organizacion.id,
        usuario_id: invited.user.id,
        rol_id: input.rol_id,
        acceso_todos_emisores: input.acceso_todos_emisores,
        estado: "activo",
      })
      .select("*")
      .single();

    if (mErr || !miembro) {
      throw new Error(mErr?.message ?? "No se pudo crear la membresía");
    }

    if (!input.acceso_todos_emisores && input.emisor_ids.length > 0) {
      const { error: meErr } = await supabase.from("miembros_emisores").insert(
        input.emisor_ids.map((emisor_id) => ({
          miembro_id: miembro.id,
          emisor_id,
        })),
      );
      if (meErr) throw new Error(meErr.message);
    }

    revalidatePath("/configuracion/usuarios");
    return miembro;
  },
});

export const actualizarMiembro = createAction({
  schema: actualizarMiembroSchema,
  permission: { modulo: "configuracion", accion: "editar" },
  handler: async (input, ctx) => {
    const supabase = await createClient();
    const { error } = await supabase
      .from("miembros")
      .update({
        rol_id: input.rol_id,
        acceso_todos_emisores: input.acceso_todos_emisores,
        estado: input.estado,
      })
      .eq("id", input.miembro_id)
      .eq("organizacion_id", ctx.organizacion.id);

    if (error) throw new Error(error.message);

    await supabase
      .from("miembros_emisores")
      .delete()
      .eq("miembro_id", input.miembro_id);

    if (!input.acceso_todos_emisores && input.emisor_ids.length > 0) {
      const { error: meErr } = await supabase.from("miembros_emisores").insert(
        input.emisor_ids.map((emisor_id) => ({
          miembro_id: input.miembro_id,
          emisor_id,
        })),
      );
      if (meErr) throw new Error(meErr.message);
    }

    revalidatePath("/configuracion/usuarios");
    return { id: input.miembro_id };
  },
});
