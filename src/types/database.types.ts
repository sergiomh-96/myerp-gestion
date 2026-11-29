export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      organizaciones: {
        Row: {
          id: string;
          nombre: string;
          nif: string | null;
          modulos_activos: Json;
          ajustes: Json;
          creado_en: string;
          actualizado_en: string;
          creado_por: string | null;
          eliminado_en: string | null;
        };
        Insert: {
          id?: string;
          nombre: string;
          nif?: string | null;
          modulos_activos?: Json;
          ajustes?: Json;
          creado_en?: string;
          actualizado_en?: string;
          creado_por?: string | null;
          eliminado_en?: string | null;
        };
        Update: {
          id?: string;
          nombre?: string;
          nif?: string | null;
          modulos_activos?: Json;
          ajustes?: Json;
          creado_en?: string;
          actualizado_en?: string;
          creado_por?: string | null;
          eliminado_en?: string | null;
        };
        Relationships: [];
      };
      perfiles: {
        Row: {
          id: string;
          email: string;
          nombre_completo: string | null;
          avatar_url: string | null;
          creado_en: string;
          actualizado_en: string;
        };
        Insert: {
          id: string;
          email: string;
          nombre_completo?: string | null;
          avatar_url?: string | null;
          creado_en?: string;
          actualizado_en?: string;
        };
        Update: {
          id?: string;
          email?: string;
          nombre_completo?: string | null;
          avatar_url?: string | null;
          creado_en?: string;
          actualizado_en?: string;
        };
        Relationships: [];
      };
      permisos: {
        Row: {
          id: string;
          modulo: string;
          accion: string;
          descripcion: string;
        };
        Insert: {
          id?: string;
          modulo: string;
          accion: string;
          descripcion: string;
        };
        Update: {
          id?: string;
          modulo?: string;
          accion?: string;
          descripcion?: string;
        };
        Relationships: [];
      };
      roles: {
        Row: {
          id: string;
          organizacion_id: string;
          nombre: string;
          codigo: string;
          descripcion: string | null;
          es_sistema: boolean;
          creado_en: string;
          actualizado_en: string;
          creado_por: string | null;
          eliminado_en: string | null;
        };
        Insert: {
          id?: string;
          organizacion_id: string;
          nombre: string;
          codigo: string;
          descripcion?: string | null;
          es_sistema?: boolean;
          creado_en?: string;
          actualizado_en?: string;
          creado_por?: string | null;
          eliminado_en?: string | null;
        };
        Update: {
          id?: string;
          organizacion_id?: string;
          nombre?: string;
          codigo?: string;
          descripcion?: string | null;
          es_sistema?: boolean;
          creado_en?: string;
          actualizado_en?: string;
          creado_por?: string | null;
          eliminado_en?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "roles_organizacion_id_fkey";
            columns: ["organizacion_id"];
            isOneToOne: false;
            referencedRelation: "organizaciones";
            referencedColumns: ["id"];
          },
        ];
      };
      roles_permisos: {
        Row: {
          rol_id: string;
          permiso_id: string;
        };
        Insert: {
          rol_id: string;
          permiso_id: string;
        };
        Update: {
          rol_id?: string;
          permiso_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "roles_permisos_rol_id_fkey";
            columns: ["rol_id"];
            isOneToOne: false;
            referencedRelation: "roles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "roles_permisos_permiso_id_fkey";
            columns: ["permiso_id"];
            isOneToOne: false;
            referencedRelation: "permisos";
            referencedColumns: ["id"];
          },
        ];
      };
      miembros: {
        Row: {
          id: string;
          organizacion_id: string;
          usuario_id: string;
          rol_id: string;
          acceso_todos_emisores: boolean;
          estado: Database["public"]["Enums"]["estado_miembro"];
          creado_en: string;
          actualizado_en: string;
          creado_por: string | null;
          eliminado_en: string | null;
        };
        Insert: {
          id?: string;
          organizacion_id: string;
          usuario_id: string;
          rol_id: string;
          acceso_todos_emisores?: boolean;
          estado?: Database["public"]["Enums"]["estado_miembro"];
          creado_en?: string;
          actualizado_en?: string;
          creado_por?: string | null;
          eliminado_en?: string | null;
        };
        Update: {
          id?: string;
          organizacion_id?: string;
          usuario_id?: string;
          rol_id?: string;
          acceso_todos_emisores?: boolean;
          estado?: Database["public"]["Enums"]["estado_miembro"];
          creado_en?: string;
          actualizado_en?: string;
          creado_por?: string | null;
          eliminado_en?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "miembros_organizacion_id_fkey";
            columns: ["organizacion_id"];
            isOneToOne: false;
            referencedRelation: "organizaciones";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "fk_miembros_rol";
            columns: ["rol_id"];
            isOneToOne: false;
            referencedRelation: "roles";
            referencedColumns: ["id"];
          },
        ];
      };
      emisores: {
        Row: {
          id: string;
          organizacion_id: string;
          nif: string;
          nombre_fiscal: string;
          nombre_comercial: string | null;
          regimen: Database["public"]["Enums"]["regimen_emisor"];
          direccion: string | null;
          codigo_postal: string | null;
          ciudad: string | null;
          provincia: string | null;
          pais: string;
          email: string | null;
          telefono: string | null;
          iban: string | null;
          logo_path: string | null;
          pie_legal: string | null;
          plantilla_doc: string;
          irpf_defecto_id: string | null;
          activo: boolean;
          creado_en: string;
          actualizado_en: string;
          creado_por: string | null;
          eliminado_en: string | null;
        };
        Insert: {
          id?: string;
          organizacion_id: string;
          nif: string;
          nombre_fiscal: string;
          nombre_comercial?: string | null;
          regimen?: Database["public"]["Enums"]["regimen_emisor"];
          direccion?: string | null;
          codigo_postal?: string | null;
          ciudad?: string | null;
          provincia?: string | null;
          pais?: string;
          email?: string | null;
          telefono?: string | null;
          iban?: string | null;
          logo_path?: string | null;
          pie_legal?: string | null;
          plantilla_doc?: string;
          irpf_defecto_id?: string | null;
          activo?: boolean;
          creado_en?: string;
          actualizado_en?: string;
          creado_por?: string | null;
          eliminado_en?: string | null;
        };
        Update: {
          id?: string;
          organizacion_id?: string;
          nif?: string;
          nombre_fiscal?: string;
          nombre_comercial?: string | null;
          regimen?: Database["public"]["Enums"]["regimen_emisor"];
          direccion?: string | null;
          codigo_postal?: string | null;
          ciudad?: string | null;
          provincia?: string | null;
          pais?: string;
          email?: string | null;
          telefono?: string | null;
          iban?: string | null;
          logo_path?: string | null;
          pie_legal?: string | null;
          plantilla_doc?: string;
          irpf_defecto_id?: string | null;
          activo?: boolean;
          creado_en?: string;
          actualizado_en?: string;
          creado_por?: string | null;
          eliminado_en?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "emisores_organizacion_id_fkey";
            columns: ["organizacion_id"];
            isOneToOne: false;
            referencedRelation: "organizaciones";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "fk_emisores_irpf_defecto";
            columns: ["irpf_defecto_id"];
            isOneToOne: false;
            referencedRelation: "impuestos";
            referencedColumns: ["id"];
          },
        ];
      };
      miembros_emisores: {
        Row: {
          miembro_id: string;
          emisor_id: string;
        };
        Insert: {
          miembro_id: string;
          emisor_id: string;
        };
        Update: {
          miembro_id?: string;
          emisor_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "miembros_emisores_miembro_id_fkey";
            columns: ["miembro_id"];
            isOneToOne: false;
            referencedRelation: "miembros";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "miembros_emisores_emisor_id_fkey";
            columns: ["emisor_id"];
            isOneToOne: false;
            referencedRelation: "emisores";
            referencedColumns: ["id"];
          },
        ];
      };
      series_numeracion: {
        Row: {
          id: string;
          organizacion_id: string;
          emisor_id: string;
          tipo_documento: Database["public"]["Enums"]["tipo_documento_serie"];
          codigo: string;
          nombre: string;
          prefijo: string;
          ejercicio: number;
          siguiente_numero: number;
          digitos: number;
          por_defecto: boolean;
          activa: boolean;
          creado_en: string;
          actualizado_en: string;
          creado_por: string | null;
          eliminado_en: string | null;
        };
        Insert: {
          id?: string;
          organizacion_id: string;
          emisor_id: string;
          tipo_documento: Database["public"]["Enums"]["tipo_documento_serie"];
          codigo: string;
          nombre: string;
          prefijo: string;
          ejercicio: number;
          siguiente_numero?: number;
          digitos?: number;
          por_defecto?: boolean;
          activa?: boolean;
          creado_en?: string;
          actualizado_en?: string;
          creado_por?: string | null;
          eliminado_en?: string | null;
        };
        Update: {
          id?: string;
          organizacion_id?: string;
          emisor_id?: string;
          tipo_documento?: Database["public"]["Enums"]["tipo_documento_serie"];
          codigo?: string;
          nombre?: string;
          prefijo?: string;
          ejercicio?: number;
          siguiente_numero?: number;
          digitos?: number;
          por_defecto?: boolean;
          activa?: boolean;
          creado_en?: string;
          actualizado_en?: string;
          creado_por?: string | null;
          eliminado_en?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "series_numeracion_organizacion_id_fkey";
            columns: ["organizacion_id"];
            isOneToOne: false;
            referencedRelation: "organizaciones";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "series_numeracion_emisor_id_fkey";
            columns: ["emisor_id"];
            isOneToOne: false;
            referencedRelation: "emisores";
            referencedColumns: ["id"];
          },
        ];
      };
      impuestos: {
        Row: {
          id: string;
          organizacion_id: string;
          tipo: Database["public"]["Enums"]["tipo_impuesto"];
          codigo: string;
          nombre: string;
          porcentaje: number;
          clave_fiscal: string | null;
          recargo_asociado_id: string | null;
          vigente_desde: string;
          vigente_hasta: string | null;
          por_defecto: boolean;
          activo: boolean;
          creado_en: string;
          actualizado_en: string;
          creado_por: string | null;
          eliminado_en: string | null;
        };
        Insert: {
          id?: string;
          organizacion_id: string;
          tipo: Database["public"]["Enums"]["tipo_impuesto"];
          codigo: string;
          nombre: string;
          porcentaje: number;
          clave_fiscal?: string | null;
          recargo_asociado_id?: string | null;
          vigente_desde?: string;
          vigente_hasta?: string | null;
          por_defecto?: boolean;
          activo?: boolean;
          creado_en?: string;
          actualizado_en?: string;
          creado_por?: string | null;
          eliminado_en?: string | null;
        };
        Update: {
          id?: string;
          organizacion_id?: string;
          tipo?: Database["public"]["Enums"]["tipo_impuesto"];
          codigo?: string;
          nombre?: string;
          porcentaje?: number;
          clave_fiscal?: string | null;
          recargo_asociado_id?: string | null;
          vigente_desde?: string;
          vigente_hasta?: string | null;
          por_defecto?: boolean;
          activo?: boolean;
          creado_en?: string;
          actualizado_en?: string;
          creado_por?: string | null;
          eliminado_en?: string | null;
        };
        Relationships: [];
      };
      formas_pago: {
        Row: {
          id: string;
          organizacion_id: string;
          nombre: string;
          tipo: Database["public"]["Enums"]["tipo_forma_pago"];
          por_defecto: boolean;
          activa: boolean;
          creado_en: string;
          actualizado_en: string;
          creado_por: string | null;
          eliminado_en: string | null;
        };
        Insert: {
          id?: string;
          organizacion_id: string;
          nombre: string;
          tipo?: Database["public"]["Enums"]["tipo_forma_pago"];
          por_defecto?: boolean;
          activa?: boolean;
          creado_en?: string;
          actualizado_en?: string;
          creado_por?: string | null;
          eliminado_en?: string | null;
        };
        Update: {
          id?: string;
          organizacion_id?: string;
          nombre?: string;
          tipo?: Database["public"]["Enums"]["tipo_forma_pago"];
          por_defecto?: boolean;
          activa?: boolean;
          creado_en?: string;
          actualizado_en?: string;
          creado_por?: string | null;
          eliminado_en?: string | null;
        };
        Relationships: [];
      };
      plazos_pago: {
        Row: {
          id: string;
          organizacion_id: string;
          nombre: string;
          vencimientos: Json;
          por_defecto: boolean;
          activo: boolean;
          creado_en: string;
          actualizado_en: string;
          creado_por: string | null;
          eliminado_en: string | null;
        };
        Insert: {
          id?: string;
          organizacion_id: string;
          nombre: string;
          vencimientos?: Json;
          por_defecto?: boolean;
          activo?: boolean;
          creado_en?: string;
          actualizado_en?: string;
          creado_por?: string | null;
          eliminado_en?: string | null;
        };
        Update: {
          id?: string;
          organizacion_id?: string;
          nombre?: string;
          vencimientos?: Json;
          por_defecto?: boolean;
          activo?: boolean;
          creado_en?: string;
          actualizado_en?: string;
          creado_por?: string | null;
          eliminado_en?: string | null;
        };
        Relationships: [];
      };
      auditoria: {
        Row: {
          id: string;
          organizacion_id: string | null;
          tabla: string;
          registro_id: string | null;
          accion: string;
          datos_antes: Json | null;
          datos_despues: Json | null;
          usuario_id: string | null;
          creado_en: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      clientes: {
        Row: {
          id: string;
          organizacion_id: string;
          codigo: string | null;
          nombre: string;
          nombre_comercial: string | null;
          nif: string | null;
          tipo: Database["public"]["Enums"]["tipo_cliente"];
          email: string | null;
          telefono: string | null;
          web: string | null;
          origen: string | null;
          estado: Database["public"]["Enums"]["estado_cliente"];
          comercial_id: string | null;
          notas: string | null;
          creado_en: string;
          actualizado_en: string;
          creado_por: string | null;
          eliminado_en: string | null;
        };
        Insert: {
          id?: string;
          organizacion_id: string;
          codigo?: string | null;
          nombre: string;
          nombre_comercial?: string | null;
          nif?: string | null;
          tipo?: Database["public"]["Enums"]["tipo_cliente"];
          email?: string | null;
          telefono?: string | null;
          web?: string | null;
          origen?: string | null;
          estado?: Database["public"]["Enums"]["estado_cliente"];
          comercial_id?: string | null;
          notas?: string | null;
          creado_en?: string;
          actualizado_en?: string;
          creado_por?: string | null;
          eliminado_en?: string | null;
        };
        Update: {
          id?: string;
          organizacion_id?: string;
          codigo?: string | null;
          nombre?: string;
          nombre_comercial?: string | null;
          nif?: string | null;
          tipo?: Database["public"]["Enums"]["tipo_cliente"];
          email?: string | null;
          telefono?: string | null;
          web?: string | null;
          origen?: string | null;
          estado?: Database["public"]["Enums"]["estado_cliente"];
          comercial_id?: string | null;
          notas?: string | null;
          creado_en?: string;
          actualizado_en?: string;
          creado_por?: string | null;
          eliminado_en?: string | null;
        };
        Relationships: [];
      };
      clientes_contactos: {
        Row: {
          id: string;
          organizacion_id: string;
          cliente_id: string;
          nombre: string;
          cargo: string | null;
          email: string | null;
          telefono: string | null;
          es_principal: boolean;
          creado_en: string;
          actualizado_en: string;
          creado_por: string | null;
          eliminado_en: string | null;
        };
        Insert: {
          id?: string;
          organizacion_id: string;
          cliente_id: string;
          nombre: string;
          cargo?: string | null;
          email?: string | null;
          telefono?: string | null;
          es_principal?: boolean;
          creado_en?: string;
          actualizado_en?: string;
          creado_por?: string | null;
          eliminado_en?: string | null;
        };
        Update: {
          id?: string;
          organizacion_id?: string;
          cliente_id?: string;
          nombre?: string;
          cargo?: string | null;
          email?: string | null;
          telefono?: string | null;
          es_principal?: boolean;
          creado_en?: string;
          actualizado_en?: string;
          creado_por?: string | null;
          eliminado_en?: string | null;
        };
        Relationships: [];
      };
      clientes_direcciones: {
        Row: {
          id: string;
          organizacion_id: string;
          cliente_id: string;
          tipo: Database["public"]["Enums"]["tipo_direccion"];
          etiqueta: string | null;
          direccion: string;
          codigo_postal: string | null;
          ciudad: string | null;
          provincia: string | null;
          pais: string;
          es_principal: boolean;
          creado_en: string;
          actualizado_en: string;
          creado_por: string | null;
          eliminado_en: string | null;
        };
        Insert: {
          id?: string;
          organizacion_id: string;
          cliente_id: string;
          tipo?: Database["public"]["Enums"]["tipo_direccion"];
          etiqueta?: string | null;
          direccion: string;
          codigo_postal?: string | null;
          ciudad?: string | null;
          provincia?: string | null;
          pais?: string;
          es_principal?: boolean;
          creado_en?: string;
          actualizado_en?: string;
          creado_por?: string | null;
          eliminado_en?: string | null;
        };
        Update: {
          id?: string;
          organizacion_id?: string;
          cliente_id?: string;
          tipo?: Database["public"]["Enums"]["tipo_direccion"];
          etiqueta?: string | null;
          direccion?: string;
          codigo_postal?: string | null;
          ciudad?: string | null;
          provincia?: string | null;
          pais?: string;
          es_principal?: boolean;
          creado_en?: string;
          actualizado_en?: string;
          creado_por?: string | null;
          eliminado_en?: string | null;
        };
        Relationships: [];
      };
      clientes_condiciones: {
        Row: {
          id: string;
          organizacion_id: string;
          cliente_id: string;
          forma_pago_id: string | null;
          plazo_pago_id: string | null;
          tarifa_id: string | null;
          descuento_pct: number;
          regimen_fiscal: Database["public"]["Enums"]["regimen_fiscal_cliente"];
          aplica_irpf: boolean;
          irpf_id: string | null;
          iban: string | null;
          mandato_sepa: string | null;
          creado_en: string;
          actualizado_en: string;
          creado_por: string | null;
          eliminado_en: string | null;
        };
        Insert: {
          id?: string;
          organizacion_id: string;
          cliente_id: string;
          forma_pago_id?: string | null;
          plazo_pago_id?: string | null;
          tarifa_id?: string | null;
          descuento_pct?: number;
          regimen_fiscal?: Database["public"]["Enums"]["regimen_fiscal_cliente"];
          aplica_irpf?: boolean;
          irpf_id?: string | null;
          iban?: string | null;
          mandato_sepa?: string | null;
          creado_en?: string;
          actualizado_en?: string;
          creado_por?: string | null;
          eliminado_en?: string | null;
        };
        Update: {
          id?: string;
          organizacion_id?: string;
          cliente_id?: string;
          forma_pago_id?: string | null;
          plazo_pago_id?: string | null;
          tarifa_id?: string | null;
          descuento_pct?: number;
          regimen_fiscal?: Database["public"]["Enums"]["regimen_fiscal_cliente"];
          aplica_irpf?: boolean;
          irpf_id?: string | null;
          iban?: string | null;
          mandato_sepa?: string | null;
          creado_en?: string;
          actualizado_en?: string;
          creado_por?: string | null;
          eliminado_en?: string | null;
        };
        Relationships: [];
      };
      proveedores: {
        Row: {
          id: string;
          organizacion_id: string;
          nombre: string;
          nif: string | null;
          email: string | null;
          telefono: string | null;
          divisa: string;
          plazo_entrega_dias: number | null;
          activo: boolean;
          notas: string | null;
          creado_en: string;
          actualizado_en: string;
          creado_por: string | null;
          eliminado_en: string | null;
        };
        Insert: {
          id?: string;
          organizacion_id: string;
          nombre: string;
          nif?: string | null;
          email?: string | null;
          telefono?: string | null;
          divisa?: string;
          plazo_entrega_dias?: number | null;
          activo?: boolean;
          notas?: string | null;
          creado_en?: string;
          actualizado_en?: string;
          creado_por?: string | null;
          eliminado_en?: string | null;
        };
        Update: {
          id?: string;
          organizacion_id?: string;
          nombre?: string;
          nif?: string | null;
          email?: string | null;
          telefono?: string | null;
          divisa?: string;
          plazo_entrega_dias?: number | null;
          activo?: boolean;
          notas?: string | null;
          creado_en?: string;
          actualizado_en?: string;
          creado_por?: string | null;
          eliminado_en?: string | null;
        };
        Relationships: [];
      };
      categorias: {
        Row: {
          id: string;
          organizacion_id: string;
          padre_id: string | null;
          nombre: string;
          slug: string;
          orden: number;
          creado_en: string;
          actualizado_en: string;
          creado_por: string | null;
          eliminado_en: string | null;
        };
        Insert: {
          id?: string;
          organizacion_id: string;
          padre_id?: string | null;
          nombre: string;
          slug: string;
          orden?: number;
          creado_en?: string;
          actualizado_en?: string;
          creado_por?: string | null;
          eliminado_en?: string | null;
        };
        Update: {
          id?: string;
          organizacion_id?: string;
          padre_id?: string | null;
          nombre?: string;
          slug?: string;
          orden?: number;
          creado_en?: string;
          actualizado_en?: string;
          creado_por?: string | null;
          eliminado_en?: string | null;
        };
        Relationships: [];
      };
      tarifas: {
        Row: {
          id: string;
          organizacion_id: string;
          nombre: string;
          descripcion: string | null;
          es_general: boolean;
          activa: boolean;
          creado_en: string;
          actualizado_en: string;
          creado_por: string | null;
          eliminado_en: string | null;
        };
        Insert: {
          id?: string;
          organizacion_id: string;
          nombre: string;
          descripcion?: string | null;
          es_general?: boolean;
          activa?: boolean;
          creado_en?: string;
          actualizado_en?: string;
          creado_por?: string | null;
          eliminado_en?: string | null;
        };
        Update: {
          id?: string;
          organizacion_id?: string;
          nombre?: string;
          descripcion?: string | null;
          es_general?: boolean;
          activa?: boolean;
          creado_en?: string;
          actualizado_en?: string;
          creado_por?: string | null;
          eliminado_en?: string | null;
        };
        Relationships: [];
      };
      tarifas_lineas: {
        Row: {
          id: string;
          organizacion_id: string;
          tarifa_id: string;
          articulo_id: string;
          variante_id: string | null;
          cantidad_minima: number;
          precio: number;
          descuento_pct: number;
          creado_en: string;
          actualizado_en: string;
          creado_por: string | null;
          eliminado_en: string | null;
        };
        Insert: {
          id?: string;
          organizacion_id: string;
          tarifa_id: string;
          articulo_id: string;
          variante_id?: string | null;
          cantidad_minima?: number;
          precio: number;
          descuento_pct?: number;
          creado_en?: string;
          actualizado_en?: string;
          creado_por?: string | null;
          eliminado_en?: string | null;
        };
        Update: {
          id?: string;
          organizacion_id?: string;
          tarifa_id?: string;
          articulo_id?: string;
          variante_id?: string | null;
          cantidad_minima?: number;
          precio?: number;
          descuento_pct?: number;
          creado_en?: string;
          actualizado_en?: string;
          creado_por?: string | null;
          eliminado_en?: string | null;
        };
        Relationships: [];
      };
      articulos: {
        Row: {
          id: string;
          organizacion_id: string;
          referencia: string;
          nombre: string;
          descripcion: string | null;
          tipo: Database["public"]["Enums"]["tipo_articulo"];
          categoria_id: string | null;
          unidad: string;
          precio_venta: number;
          iva_id: string | null;
          controla_stock: boolean;
          traza: Database["public"]["Enums"]["tipo_traza"];
          stock_minimo: number;
          activo: boolean;
          creado_en: string;
          actualizado_en: string;
          creado_por: string | null;
          eliminado_en: string | null;
        };
        Insert: {
          id?: string;
          organizacion_id: string;
          referencia: string;
          nombre: string;
          descripcion?: string | null;
          tipo?: Database["public"]["Enums"]["tipo_articulo"];
          categoria_id?: string | null;
          unidad?: string;
          precio_venta?: number;
          iva_id?: string | null;
          controla_stock?: boolean;
          traza?: Database["public"]["Enums"]["tipo_traza"];
          stock_minimo?: number;
          activo?: boolean;
          creado_en?: string;
          actualizado_en?: string;
          creado_por?: string | null;
          eliminado_en?: string | null;
        };
        Update: {
          id?: string;
          organizacion_id?: string;
          referencia?: string;
          nombre?: string;
          descripcion?: string | null;
          tipo?: Database["public"]["Enums"]["tipo_articulo"];
          categoria_id?: string | null;
          unidad?: string;
          precio_venta?: number;
          iva_id?: string | null;
          controla_stock?: boolean;
          traza?: Database["public"]["Enums"]["tipo_traza"];
          stock_minimo?: number;
          activo?: boolean;
          creado_en?: string;
          actualizado_en?: string;
          creado_por?: string | null;
          eliminado_en?: string | null;
        };
        Relationships: [];
      };
      articulos_variantes: {
        Row: {
          id: string;
          organizacion_id: string;
          articulo_id: string;
          sku: string;
          nombre: string;
          codigo_barras: string | null;
          atributos: Json;
          precio_venta: number | null;
          activo: boolean;
          creado_en: string;
          actualizado_en: string;
          creado_por: string | null;
          eliminado_en: string | null;
        };
        Insert: {
          id?: string;
          organizacion_id: string;
          articulo_id: string;
          sku: string;
          nombre: string;
          codigo_barras?: string | null;
          atributos?: Json;
          precio_venta?: number | null;
          activo?: boolean;
          creado_en?: string;
          actualizado_en?: string;
          creado_por?: string | null;
          eliminado_en?: string | null;
        };
        Update: {
          id?: string;
          organizacion_id?: string;
          articulo_id?: string;
          sku?: string;
          nombre?: string;
          codigo_barras?: string | null;
          atributos?: Json;
          precio_venta?: number | null;
          activo?: boolean;
          creado_en?: string;
          actualizado_en?: string;
          creado_por?: string | null;
          eliminado_en?: string | null;
        };
        Relationships: [];
      };
      articulos_costes: {
        Row: {
          id: string;
          organizacion_id: string;
          articulo_id: string;
          variante_id: string | null;
          coste_compra: number;
          coste_escandallo: number | null;
          coste_medio: number | null;
          creado_en: string;
          actualizado_en: string;
          creado_por: string | null;
          eliminado_en: string | null;
        };
        Insert: {
          id?: string;
          organizacion_id: string;
          articulo_id: string;
          variante_id?: string | null;
          coste_compra?: number;
          coste_escandallo?: number | null;
          coste_medio?: number | null;
          creado_en?: string;
          actualizado_en?: string;
          creado_por?: string | null;
          eliminado_en?: string | null;
        };
        Update: {
          id?: string;
          organizacion_id?: string;
          articulo_id?: string;
          variante_id?: string | null;
          coste_compra?: number;
          coste_escandallo?: number | null;
          coste_medio?: number | null;
          creado_en?: string;
          actualizado_en?: string;
          creado_por?: string | null;
          eliminado_en?: string | null;
        };
        Relationships: [];
      };
      articulos_proveedores: {
        Row: {
          id: string;
          organizacion_id: string;
          articulo_id: string;
          variante_id: string | null;
          proveedor_id: string;
          referencia_proveedor: string | null;
          coste: number;
          plazo_entrega_dias: number | null;
          cantidad_minima: number;
          es_habitual: boolean;
          creado_en: string;
          actualizado_en: string;
          creado_por: string | null;
          eliminado_en: string | null;
        };
        Insert: {
          id?: string;
          organizacion_id: string;
          articulo_id: string;
          variante_id?: string | null;
          proveedor_id: string;
          referencia_proveedor?: string | null;
          coste?: number;
          plazo_entrega_dias?: number | null;
          cantidad_minima?: number;
          es_habitual?: boolean;
          creado_en?: string;
          actualizado_en?: string;
          creado_por?: string | null;
          eliminado_en?: string | null;
        };
        Update: {
          id?: string;
          organizacion_id?: string;
          articulo_id?: string;
          variante_id?: string | null;
          proveedor_id?: string;
          referencia_proveedor?: string | null;
          coste?: number;
          plazo_entrega_dias?: number | null;
          cantidad_minima?: number;
          es_habitual?: boolean;
          creado_en?: string;
          actualizado_en?: string;
          creado_por?: string | null;
          eliminado_en?: string | null;
        };
        Relationships: [];
      };
      escandallos: {
        Row: {
          id: string;
          organizacion_id: string;
          articulo_id: string;
          variante_id: string | null;
          version: number;
          estado: Database["public"]["Enums"]["estado_escandallo"];
          cantidad_base: number;
          coste_indirecto: number;
          notas: string | null;
          vigente_desde: string | null;
          creado_en: string;
          actualizado_en: string;
          creado_por: string | null;
          eliminado_en: string | null;
        };
        Insert: {
          id?: string;
          organizacion_id: string;
          articulo_id: string;
          variante_id?: string | null;
          version?: number;
          estado?: Database["public"]["Enums"]["estado_escandallo"];
          cantidad_base?: number;
          coste_indirecto?: number;
          notas?: string | null;
          vigente_desde?: string | null;
          creado_en?: string;
          actualizado_en?: string;
          creado_por?: string | null;
          eliminado_en?: string | null;
        };
        Update: {
          id?: string;
          organizacion_id?: string;
          articulo_id?: string;
          variante_id?: string | null;
          version?: number;
          estado?: Database["public"]["Enums"]["estado_escandallo"];
          cantidad_base?: number;
          coste_indirecto?: number;
          notas?: string | null;
          vigente_desde?: string | null;
          creado_en?: string;
          actualizado_en?: string;
          creado_por?: string | null;
          eliminado_en?: string | null;
        };
        Relationships: [];
      };
      escandallo_lineas: {
        Row: {
          id: string;
          organizacion_id: string;
          escandallo_id: string;
          componente_articulo_id: string;
          componente_variante_id: string | null;
          cantidad: number;
          unidad: string;
          merma_pct: number;
          opcional: boolean;
          aplica_variantes: string[];
          orden: number;
          creado_en: string;
          actualizado_en: string;
          creado_por: string | null;
          eliminado_en: string | null;
        };
        Insert: {
          id?: string;
          organizacion_id: string;
          escandallo_id: string;
          componente_articulo_id: string;
          componente_variante_id?: string | null;
          cantidad: number;
          unidad?: string;
          merma_pct?: number;
          opcional?: boolean;
          aplica_variantes?: string[];
          orden?: number;
          creado_en?: string;
          actualizado_en?: string;
          creado_por?: string | null;
          eliminado_en?: string | null;
        };
        Update: {
          id?: string;
          organizacion_id?: string;
          escandallo_id?: string;
          componente_articulo_id?: string;
          componente_variante_id?: string | null;
          cantidad?: number;
          unidad?: string;
          merma_pct?: number;
          opcional?: boolean;
          aplica_variantes?: string[];
          orden?: number;
          creado_en?: string;
          actualizado_en?: string;
          creado_por?: string | null;
          eliminado_en?: string | null;
        };
        Relationships: [];
      };
      escandallo_operaciones: {
        Row: {
          id: string;
          organizacion_id: string;
          escandallo_id: string;
          nombre: string;
          tiempo_minutos: number;
          coste_hora: number;
          orden: number;
          creado_en: string;
          actualizado_en: string;
          creado_por: string | null;
          eliminado_en: string | null;
        };
        Insert: {
          id?: string;
          organizacion_id: string;
          escandallo_id: string;
          nombre: string;
          tiempo_minutos?: number;
          coste_hora?: number;
          orden?: number;
          creado_en?: string;
          actualizado_en?: string;
          creado_por?: string | null;
          eliminado_en?: string | null;
        };
        Update: {
          id?: string;
          organizacion_id?: string;
          escandallo_id?: string;
          nombre?: string;
          tiempo_minutos?: number;
          coste_hora?: number;
          orden?: number;
          creado_en?: string;
          actualizado_en?: string;
          creado_por?: string | null;
          eliminado_en?: string | null;
        };
        Relationships: [];
      };
      escandallo_costes_historico: {
        Row: {
          id: string;
          organizacion_id: string;
          escandallo_id: string;
          coste_materiales: number;
          coste_operaciones: number;
          coste_indirecto: number;
          coste_unitario: number;
          creado_en: string;
          creado_por: string | null;
        };
        Insert: {
          id?: string;
          organizacion_id: string;
          escandallo_id: string;
          coste_materiales: number;
          coste_operaciones?: number;
          coste_indirecto?: number;
          coste_unitario: number;
          creado_en?: string;
          creado_por?: string | null;
        };
        Update: never;
        Relationships: [];
      };
      notas: {
        Row: {
          id: string;
          organizacion_id: string;
          entidad_tipo: string;
          entidad_id: string;
          contenido: string;
          creado_en: string;
          actualizado_en: string;
          creado_por: string | null;
          eliminado_en: string | null;
        };
        Insert: {
          id?: string;
          organizacion_id: string;
          entidad_tipo: string;
          entidad_id: string;
          contenido: string;
          creado_en?: string;
          actualizado_en?: string;
          creado_por?: string | null;
          eliminado_en?: string | null;
        };
        Update: {
          contenido?: string;
          eliminado_en?: string | null;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      fn_calcular_coste_escandallo: {
        Args: { p_escandallo_id: string };
        Returns: {
          coste_materiales: number;
          coste_operaciones: number;
          coste_indirecto: number;
          coste_unitario: number;
        }[];
      };
      fn_crear_organizacion: {
        Args: { p_nombre: string; p_nif?: string | null; p_owner?: string | null };
        Returns: string;
      };
      fn_donde_se_usa: {
        Args: { p_articulo_id: string };
        Returns: {
          escandallo_id: string;
          articulo_padre_id: string;
          referencia_padre: string;
          nombre_padre: string;
          version: number;
          estado: Database["public"]["Enums"]["estado_escandallo"];
          cantidad: number;
          merma_pct: number;
        }[];
      };
      fn_es_miembro: {
        Args: { p_org: string };
        Returns: boolean;
      };
      fn_explotar_escandallo: {
        Args: {
          p_escandallo_id: string;
          p_cantidad?: number;
          p_variante_id?: string | null;
        };
        Returns: {
          nivel: number;
          componente_articulo_id: string;
          componente_variante_id: string | null;
          referencia: string;
          nombre: string;
          tipo: Database["public"]["Enums"]["tipo_articulo"];
          unidad: string;
          cantidad_neta: number;
          cantidad_con_merma: number;
          es_hoja: boolean;
        }[];
      };
      fn_nueva_version_escandallo: {
        Args: { p_escandallo_id: string };
        Returns: string;
      };
      fn_puede_emisor: {
        Args: { p_emisor: string };
        Returns: boolean;
      };
      fn_reservar_numero: {
        Args: { p_serie_id: string };
        Returns: { numero: number; codigo_formateado: string }[];
      };
      fn_tiene_permiso: {
        Args: { p_org: string; p_modulo: string; p_accion: string };
        Returns: boolean;
      };
    };
    Enums: {
      estado_cliente: "potencial" | "activo" | "inactivo";
      estado_escandallo: "borrador" | "vigente" | "obsoleto";
      estado_miembro: "invitado" | "activo" | "desactivado";
      regimen_emisor: "autonomo" | "sociedad";
      regimen_fiscal_cliente:
        | "iva_general"
        | "recargo_equivalencia"
        | "exento"
        | "intracomunitario"
        | "exportacion";
      tipo_articulo: "compraventa" | "ensamblado" | "componente" | "servicio";
      tipo_cliente: "empresa" | "particular";
      tipo_direccion: "facturacion" | "entrega" | "ambas";
      tipo_documento_serie:
        | "presupuesto"
        | "pedido"
        | "albaran"
        | "factura"
        | "rectificativa"
        | "simplificada"
        | "pedido_compra"
        | "orden_fabricacion";
      tipo_forma_pago:
        | "transferencia"
        | "tarjeta"
        | "domiciliacion"
        | "efectivo"
        | "pasarela"
        | "otro";
      tipo_impuesto: "iva" | "recargo" | "irpf";
      tipo_traza: "ninguna" | "lote" | "serie";
    };
    CompositeTypes: Record<string, never>;
  };
};

export type Tables<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Row"];
export type TablesInsert<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Insert"];
export type TablesUpdate<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Update"];
export type Enums<T extends keyof Database["public"]["Enums"]> =
  Database["public"]["Enums"][T];
