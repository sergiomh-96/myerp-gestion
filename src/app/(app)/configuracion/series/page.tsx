import { requireContexto } from "@/lib/auth/context";
import {
  listarEmisores,
  listarSeries,
} from "@/modules/configuracion/queries/configuracion";
import { SeriesView } from "@/modules/configuracion/components/series-view";

export default async function SeriesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const ctx = await requireContexto();
  const { q } = await searchParams;
  const [series, emisores] = await Promise.all([
    listarSeries(ctx, q),
    listarEmisores(ctx),
  ]);

  return (
    <SeriesView
      series={series}
      emisores={emisores.map((e) => ({
        id: e.id,
        nombre_fiscal: e.nombre_fiscal,
      }))}
    />
  );
}
