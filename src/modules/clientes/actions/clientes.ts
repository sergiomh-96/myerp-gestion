"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAction } from "@/lib/actions/create-action";
import { parseCsv } from "@/lib/csv/parse";
import { normalizeSectorCliente, type SectorCliente } from "@/lib/constants/spain";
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
      sector: input.sector || null,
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
  schema: z.object({ id: z.string().trim().min(1, "ID obligatorio") }),
  permission: { modulo: "clientes", accion: "borrar" },
  handler: async (input, ctx) => {
    const supabase = await createClient();

    const [docsRes, vencRes] = await Promise.all([
      supabase
        .from("documentos_venta")
        .select("id", { count: "exact", head: true })
        .eq("organizacion_id", ctx.organizacion.id)
        .eq("cliente_id", input.id)
        .is("eliminado_en", null),
      supabase
        .from("vencimientos")
        .select("id", { count: "exact", head: true })
        .eq("organizacion_id", ctx.organizacion.id)
        .eq("cliente_id", input.id)
        .is("eliminado_en", null),
    ]);

    const totalDocs = (docsRes.count ?? 0) + (vencRes.count ?? 0);
    if (totalDocs > 0) {
      throw new Error(
        `No se puede eliminar el cliente porque tiene ${totalDocs} documento(s) asociado(s). Elimina primero los documentos asociados.`,
      );
    }

    // Borrar notas polimórficas del cliente si existieran
    await supabase
      .from("notas")
      .delete()
      .eq("organizacion_id", ctx.organizacion.id)
      .eq("entidad_tipo", "cliente")
      .eq("entidad_id", input.id);

    // Borrado físico definitivo (contactos, direcciones y condiciones caen por ON DELETE CASCADE)
    const { error } = await supabase
      .from("clientes")
      .delete()
      .eq("id", input.id)
      .eq("organizacion_id", ctx.organizacion.id);

    if (error) {
      if (error.code === "23503") {
        throw new Error(
          "No se puede eliminar el cliente porque tiene documentos o registros históricos asociados. Elimínalos primero.",
        );
      }
      throw new Error(error.message);
    }

    revalidatePath("/clientes");
    return { id: input.id };
  },
});

export const duplicarCliente = createAction({
  schema: z.object({ id: z.string().trim().min(1, "ID obligatorio") }),
  permission: { modulo: "clientes", accion: "crear" },
  handler: async (input, ctx) => {
    const supabase = await createClient();
    const [cliRes, condRes, dirsRes, contRes] = await Promise.all([
      supabase
        .from("clientes")
        .select("*")
        .eq("id", input.id)
        .eq("organizacion_id", ctx.organizacion.id)
        .is("eliminado_en", null)
        .single(),
      supabase
        .from("clientes_condiciones")
        .select("*")
        .eq("cliente_id", input.id)
        .eq("organizacion_id", ctx.organizacion.id)
        .maybeSingle(),
      supabase
        .from("clientes_direcciones")
        .select("*")
        .eq("cliente_id", input.id)
        .eq("organizacion_id", ctx.organizacion.id)
        .is("eliminado_en", null),
      supabase
        .from("clientes_contactos")
        .select("*")
        .eq("cliente_id", input.id)
        .eq("organizacion_id", ctx.organizacion.id)
        .is("eliminado_en", null),
    ]);

    if (cliRes.error || !cliRes.data) {
      throw new Error("Cliente no encontrado");
    }

    const orig = cliRes.data;
    const { data: nuevo, error: insErr } = await supabase
      .from("clientes")
      .insert({
        organizacion_id: ctx.organizacion.id,
        codigo: orig.codigo ? `${orig.codigo}-COPIA` : null,
        nombre: `${orig.nombre} (copia)`,
        nombre_comercial: orig.nombre_comercial,
        nif: orig.nif,
        tipo: orig.tipo,
        email: orig.email,
        telefono: orig.telefono,
        web: orig.web,
        origen: orig.origen,
        sector: orig.sector,
        estado: orig.estado,
        notas: orig.notas,
        comercial_id: ctx.userId,
      })
      .select("*")
      .single();

    if (insErr || !nuevo) {
      throw new Error(insErr?.message ?? "Error al duplicar cliente");
    }

    if (condRes.data) {
      const c = condRes.data;
      await supabase.from("clientes_condiciones").insert({
        organizacion_id: ctx.organizacion.id,
        cliente_id: nuevo.id,
        forma_pago_id: c.forma_pago_id,
        plazo_pago_id: c.plazo_pago_id,
        tarifa_id: c.tarifa_id,
        descuento_pct: c.descuento_pct,
        regimen_fiscal: c.regimen_fiscal,
        aplica_irpf: c.aplica_irpf,
        irpf_id: c.irpf_id,
        iban: c.iban,
        mandato_sepa: c.mandato_sepa,
      });
    }

    if (dirsRes.data && dirsRes.data.length > 0) {
      await supabase.from("clientes_direcciones").insert(
        dirsRes.data.map((d) => ({
          organizacion_id: ctx.organizacion.id,
          cliente_id: nuevo.id,
          tipo: d.tipo,
          etiqueta: d.etiqueta,
          direccion: d.direccion,
          codigo_postal: d.codigo_postal,
          ciudad: d.ciudad,
          provincia: d.provincia,
          pais: d.pais,
          es_principal: d.es_principal,
        })),
      );
    }

    if (contRes.data && contRes.data.length > 0) {
      await supabase.from("clientes_contactos").insert(
        contRes.data.map((c) => ({
          organizacion_id: ctx.organizacion.id,
          cliente_id: nuevo.id,
          nombre: c.nombre,
          cargo: c.cargo,
          email: c.email,
          telefono: c.telefono,
          es_principal: c.es_principal,
        })),
      );
    }

    revalidatePath("/clientes");
    return nuevo;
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
    const payload = {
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
    };

    if (input.id) {
      const { data, error } = await supabase
        .from("clientes_direcciones")
        .update(payload)
        .eq("id", input.id)
        .eq("cliente_id", input.cliente_id)
        .eq("organizacion_id", ctx.organizacion.id)
        .select("*")
        .single();
      if (error) throw new Error(error.message);
      revalidatePath(`/clientes/${input.cliente_id}`);
      return data;
    }

    const { data, error } = await supabase
      .from("clientes_direcciones")
      .insert(payload)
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

    const supabase = await createClient();
    const errores: string[] = [];
    let importados = 0;

    for (let index = 0; index < rows.length; index++) {
      const row = rows[index] ?? {};
      const sector: SectorCliente | null = normalizeSectorCliente(row["sector"]);
      const rawEstado = (row["estado"] || "activo").trim().toLowerCase();
      const estado: "activo" | "potencial" | "inactivo" =
        rawEstado === "potencial" || rawEstado === "inactivo" ? rawEstado : "activo";

      const parsed = clienteSchema.safeParse({
        nombre: row["nombre"] || row["razon_social"] || "",
        nombre_comercial: row["nombre_comercial"] || null,
        nif: row["nif"] || row["cif"] || "",
        email: row["email"] || "",
        telefono: row["telefono"] || "",
        tipo: row["tipo"]?.toLowerCase() === "particular" ? "particular" : "empresa",
        origen: row["origen"] || null,
        sector,
        estado,
      });

      if (!parsed.success) {
        errores.push(
          `Fila ${index + 2}: ${parsed.error.issues[0]?.message ?? "inválida"}`,
        );
        continue;
      }

      const { data: cliente, error: cliErr } = await supabase
        .from("clientes")
        .insert({
          organizacion_id: ctx.organizacion.id,
          nombre: parsed.data.nombre,
          nombre_comercial: parsed.data.nombre_comercial || null,
          nif: parsed.data.nif || null,
          email: parsed.data.email || null,
          telefono: parsed.data.telefono || null,
          tipo: parsed.data.tipo,
          origen: parsed.data.origen || null,
          sector: parsed.data.sector || null,
          estado: parsed.data.estado,
          comercial_id: ctx.userId,
        })
        .select("id")
        .single();

      if (cliErr || !cliente) {
        errores.push(`Fila ${index + 2}: ${cliErr?.message ?? "error al guardar"}`);
        continue;
      }

      // Descuento en clientes_condiciones
      const rawDto = (row["descuento_pct"] || row["descuento"] || "").replace(",", ".").replace("%", "").trim();
      const dtoNum = rawDto ? Number(rawDto) : 0;
      if (!Number.isNaN(dtoNum) && dtoNum > 0 && dtoNum <= 100) {
        await supabase.from("clientes_condiciones").insert({
          organizacion_id: ctx.organizacion.id,
          cliente_id: cliente.id,
          descuento_pct: dtoNum,
        });
      }

      // Dirección de facturación
      const factDir = (row["facturacion_direccion"] || "").trim();
      if (factDir) {
        await supabase.from("clientes_direcciones").insert({
          organizacion_id: ctx.organizacion.id,
          cliente_id: cliente.id,
          tipo: "facturacion",
          direccion: factDir,
          codigo_postal: row["facturacion_cp"]?.trim() || null,
          ciudad: row["facturacion_ciudad"]?.trim() || null,
          provincia: row["facturacion_provincia"]?.trim() || null,
          pais: (row["facturacion_pais"]?.trim() || "ES").toUpperCase().slice(0, 2),
          es_principal: true,
        });
      }

      // Dirección de envío
      const envDir = (row["envio_direccion"] || "").trim();
      if (envDir) {
        await supabase.from("clientes_direcciones").insert({
          organizacion_id: ctx.organizacion.id,
          cliente_id: cliente.id,
          tipo: "entrega",
          direccion: envDir,
          codigo_postal: row["envio_cp"]?.trim() || null,
          ciudad: row["envio_ciudad"]?.trim() || null,
          provincia: row["envio_provincia"]?.trim() || null,
          pais: (row["envio_pais"]?.trim() || "ES").toUpperCase().slice(0, 2),
          es_principal: true,
        });
      }

      importados++;
    }

    revalidatePath("/clientes");
    return { importados, errores };
  },
});
