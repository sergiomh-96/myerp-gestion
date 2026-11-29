import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import type { AppContext } from "@/lib/auth/context";

const mockGetContexto = vi.fn<() => Promise<AppContext | null>>();

vi.mock("@/lib/auth/context", () => ({
  getContexto: () => mockGetContexto(),
  hasPermission: (ctx: Pick<AppContext, "permisos">, modulo: string, accion: string) =>
    ctx.permisos.has(`${modulo}.${accion}`),
}));

import { createAction } from "@/lib/actions/create-action";

const fakeCtx = (permisos: string[]): AppContext =>
  ({
    userId: "u1",
    email: "test@demo.local",
    nombreCompleto: "Test",
    permisos: new Set(permisos),
  }) as unknown as AppContext;

describe("createAction", () => {
  const action = createAction({
    schema: z.object({ nombre: z.string().min(3, "Mínimo 3 caracteres") }),
    permission: { modulo: "configuracion", accion: "crear" },
    handler: async (input) => ({ ok: input.nombre }),
  });

  it("devuelve error de validación Zod sin llamar al handler", async () => {
    const res = await action({ nombre: "ab" });
    expect(res.success).toBe(false);
    if (!res.success) {
      expect(res.error).toContain("Mínimo 3 caracteres");
    }
  });

  it("deniega cuando no hay sesión", async () => {
    mockGetContexto.mockResolvedValueOnce(null);
    const res = await action({ nombre: "Válido" });
    expect(res.success).toBe(false);
  });

  it("deniega cuando falta el permiso requerido", async () => {
    mockGetContexto.mockResolvedValueOnce(fakeCtx(["clientes.ver"]));
    const res = await action({ nombre: "Válido" });
    expect(res.success).toBe(false);
    if (!res.success) {
      expect(res.error).toContain("configuracion.crear");
    }
  });

  it("ejecuta el handler cuando la validación y el permiso son correctos", async () => {
    mockGetContexto.mockResolvedValueOnce(fakeCtx(["configuracion.crear"]));
    const res = await action({ nombre: "Emisor Uno" });
    expect(res).toEqual({ success: true, data: { ok: "Emisor Uno" } });
  });
});
