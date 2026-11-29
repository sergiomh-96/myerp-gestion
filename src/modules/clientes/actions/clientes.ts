"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAction } from "@/lib/actions/create-action";
import { parseCsv } from "@/lib/csv/parse";
import {
  clienteSchema,
  condicionesClienteSchema,
  contactoClienteSchema,
  direccionClienteSchema,
  importarClientesCsvSchema,
  notaEntidadSchema,
} from "@/modules/clientes/schemas/clientes";

export const guardarCliente = createAction({
  schema: clienteSchema,
  permission: { modulo: "clientes", accion: "crear" },
  handler: async (input, ctx) => {
    const supabase = await createClient();
    const payload = {
      organizacion_id: ctx.organizacion.id,
      codigo: input.codigo || null,
      nombre: input.nombre,
      nombre_comercial: input.nombre_comercial || null,
      nif: input.nif || null,
      tipo: input.tipo,
      email: input.email || null,
      telefono: input.telefono || null,
      web: input.web || null,
      origen: input.origen || null,
      estado: input.estado,
      notas: input.notas || null,
      comercial_id: ctx.userId,
    };

    if (input.id) {
      const { data, error } = await supabase
        .from("clientes")
        .update(payload)
        .eq("id", input.id)
        .eq("organizacion_id", ctx.organizacion.id)
        .select("*")
        .single();
      if (error) throw new Error(error.message);
      revalidatePath("/clientes");
      revalidatePath(`/clientes/${input.id}`);
      return data;
    }

    const { data, error } = await supabase
      .from("clientes")
      .insert(payload)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    revalidatePath("/clientes");
    return data;
  },
});

export const archivarCliente = createAction({
  schema: z.object({ id: z.string().uuid() }),
  permission: { modulo: "clientes", accion: "borrar" },
  handler: async (input, ctx) => {
    const supabase = await createClient();
    const { error } = await supabase
      .from("clientes")
      .update({ eliminado_en: new Date().toISOString(), estado: "inactivo" })
      .eq("id", input.id)
      .eq("organizacion_id", ctx.organizacion.id);
    if (error) throw new Error(error.message);
    revalidatePath("/clientes");
    return { id: input.id };
  },
});

export const guardarContactoCliente = createAction({
  schema: contactoClienteSchema,
  permission: { modulo: "clientes", accion: "editar" },
  handler: async (input, ctx) => {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("clientes_contactos")
      .insert({
        organizacion_id: ctx.organizacion.id,
        cliente_id: input.cliente_id,
        nombre: input.nombre,
        cargo: input.cargo || null,
        email: input.email || null,
        telefono: input.telefono || null,
        es_principal: input.es_principal,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    revalidatePath(`/clientes/${input.cliente_id}`);
    return data;
  },
});

export const guardarDireccionCliente = createAction({
  schema: direccionClienteSchema,
  permission: { modulo: "clientes", accion: "editar" },
  handler: async (input, ctx) => {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("clientes_direcciones")
      .insert({
        organizacion_id: ctx.organizacion.id,
        cliente_id: input.cliente_id,
        tipo: input.tipo,
        etiqueta: input.etiqueta || null,
        direccion: input.direccion,
        codigo_postal: input.codigo_postal || null,
        ciudad: input.ciudad || null,
        provincia: input.provincia || null,
        pais: input.pais || "ES",
        es_principal: input.es_principal,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    revalidatePath(`/clientes/${input.cliente_id}`);
    return data;
  },
});

export const guardarCondicionesCliente = createAction({
  schema: condicionesClienteSchema,
  permission: { modulo: "clientes", accion: "editar" },
  handler: async (input, ctx) => {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("clientes_condiciones")
      .upsert(
        {
          organizacion_id: ctx.organizacion.id,
          cliente_id: input.cliente_id,
          forma_pago_id: input.forma_pago_id || null,
          plazo_pago_id: input.plazo_pago_id || null,
          tarifa_id: input.tarifa_id || null,
          descuento_pct: input.descuento_pct,
          regimen_fiscal: input.regimen_fiscal,
          aplica_irpf: input.aplica_irpf,
          irpf_id: input.irpf_id || null,
          iban: input.iban || null,
          mandato_sepa: input.mandato_sepa || null,
        },
        { onConflict: "cliente_id" },
      )
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    revalidatePath(`/clientes/${input.cliente_id}`);
    return data;
  },
});

export const crearNotaEntidad = createAction({
  schema: notaEntidadSchema,
  permission: { modulo: "clientes", accion: "editar" },
  handler: async (input, ctx) => {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("notas")
      .insert({
        organizacion_id: ctx.organizacion.id,
        entidad_tipo: input.entidad_tipo,
        entidad_id: input.entidad_id,
        contenido: input.contenido,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    revalidatePath(`/clientes/${input.entidad_id}`);
    return data;
  },
});

export const importarClientesCsv = createAction({
  schema: importarClientesCsvSchema,
  permission: { modulo: "clientes", accion: "crear" },
  handler: async (input, ctx) => {
    const { rows } = parseCsv(input.csvText);
    if (rows.length === 0) {
      throw new Error("El archivo CSV no contiene filas de datos");
    }

    const validos: Array<{
      organizacion_id: string;
      nombre: string;
      nif: string | null;
      email: string | null;
      telefono: string | null;
      tipo: "empresa" | "particular";
      estado: "activo";
      comercial_id: string;
    }> = [];
    const errores: string[] = [];

    rows.forEach((row, index) => {
      const parsed = clienteSchema.safeParse({
        nombre: row["nombre"] || row["razon_social"] || "",
        nif: row["nif"] || row["cif"] || "",
        email: row["email"] || "",
        telefono: row["telefono"] || "",
        tipo: row["tipo"] === "particular" ? "particular" : "empresa",
        estado: "activo",
      });
      if (!parsed.success) {
        errores.push(
          `Fila ${index + 2}: ${parsed.error.issues[0]?.message ?? "inválida"}`,
        );
      } else {
        validos.push({
          organizacion_id: ctx.organizacion.id,
          nombre: parsed.data.nombre,
          nif: parsed.data.nif || null,
          email: parsed.data.email || null,
          telefono: parsed.data.telefono || null,
          tipo: parsed.data.tipo,
          estado: "activo",
          comercial_id: ctx.userId,
        });
      }
    });

    if (validos.length > 0) {
      const supabase = await createClient();
      const { error } = await supabase.from("clientes").insert(validos);
      if (error) throw new Error(error.message);
    }

    revalidatePath("/clientes");
    return { importados: validos.length, errores };
  },
});
