"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { crearOrganizacionInicial } from "@/modules/core/actions/context";

export default function OnboardingPage() {
  const router = useRouter();
  const [nombre, setNombre] = React.useState("");
  const [nif, setNif] = React.useState("");
  const [isPending, startTransition] = React.useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await crearOrganizacionInicial({ nombre, nif });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success("Organización creada con impuestos y roles base");
      router.push("/panel");
      router.refresh();
    });
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/30 p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Crea tu organización</CardTitle>
          <CardDescription>
            Configuraremos automáticamente los roles base, los impuestos españoles y las formas de pago.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="onb-nombre">Nombre de tu empresa o proyecto *</Label>
              <Input
                id="onb-nombre"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Domótica Inteligente"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="onb-nif">NIF / CIF (opcional)</Label>
              <Input
                id="onb-nif"
                value={nif}
                onChange={(e) => setNif(e.target.value)}
                placeholder="B12345674"
              />
            </div>
            <Button type="submit" className="w-full" disabled={isPending}>
              {isPending ? "Creando..." : "Empezar"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}
