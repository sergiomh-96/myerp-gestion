export const PROVINCIAS_ESPANA = [
  "Álava",
  "Albacete",
  "Alicante",
  "Almería",
  "Asturias",
  "Ávila",
  "Badajoz",
  "Baleares",
  "Barcelona",
  "Burgos",
  "Cáceres",
  "Cádiz",
  "Cantabria",
  "Castellón",
  "Ceuta",
  "Ciudad Real",
  "Córdoba",
  "Cuenca",
  "Girona",
  "Granada",
  "Guadalajara",
  "Gipuzkoa",
  "Huelva",
  "Huesca",
  "Jaén",
  "La Coruña",
  "La Rioja",
  "Las Palmas",
  "León",
  "Lleida",
  "Lugo",
  "Madrid",
  "Málaga",
  "Melilla",
  "Murcia",
  "Navarra",
  "Ourense",
  "Palencia",
  "Pontevedra",
  "Salamanca",
  "Santa Cruz de Tenerife",
  "Segovia",
  "Sevilla",
  "Soria",
  "Tarragona",
  "Teruel",
  "Toledo",
  "Valencia",
  "Valladolid",
  "Vizcaya",
  "Zamora",
  "Zaragoza",
] as const;

export const SECTORES_CLIENTE = [
  { value: "instalador_clima", label: "Instalador clima" },
  { value: "instalador_electrico", label: "Instalador eléctrico" },
  { value: "distribuidor", label: "Distribuidor" },
  { value: "reformista", label: "Reformista" },
  { value: "particular", label: "Particular" },
  { value: "fontanero", label: "Fontanero" },
  { value: "integrador", label: "Integrador" },
  { value: "arquitecto", label: "Arquitecto" },
  { value: "ingeniero", label: "Ingeniero" },
] as const;

export type SectorCliente = (typeof SECTORES_CLIENTE)[number]["value"];

/** Normaliza texto de sector proveniente de CSV (acepta etiquetas o slugs, con/sin tildes) */
export function normalizeSectorCliente(raw: string | undefined): SectorCliente | null {
  if (!raw?.trim()) return null;
  const norm = raw
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, "_");

  const match = SECTORES_CLIENTE.find(
    (s) =>
      s.value === norm ||
      s.label
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/\s+/g, "_") === norm,
  );
  return match ? match.value : null;
}
