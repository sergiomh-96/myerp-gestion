"use server";

import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createAction } from "@/lib/actions/create-action";
import { parseCsv } from "@/lib/csv/parse";
import {
  actualizarEstadoLeadSchema,
  cleanPhoneNumber,
  cleanPostCode,
  convertirLeadAClienteSchema,
  importarLeadsCsvSchema,
  leadSchema,
  normalizePlatform,
  normalizeRawLeadRow,
  parseIsoDate,
} from "@/modules/clientes/schemas/leads";

export const guardarLead = createAction({
  schema: leadSchema,
  permission: { modulo: "clientes", accion: "crear" },
  handler: async (input, ctx) => {
    const supabase = await createClient();
    const payload = {
      organizacion_id: ctx.organizacion.id,
      first_name: input.first_name || null,
      last_name: input.last_name || null,
      email: input.email || null,
      phone_number: cleanPhoneNumber(input.phone_number),
      city: input.city || null,
      country: input.country ? input.country.toUpperCase() : null,
      post_code: cleanPostCode(input.post_code),
      platform: normalizePlatform(input.platform),
      campaign_name: input.campaign_name || null,
      adset_name: input.adset_name || null,
      ad_name: input.ad_name || null,
      created_time: parseIsoDate(input.created_time) ?? new Date().toISOString(),
      estado: input.estado,
      notas: input.notas || null,
    };

    if (input.id) {
      const { data, error } = await supabase
        .from("leads")
        .update(payload)
        .eq("id", input.id)
        .eq("organizacion_id", ctx.organizacion.id)
        .select("*")
        .single();
      if (error) throw new Error(error.message);
      revalidatePath("/clientes/leads");
      return data;
    }

    const { data, error } = await supabase
      .from("leads")
      .insert(payload)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    revalidatePath("/clientes/leads");
    return data;
  },
});

export const actualizarEstadoLead = createAction({
  schema: actualizarEstadoLeadSchema,
  permission: { modulo: "clientes", accion: "editar" },
  handler: async (input, ctx) => {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("leads")
      .update({ estado: input.estado })
      .eq("id", input.id)
      .eq("organizacion_id", ctx.organizacion.id)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    revalidatePath("/clientes/leads");
    return data;
  },
});

export const eliminarLead = createAction({
  schema: z.object({ id: z.string().trim().min(1, "ID obligatorio") }),
  permission: { modulo: "clientes", accion: "borrar" },
  handler: async (input, ctx) => {
    const supabase = await createClient();
    const { error } = await supabase
      .from("leads")
      .delete()
      .eq("id", input.id)
      .eq("organizacion_id", ctx.organizacion.id);
    if (error) throw new Error(error.message);
    revalidatePath("/clientes/leads");
    return { id: input.id };
  },
});

export const importarLeadsCsv = createAction({
  schema: importarLeadsCsvSchema,
  permission: { modulo: "clientes", accion: "crear" },
  handler: async (input, ctx) => {
    const { rows } = parseCsv(input.csvText);
    if (rows.length === 0) {
      throw new Error("El archivo CSV no contiene filas de datos");
    }

    const supabase = await createClient();
    let importados = 0;
    let duplicados = 0;
    const errores: string[] = [];

    for (let index = 0; index < rows.length; index++) {
      const row = rows[index] ?? {};
      const norm = normalizeRawLeadRow(row);

      if (!norm.first_name && !norm.last_name && !norm.email && !norm.phone_number) {
        errores.push(`Fila ${index + 2}: sin nombre, email ni teléfono`);
        continue;
      }

      // Si tiene external_id, comprobamos si ya existe para evitar duplicados
      if (norm.external_id) {
        const { data: existing } = await supabase
          .from("leads")
          .select("id")
          .eq("organizacion_id", ctx.organizacion.id)
          .eq("external_id", norm.external_id)
          .maybeSingle();

        if (existing) {
          duplicados++;
          continue;
        }
      }

      const { error } = await supabase.from("leads").insert({
        organizacion_id: ctx.organizacion.id,
        ...norm,
        estado: "nuevo",
      });

      if (error) {
        if (error.code === "23505") {
          duplicados++;
        } else {
          errores.push(`Fila ${index + 2}: ${error.message}`);
        }
        continue;
      }

      importados++;
    }

    revalidatePath("/clientes/leads");
    return { importados, duplicados, errores };
  },
});

export const convertirLeadACliente = createAction({
  schema: convertirLeadAClienteSchema,
  permission: { modulo: "clientes", accion: "crear" },
  handler: async (input, ctx) => {
    const supabase = await createClient();

    // 1. Verificar que el lead existe y pertenece a la organización
    const { data: lead, error: leadErr } = await supabase
      .from("leads")
      .select("*")
      .eq("id", input.lead_id)
      .eq("organizacion_id", ctx.organizacion.id)
      .is("eliminado_en", null)
      .single();

    if (leadErr || !lead) {
      throw new Error("Lead no encontrado");
    }

    if (lead.cliente_id) {
      throw new Error("Este lead ya fue convertido en cliente");
    }

    // 2. Crear el cliente
    const { data: cliente, error: cliErr } = await supabase
      .from("clientes")
      .insert({
        organizacion_id: ctx.organizacion.id,
        nombre: input.nombre,
        nombre_comercial: input.nombre_comercial || null,
        nif: input.nif || null,
        tipo: input.tipo,
        email: input.email || null,
        telefono: input.telefono || null,
        web: input.web || null,
        origen: input.origen || null,
        sector: input.sector || null,
        estado: input.estado,
        notas: input.notas || null,
        comercial_id: ctx.userId,
      })
      .select("*")
      .single();

    if (cliErr || !cliente) {
      throw new Error(cliErr?.message ?? "No se pudo crear el cliente");
    }

    // 3. Crear dirección principal si hay datos de ubicación
    const tieneUbicacion = Boolean(
      input.direccion?.trim() || input.ciudad?.trim() || input.codigo_postal?.trim(),
    );
    if (tieneUbicacion) {
      const paisNorm = (input.pais?.trim() || "ES").toUpperCase().slice(0, 2);
      await supabase.from("clientes_direcciones").insert({
        organizacion_id: ctx.organizacion.id,
        cliente_id: cliente.id,
        tipo: "ambas",
        etiqueta: "Principal",
        direccion: input.direccion?.trim() || input.ciudad?.trim() || "Pendiente de completar",
        codigo_postal: input.codigo_postal?.trim() || null,
        ciudad: input.ciudad?.trim() || null,
        provincia: input.provincia?.trim() || null,
        pais: paisNorm,
        es_principal: true,
      });
    }

    // 4. Marcar lead como convertido y enlazarlo al cliente
    const { error: updErr } = await supabase
      .from("leads")
      .update({
        estado: "convertido",
        cliente_id: cliente.id,
        convertido_en: new Date().toISOString(),
      })
      .eq("id", lead.id)
      .eq("organizacion_id", ctx.organizacion.id);

    if (updErr) {
      throw new Error(`Cliente creado, pero falló actualizar el lead: ${updErr.message}`);
    }

    revalidatePath("/clientes/leads");
    revalidatePath("/clientes");
    return { clienteId: cliente.id, clienteNombre: cliente.nombre };
  },
});

export const generarTokenWebhookLeads = createAction({
  schema: z.object({}),
  permission: { modulo: "clientes", accion: "crear" },
  handler: async (_input, ctx) => {
    const admin = createAdminClient();
    const token = `lds_${crypto.randomBytes(24).toString("hex")}`;

    const { error } = await admin.from("integraciones_config").upsert(
      {
        organizacion_id: ctx.organizacion.id,
        proveedor: "google_sheets",
        activa: true,
        ajustes: {
          webhook_token: token,
          actualizado_en: new Date().toISOString(),
        },
      },
      { onConflict: "organizacion_id,proveedor" },
    );

    if (error) {
      throw new Error(error.message);
    }

    revalidatePath("/clientes/leads");
    return { token };
  },
});
