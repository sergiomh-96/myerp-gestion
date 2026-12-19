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
          clausulas_documentos: Json;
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
          clausulas_documentos?: Json;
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
          clausulas_documentos?: Json;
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
          sector: Database["public"]["Enums"]["sector_cliente"] | null;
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
          sector?: Database["public"]["Enums"]["sector_cliente"] | null;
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
          sector?: Database["public"]["Enums"]["sector_cliente"] | null;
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
          direccion: string | null;
          codigo_postal: string | null;
          ciudad: string | null;
          provincia: string | null;
          pais: string;
          web: string | null;
          divisa: string;
          plazo_entrega_dias: number | null;
          regimen_fiscal: string;
          descuento_pct: number;
          aplica_irpf: boolean;
          irpf_pct: number;
          iban: string | null;
          tipos_pago_aceptados: string[];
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
          direccion?: string | null;
          codigo_postal?: string | null;
          ciudad?: string | null;
          provincia?: string | null;
          pais?: string;
          web?: string | null;
          divisa?: string;
          plazo_entrega_dias?: number | null;
          regimen_fiscal?: string;
          descuento_pct?: number;
          aplica_irpf?: boolean;
          irpf_pct?: number;
          iban?: string | null;
          tipos_pago_aceptados?: string[];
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
          direccion?: string | null;
          codigo_postal?: string | null;
          ciudad?: string | null;
          provincia?: string | null;
          pais?: string;
          web?: string | null;
          divisa?: string;
          plazo_entrega_dias?: number | null;
          regimen_fiscal?: string;
          descuento_pct?: number;
          aplica_irpf?: boolean;
          irpf_pct?: number;
          iban?: string | null;
          tipos_pago_aceptados?: string[];
          activo?: boolean;
          notas?: string | null;
          creado_en?: string;
          actualizado_en?: string;
          creado_por?: string | null;
          eliminado_en?: string | null;
        };
        Relationships: [];
      };
      proveedores_contactos: {
        Row: {
          id: string;
          organizacion_id: string;
          proveedor_id: string;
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
          proveedor_id: string;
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
          nombre?: string;
          cargo?: string | null;
          email?: string | null;
          telefono?: string | null;
          es_principal?: boolean;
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
          referencia_proveedor: string | null;
          nombre: string;
          descripcion: string | null;
          tipo: Database["public"]["Enums"]["tipo_articulo"];
          uso_comercial: "compra" | "venta" | "ambos";
          categoria_id: string | null;
          unidad: string;
          precio_venta: number;
          iva_id: string | null;
          controla_stock: boolean;
          traza: Database["public"]["Enums"]["tipo_traza"];
          stock_minimo: number;
          largo_cm: number | null;
          ancho_cm: number | null;
          alto_cm: number | null;
          peso_kg: number | null;
          imagen_path: string | null;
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
          referencia_proveedor?: string | null;
          nombre: string;
          descripcion?: string | null;
          tipo?: Database["public"]["Enums"]["tipo_articulo"];
          uso_comercial?: "compra" | "venta" | "ambos";
          categoria_id?: string | null;
          unidad?: string;
          precio_venta?: number;
          iva_id?: string | null;
          controla_stock?: boolean;
          traza?: Database["public"]["Enums"]["tipo_traza"];
          stock_minimo?: number;
          largo_cm?: number | null;
          ancho_cm?: number | null;
          alto_cm?: number | null;
          peso_kg?: number | null;
          imagen_path?: string | null;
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
          referencia_proveedor?: string | null;
          nombre?: string;
          descripcion?: string | null;
          tipo?: Database["public"]["Enums"]["tipo_articulo"];
          uso_comercial?: "compra" | "venta" | "ambos";
          categoria_id?: string | null;
          unidad?: string;
          precio_venta?: number;
          iva_id?: string | null;
          controla_stock?: boolean;
          traza?: Database["public"]["Enums"]["tipo_traza"];
          stock_minimo?: number;
          largo_cm?: number | null;
          ancho_cm?: number | null;
          alto_cm?: number | null;
          peso_kg?: number | null;
          imagen_path?: string | null;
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
          coste_envio: number;
          enlace: string | null;
          observaciones: string | null;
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
          coste_envio?: number;
          enlace?: string | null;
          observaciones?: string | null;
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
          coste_envio?: number;
          enlace?: string | null;
          observaciones?: string | null;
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
      documentos_venta: {
        Row: {
          id: string;
          organizacion_id: string;
          emisor_id: string;
          cliente_id: string | null;
          tipo: Database["public"]["Enums"]["tipo_documento_venta"];
          serie_id: string | null;
          numero: number | null;
          codigo_formateado: string | null;
          estado: Database["public"]["Enums"]["estado_documento_venta"];
          fecha_emision: string;
          fecha_validez: string | null;
          divisa: string;
          forma_pago_id: string | null;
          plazo_pago_id: string | null;
          regimen_fiscal: Database["public"]["Enums"]["regimen_fiscal_cliente"];
          aplica_irpf: boolean;
          irpf_pct: number;
          observaciones: string | null;
          notas_internas: string | null;
          presupuesto_raiz_id: string | null;
          version: number;
          documento_origen_id: string | null;
          factura_rectificada_id: string | null;
          motivo_rectificacion: string | null;
          snapshot_emisor: Json | null;
          snapshot_cliente: Json | null;
          pdf_path: string | null;
          subtotal_bruto: number;
          total_descuento: number;
          base_imponible: number;
          total_iva: number;
          total_recargo: number;
          total_irpf: number;
          total: number;
          creado_en: string;
          actualizado_en: string;
          creado_por: string | null;
          eliminado_en: string | null;
        };
        Insert: {
          id?: string;
          organizacion_id: string;
          emisor_id: string;
          cliente_id?: string | null;
          tipo: Database["public"]["Enums"]["tipo_documento_venta"];
          serie_id?: string | null;
          numero?: number | null;
          codigo_formateado?: string | null;
          estado?: Database["public"]["Enums"]["estado_documento_venta"];
          fecha_emision?: string;
          fecha_validez?: string | null;
          divisa?: string;
          forma_pago_id?: string | null;
          plazo_pago_id?: string | null;
          regimen_fiscal?: Database["public"]["Enums"]["regimen_fiscal_cliente"];
          aplica_irpf?: boolean;
          irpf_pct?: number;
          observaciones?: string | null;
          notas_internas?: string | null;
          presupuesto_raiz_id?: string | null;
          version?: number;
          documento_origen_id?: string | null;
          factura_rectificada_id?: string | null;
          motivo_rectificacion?: string | null;
          snapshot_emisor?: Json | null;
          snapshot_cliente?: Json | null;
          pdf_path?: string | null;
          subtotal_bruto?: number;
          total_descuento?: number;
          base_imponible?: number;
          total_iva?: number;
          total_recargo?: number;
          total_irpf?: number;
          total?: number;
          creado_en?: string;
          actualizado_en?: string;
          creado_por?: string | null;
          eliminado_en?: string | null;
        };
        Update: {
          cliente_id?: string | null;
          serie_id?: string | null;
          estado?: Database["public"]["Enums"]["estado_documento_venta"];
          fecha_emision?: string;
          fecha_validez?: string | null;
          forma_pago_id?: string | null;
          plazo_pago_id?: string | null;
          regimen_fiscal?: Database["public"]["Enums"]["regimen_fiscal_cliente"];
          aplica_irpf?: boolean;
          irpf_pct?: number;
          observaciones?: string | null;
          notas_internas?: string | null;
          pdf_path?: string | null;
          eliminado_en?: string | null;
        };
        Relationships: [];
      };
      documento_lineas: {
        Row: {
          id: string;
          organizacion_id: string;
          documento_id: string;
          partida_id: string | null;
          articulo_id: string | null;
          referencia: string | null;
          variante_id: string | null;
          descripcion: string;
          es_texto: boolean;
          es_opcional: boolean;
          cantidad: number;
          unidad: string;
          precio_unitario: number;
          descuento_pct: number;
          iva_pct: number;
          recargo_pct: number;
          base_linea: number;
          cuota_iva: number;
          cuota_recargo: number;
          total_linea: number;
          orden: number;
          creado_en: string;
          actualizado_en: string;
          creado_por: string | null;
          eliminado_en: string | null;
        };
        Insert: {
          id?: string;
          organizacion_id: string;
          documento_id: string;
          partida_id?: string | null;
          articulo_id?: string | null;
          referencia?: string | null;
          variante_id?: string | null;
          descripcion: string;
          es_texto?: boolean;
          es_opcional?: boolean;
          cantidad?: number;
          unidad?: string;
          precio_unitario?: number;
          descuento_pct?: number;
          iva_pct?: number;
          recargo_pct?: number;
          orden?: number;
        };
        Update: {
          articulo_id?: string | null;
          referencia?: string | null;
          descripcion?: string;
          es_texto?: boolean;
          es_opcional?: boolean;
          cantidad?: number;
          unidad?: string;
          precio_unitario?: number;
          descuento_pct?: number;
          iva_pct?: number;
          recargo_pct?: number;
          orden?: number;
          eliminado_en?: string | null;
        };
        Relationships: [];
      };
      documento_impuestos: {
        Row: {
          id: string;
          organizacion_id: string;
          documento_id: string;
          iva_pct: number;
          recargo_pct: number;
          base_imponible: number;
          cuota_iva: number;
          cuota_recargo: number;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      registros_facturacion: {
        Row: {
          id: string;
          organizacion_id: string;
          emisor_id: string;
          documento_id: string;
          secuencia: number;
          codigo_factura: string;
          fecha_emision: string;
          total_factura: number;
          hash_anterior: string | null;
          hash_actual: string;
          qr_payload: string;
          fecha_hora_generacion: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      cuentas_bancarias: {
        Row: {
          id: string;
          organizacion_id: string;
          emisor_id: string;
          nombre: string;
          iban: string;
          saldo_inicial: number;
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
          nombre: string;
          iban: string;
          saldo_inicial?: number;
          activa?: boolean;
        };
        Update: {
          nombre?: string;
          iban?: string;
          saldo_inicial?: number;
          activa?: boolean;
          eliminado_en?: string | null;
        };
        Relationships: [];
      };
      gastos: {
        Row: {
          id: string;
          organizacion_id: string;
          emisor_id: string;
          proveedor_id: string | null;
          proveedor_nombre: string;
          proveedor_nif: string | null;
          categoria: string;
          numero_factura: string | null;
          fecha: string;
          base_imponible: number;
          iva_pct: number;
          cuota_iva: number;
          irpf_pct: number;
          cuota_irpf: number;
          total: number;
          iva_deducible: boolean;
          estado: string;
          archivo_path: string | null;
          notas: string | null;
          creado_en: string;
          actualizado_en: string;
          creado_por: string | null;
          eliminado_en: string | null;
        };
        Insert: {
          id?: string;
          organizacion_id: string;
          emisor_id: string;
          proveedor_id?: string | null;
          proveedor_nombre: string;
          proveedor_nif?: string | null;
          categoria?: string;
          numero_factura?: string | null;
          fecha?: string;
          base_imponible: number;
          iva_pct?: number;
          cuota_iva: number;
          irpf_pct?: number;
          cuota_irpf?: number;
          total: number;
          iva_deducible?: boolean;
          estado?: string;
          notas?: string | null;
        };
        Update: {
          estado?: string;
          notas?: string | null;
          eliminado_en?: string | null;
        };
        Relationships: [];
      };
      vencimientos: {
        Row: {
          id: string;
          organizacion_id: string;
          emisor_id: string;
          tipo: Database["public"]["Enums"]["tipo_vencimiento"];
          documento_venta_id: string | null;
          gasto_id: string | null;
          cliente_id: string | null;
          concepto: string;
          fecha_vencimiento: string;
          importe: number;
          importe_pagado: number;
          estado: Database["public"]["Enums"]["estado_vencimiento"];
          creado_en: string;
          actualizado_en: string;
          creado_por: string | null;
          eliminado_en: string | null;
        };
        Insert: {
          id?: string;
          organizacion_id: string;
          emisor_id: string;
          tipo?: Database["public"]["Enums"]["tipo_vencimiento"];
          documento_venta_id?: string | null;
          gasto_id?: string | null;
          cliente_id?: string | null;
          concepto: string;
          fecha_vencimiento: string;
          importe: number;
        };
        Update: {
          estado?: Database["public"]["Enums"]["estado_vencimiento"];
          eliminado_en?: string | null;
        };
        Relationships: [];
      };
      cobros_pagos: {
        Row: {
          id: string;
          organizacion_id: string;
          emisor_id: string;
          vencimiento_id: string;
          cuenta_bancaria_id: string | null;
          forma_pago_id: string | null;
          tipo: Database["public"]["Enums"]["tipo_vencimiento"];
          fecha: string;
          importe: number;
          referencia: string | null;
          notas: string | null;
          creado_en: string;
          creado_por: string | null;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      almacenes: {
        Row: {
          id: string;
          organizacion_id: string;
          codigo: string;
          nombre: string;
          tipo: Database["public"]["Enums"]["tipo_almacen"];
          direccion: string | null;
          activo: boolean;
          creado_en: string;
          actualizado_en: string;
          creado_por: string | null;
          eliminado_en: string | null;
        };
        Insert: {
          id?: string;
          organizacion_id: string;
          codigo: string;
          nombre: string;
          tipo?: Database["public"]["Enums"]["tipo_almacen"];
          direccion?: string | null;
          activo?: boolean;
        };
        Update: {
          nombre?: string;
          tipo?: Database["public"]["Enums"]["tipo_almacen"];
          direccion?: string | null;
          activo?: boolean;
          eliminado_en?: string | null;
        };
        Relationships: [];
      };
      lotes: {
        Row: {
          id: string;
          organizacion_id: string;
          articulo_id: string;
          variante_id: string | null;
          codigo: string;
          proveedor_id: string | null;
          fecha_recepcion: string;
          fecha_caducidad: string | null;
          notas: string | null;
          creado_en: string;
          creado_por: string | null;
        };
        Insert: {
          id?: string;
          organizacion_id: string;
          articulo_id: string;
          variante_id?: string | null;
          codigo: string;
          proveedor_id?: string | null;
          fecha_recepcion?: string;
          fecha_caducidad?: string | null;
          notas?: string | null;
        };
        Update: {
          notas?: string | null;
        };
        Relationships: [];
      };
      movimientos_stock: {
        Row: {
          id: string;
          organizacion_id: string;
          articulo_id: string;
          variante_id: string | null;
          almacen_id: string;
          ubicacion_id: string | null;
          lote_id: string | null;
          serie_id: string | null;
          cantidad: number;
          coste_unitario: number;
          tipo: Database["public"]["Enums"]["tipo_movimiento_stock"];
          origen_tipo: string | null;
          origen_id: string | null;
          notas: string | null;
          creado_en: string;
          creado_por: string | null;
        };
        Insert: {
          id?: string;
          organizacion_id: string;
          articulo_id: string;
          variante_id?: string | null;
          almacen_id: string;
          ubicacion_id?: string | null;
          lote_id?: string | null;
          serie_id?: string | null;
          cantidad: number;
          coste_unitario?: number;
          tipo: Database["public"]["Enums"]["tipo_movimiento_stock"];
          origen_tipo?: string | null;
          origen_id?: string | null;
          notas?: string | null;
        };
        Update: never;
        Relationships: [];
      };
      existencias: {
        Row: {
          id: string;
          organizacion_id: string;
          articulo_id: string;
          variante_id: string | null;
          almacen_id: string;
          fisico: number;
          reservado: number;
          disponible: number;
          coste_medio: number;
          actualizado_en: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      ordenes_fabricacion: {
        Row: {
          id: string;
          organizacion_id: string;
          codigo: string;
          articulo_id: string;
          variante_id: string | null;
          escandallo_id: string;
          cantidad: number;
          almacen_origen_id: string;
          almacen_destino_id: string;
          estado: Database["public"]["Enums"]["estado_orden_fabricacion"];
          lote_salida_id: string | null;
          fecha_prevista: string | null;
          fecha_fin: string | null;
          notas: string | null;
          creado_en: string;
          actualizado_en: string;
          creado_por: string | null;
          eliminado_en: string | null;
        };
        Insert: {
          id?: string;
          organizacion_id: string;
          codigo: string;
          articulo_id: string;
          variante_id?: string | null;
          escandallo_id: string;
          cantidad: number;
          almacen_origen_id: string;
          almacen_destino_id: string;
          estado?: Database["public"]["Enums"]["estado_orden_fabricacion"];
          fecha_prevista?: string | null;
          notas?: string | null;
        };
        Update: {
          estado?: Database["public"]["Enums"]["estado_orden_fabricacion"];
          notas?: string | null;
          eliminado_en?: string | null;
        };
        Relationships: [];
      };
      trazabilidad_consumos: {
        Row: {
          id: string;
          organizacion_id: string;
          orden_fabricacion_id: string;
          lote_final_id: string | null;
          serie_final_id: string | null;
          articulo_componente_id: string;
          lote_componente_id: string | null;
          cantidad_consumida: number;
          creado_en: string;
          creado_por: string | null;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      pedidos_compra: {
        Row: {
          id: string;
          organizacion_id: string;
          emisor_id: string;
          proveedor_id: string;
          almacen_destino_id: string;
          codigo: string;
          estado: Database["public"]["Enums"]["estado_pedido_compra"];
          fecha_pedido: string;
          fecha_prevista: string | null;
          base_imponible: number;
          total_iva: number;
          total: number;
          notas: string | null;
          creado_en: string;
          actualizado_en: string;
          creado_por: string | null;
          eliminado_en: string | null;
        };
        Insert: {
          id?: string;
          organizacion_id: string;
          emisor_id: string;
          proveedor_id: string;
          almacen_destino_id: string;
          codigo: string;
          estado?: Database["public"]["Enums"]["estado_pedido_compra"];
          fecha_pedido?: string;
          fecha_prevista?: string | null;
          base_imponible?: number;
          total_iva?: number;
          total?: number;
          notas?: string | null;
        };
        Update: {
          estado?: Database["public"]["Enums"]["estado_pedido_compra"];
          notas?: string | null;
          eliminado_en?: string | null;
        };
        Relationships: [];
      };
      pedidos_compra_lineas: {
        Row: {
          id: string;
          organizacion_id: string;
          pedido_compra_id: string;
          articulo_id: string;
          descripcion: string;
          cantidad_pedida: number;
          cantidad_recibida: number;
          coste_unitario: number;
          iva_pct: number;
          base_linea: number;
          cuota_iva: number;
          creado_en: string;
          actualizado_en: string;
          creado_por: string | null;
          eliminado_en: string | null;
        };
        Insert: {
          id?: string;
          organizacion_id: string;
          pedido_compra_id: string;
          articulo_id: string;
          descripcion: string;
          cantidad_pedida: number;
          coste_unitario?: number;
          iva_pct?: number;
        };
        Update: {
          cantidad_recibida?: number;
          eliminado_en?: string | null;
        };
        Relationships: [];
      };
      integraciones_config: {
        Row: {
          id: string;
          organizacion_id: string;
          proveedor: "shopify" | "meta_ads" | "gmail" | "banca" | "google_sheets";
          emisor_defecto_id: string | null;
          activa: boolean;
          ajustes: Json;
          creado_en: string;
          actualizado_en: string;
          creado_por: string | null;
          eliminado_en: string | null;
        };
        Insert: {
          id?: string;
          organizacion_id: string;
          proveedor: "shopify" | "meta_ads" | "gmail" | "banca" | "google_sheets";
          emisor_defecto_id?: string | null;
          activa?: boolean;
          ajustes?: Json;
        };
        Update: {
          emisor_defecto_id?: string | null;
          activa?: boolean;
          ajustes?: Json;
        };
        Relationships: [];
      };
      leads: {
        Row: {
          id: string;
          organizacion_id: string;
          external_id: string | null;
          first_name: string | null;
          last_name: string | null;
          email: string | null;
          phone_number: string | null;
          city: string | null;
          country: string | null;
          post_code: string | null;
          platform: string | null;
          campaign_id: string | null;
          campaign_name: string | null;
          adset_id: string | null;
          adset_name: string | null;
          ad_id: string | null;
          ad_name: string | null;
          form_id: string | null;
          form_name: string | null;
          is_organic: boolean;
          created_time: string | null;
          lead_status: string | null;
          priority: string | null;
          datos_extra: Json;
          estado: Database["public"]["Enums"]["estado_lead"];
          cliente_id: string | null;
          convertido_en: string | null;
          notas: string | null;
          creado_en: string;
          actualizado_en: string;
          creado_por: string | null;
          eliminado_en: string | null;
        };
        Insert: {
          id?: string;
          organizacion_id: string;
          external_id?: string | null;
          first_name?: string | null;
          last_name?: string | null;
          email?: string | null;
          phone_number?: string | null;
          city?: string | null;
          country?: string | null;
          post_code?: string | null;
          platform?: string | null;
          campaign_id?: string | null;
          campaign_name?: string | null;
          adset_id?: string | null;
          adset_name?: string | null;
          ad_id?: string | null;
          ad_name?: string | null;
          form_id?: string | null;
          form_name?: string | null;
          is_organic?: boolean;
          created_time?: string | null;
          lead_status?: string | null;
          priority?: string | null;
          datos_extra?: Json;
          estado?: Database["public"]["Enums"]["estado_lead"];
          cliente_id?: string | null;
          convertido_en?: string | null;
          notas?: string | null;
          creado_en?: string;
          actualizado_en?: string;
          creado_por?: string | null;
          eliminado_en?: string | null;
        };
        Update: {
          id?: string;
          organizacion_id?: string;
          external_id?: string | null;
          first_name?: string | null;
          last_name?: string | null;
          email?: string | null;
          phone_number?: string | null;
          city?: string | null;
          country?: string | null;
          post_code?: string | null;
          platform?: string | null;
          campaign_id?: string | null;
          campaign_name?: string | null;
          adset_id?: string | null;
          adset_name?: string | null;
          ad_id?: string | null;
          ad_name?: string | null;
          form_id?: string | null;
          form_name?: string | null;
          is_organic?: boolean;
          created_time?: string | null;
          lead_status?: string | null;
          priority?: string | null;
          datos_extra?: Json;
          estado?: Database["public"]["Enums"]["estado_lead"];
          cliente_id?: string | null;
          convertido_en?: string | null;
          notas?: string | null;
          creado_en?: string;
          actualizado_en?: string;
          creado_por?: string | null;
          eliminado_en?: string | null;
        };
        Relationships: [];
      };
      webhook_eventos: {
        Row: {
          id: string;
          organizacion_id: string | null;
          proveedor: string;
          evento_id: string;
          topic: string | null;
          payload: Json;
          estado: "pendiente" | "procesado" | "fallido";
          error_mensaje: string | null;
          procesado_en: string | null;
          creado_en: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      movimientos_bancarios: {
        Row: {
          id: string;
          organizacion_id: string;
          emisor_id: string;
          cuenta_bancaria_id: string;
          fecha: string;
          concepto: string;
          importe: number;
          referencia: string | null;
          conciliado: boolean;
          cobro_pago_id: string | null;
          creado_en: string;
          creado_por: string | null;
        };
        Insert: {
          id?: string;
          organizacion_id: string;
          emisor_id: string;
          cuenta_bancaria_id: string;
          fecha: string;
          concepto: string;
          importe: number;
          referencia?: string | null;
        };
        Update: {
          conciliado?: boolean;
          cobro_pago_id?: string | null;
        };
        Relationships: [];
      };
      cuentas_contables: {
        Row: {
          id: string;
          organizacion_id: string;
          codigo: string;
          nombre: string;
          naturaleza: "activo" | "pasivo" | "patrimonio" | "gasto" | "ingreso";
          activa: boolean;
          creado_en: string;
          actualizado_en: string;
          creado_por: string | null;
          eliminado_en: string | null;
        };
        Insert: {
          id?: string;
          organizacion_id: string;
          codigo: string;
          nombre: string;
          naturaleza: "activo" | "pasivo" | "patrimonio" | "gasto" | "ingreso";
          activa?: boolean;
        };
        Update: {
          nombre?: string;
          activa?: boolean;
        };
        Relationships: [];
      };
      asientos: {
        Row: {
          id: string;
          organizacion_id: string;
          emisor_id: string;
          numero_asiento: number;
          fecha: string;
          concepto: string;
          origen_tipo: string | null;
          origen_id: string | null;
          creado_en: string;
          creado_por: string | null;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      apuntes: {
        Row: {
          id: string;
          organizacion_id: string;
          asiento_id: string;
          cuenta_id: string;
          descripcion: string | null;
          debe: number;
          haber: number;
        };
        Insert: never;
        Update: never;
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
      fn_calcular_documento: {
        Args: { p_documento_id: string };
        Returns: Database["public"]["Tables"]["documentos_venta"]["Row"];
      };
      fn_convertir_documento: {
        Args: {
          p_origen_id: string;
          p_tipo_destino: Database["public"]["Enums"]["tipo_documento_venta"];
        };
        Returns: string;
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
      fn_emitir_factura: {
        Args: { p_documento_id: string };
        Returns: Database["public"]["Tables"]["documentos_venta"]["Row"];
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
      fn_registrar_cobro_pago: {
        Args: {
          p_vencimiento_id: string;
          p_importe: number;
          p_fecha?: string;
          p_cuenta_bancaria_id?: string | null;
          p_forma_pago_id?: string | null;
          p_referencia?: string | null;
        };
        Returns: Database["public"]["Tables"]["vencimientos"]["Row"];
      };
      fn_reservar_numero: {
        Args: { p_serie_id: string };
        Returns: { numero: number; codigo_formateado: string }[];
      };
      fn_tiene_permiso: {
        Args: { p_org: string; p_modulo: string; p_accion: string };
        Returns: boolean;
      };
      fn_terminar_orden_fabricacion: {
        Args: { p_of_id: string; p_codigo_lote_salida: string };
        Returns: string;
      };
      fn_traspaso_stock: {
        Args: {
          p_organizacion_id: string;
          p_articulo_id: string;
          p_almacen_origen_id: string;
          p_almacen_dest_id: string;
          p_cantidad: number;
          p_lote_id?: string | null;
          p_notas?: string | null;
        };
        Returns: boolean;
      };
      fn_trazabilidad_hacia_atras: {
        Args: { p_lote_id: string };
        Returns: {
          orden_codigo: string;
          componente_referencia: string;
          componente_nombre: string;
          lote_componente: string;
          cantidad_consumida: number;
        }[];
      };
      fn_trazabilidad_hacia_delante: {
        Args: { p_lote_componente_id: string };
        Returns: {
          orden_codigo: string;
          producto_referencia: string;
          producto_nombre: string;
          lote_final: string;
          cantidad_consumida: number;
        }[];
      };
      fn_recibir_pedido_compra: {
        Args: { p_pedido_id: string; p_codigo_lote?: string | null };
        Returns: Database["public"]["Tables"]["pedidos_compra"]["Row"];
      };
      fn_reposicion_sugerida: {
        Args: { p_organizacion_id: string };
        Returns: {
          articulo_id: string;
          referencia: string;
          nombre: string;
          stock_disponible: number;
          stock_minimo: number;
          necesidad_of: number;
          en_pedido_compra: number;
          cantidad_sugerida: number;
        }[];
      };
      fn_generar_asientos_retroactivos: {
        Args: { p_organizacion_id: string; p_emisor_id: string };
        Returns: number;
      };
      fn_contabilizar_factura_venta: {
        Args: { p_documento_id: string };
        Returns: string | null;
      };
    };
    Enums: {
      estado_cliente: "potencial" | "activo" | "inactivo";
      estado_documento_venta:
        | "borrador"
        | "enviado"
        | "aceptado"
        | "rechazado"
        | "caducado"
        | "confirmado"
        | "entregado"
        | "emitida"
        | "anulada";
      estado_escandallo: "borrador" | "vigente" | "obsoleto";
      estado_lead: "nuevo" | "contactado" | "cualificado" | "convertido" | "descartado";
      estado_miembro: "invitado" | "activo" | "desactivado";
      estado_orden_fabricacion:
        | "borrador"
        | "confirmada"
        | "en_curso"
        | "terminada"
        | "cancelada";
      estado_pedido_compra:
        | "borrador"
        | "enviado"
        | "recibido_parcial"
        | "recibido"
        | "cancelado";
      estado_vencimiento: "pendiente" | "parcial" | "cobrado" | "vencido" | "impagado";
      regimen_emisor: "autonomo" | "sociedad";
      regimen_fiscal_cliente:
        | "iva_general"
        | "recargo_equivalencia"
        | "exento"
        | "intracomunitario"
        | "exportacion";
      sector_cliente:
        | "instalador_clima"
        | "instalador_electrico"
        | "distribuidor"
        | "reformista"
        | "particular"
        | "fontanero"
        | "integrador"
        | "arquitecto"
        | "ingeniero";
      tipo_almacen: "normal" | "produccion" | "transito" | "devoluciones";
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
      tipo_documento_venta:
        | "presupuesto"
        | "pedido"
        | "albaran"
        | "factura"
        | "rectificativa"
        | "simplificada";
      tipo_forma_pago:
        | "transferencia"
        | "tarjeta"
        | "domiciliacion"
        | "efectivo"
        | "pasarela"
        | "otro";
      tipo_impuesto: "iva" | "recargo" | "irpf";
      tipo_movimiento_stock:
        | "compra"
        | "venta"
        | "fabricacion_consumo"
        | "fabricacion_entrada"
        | "traspaso"
        | "ajuste"
        | "devolucion";
      tipo_traza: "ninguna" | "lote" | "serie";
      tipo_vencimiento: "cobro" | "pago";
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
