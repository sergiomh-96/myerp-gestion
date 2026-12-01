/**
 * Descarga una plantilla CSV con BOM UTF-8 para compatibilidad directa con Excel en español.
 */
export function downloadCsvTemplate(filename: string, content: string): void {
  const blob = new Blob([`\uFEFF${content}`], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export const PLANTILLA_CSV_CLIENTES = [
  "nombre;nombre_comercial;nif;email;telefono;tipo;estado;sector;origen;descuento_pct;facturacion_direccion;facturacion_cp;facturacion_ciudad;facturacion_provincia;facturacion_pais;envio_direccion;envio_cp;envio_ciudad;envio_provincia;envio_pais",
  "Instalaciones Domóticas Norte SL;Domótica Norte;B12345674;compras@domoticanorte.es;600111222;empresa;activo;integrador;Web;5;Calle Mayor 12;28001;Madrid;Madrid;ES;Polígono Sur Nave 4;28050;Madrid;Madrid;ES",
  "Clima Levante SL;Clima Levante;B98765430;info@climalevante.es;622333444;empresa;potencial;instalador_clima;Meta Ads;10;Av. Constitución 8;30008;Murcia;Murcia;ES;Av. Constitución 8;30008;Murcia;Murcia;ES",
  "María López García;;12345678Z;maria.lopez@ejemplo.es;611222333;particular;inactivo;particular;Referido;0;Calle Sol 4;46001;Valencia;Valencia;ES;;;;;",
].join("\r\n");

export const PLANTILLA_CSV_ARTICULOS = [
  "referencia;referencia_proveedor;nombre;tipo;uso_comercial;unidad;precio_venta;coste_compra;traza;iva_pct;descripcion",
  "DOM-TERM-01;PROV-TH-2026;Termostato Domótico WiFi;ensamblado;venta;ud;89.00;22.50;serie;21;Termostato WiFi con control de clima y relé 16A",
  "COMP-ESP32;ESP32-S3-WROOM-1;Módulo ESP32-S3;componente;compra;ud;0;3.20;lote;21;Microcontrolador WiFi/BLE para placa principal",
  "SERV-INST;;Instalación y puesta en marcha;servicio;ambos;h;45.00;0;ninguna;21;Mano de obra técnica en instalación domótica",
].join("\r\n");
