import { ShieldAlert } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { es } from "@/lib/i18n/es";

export function SinPermiso({ mensaje }: { mensaje?: string }) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600">
        <ShieldAlert className="h-6 w-6" />
      </div>
      <h1 className="text-xl font-semibold">{es.common.sinPermisoTitulo}</h1>
      <p className="mt-1 max-w-md text-sm text-muted-foreground">
        {mensaje ?? es.common.sinPermisoDesc}
      </p>
      <Button
        className="mt-6"
        variant="outline"
        nativeButton={false}
        render={<Link href="/panel" />}
      >
        Volver al panel
      </Button>
    </div>
  );
}
