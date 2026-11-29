import type { ZodType } from "zod";
import { hasPermission, getContexto, type AppContext } from "@/lib/auth/context";

export type ActionResult<T> =
  | { success: true; data: T }
  | { success: false; error: string; fieldErrors?: Record<string, string[]> };

interface CreateActionOptions<TInput, TOutput> {
  schema: ZodType<TInput>;
  permission?: { modulo: string; accion: string };
  handler: (input: TInput, ctx: AppContext) => Promise<TOutput>;
}

/**
 * Envoltorio estándar para Server Actions:
 * valida entrada con Zod, comprueba sesión y permiso en servidor y devuelve ActionResult<T>.
 */
export function createAction<TInput, TOutput>(
  options: CreateActionOptions<TInput, TOutput>,
) {
  return async (rawInput: unknown): Promise<ActionResult<TOutput>> => {
    const parsed = options.schema.safeParse(rawInput);
    if (!parsed.success) {
      const fieldErrors: Record<string, string[]> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path.join(".") || "_form";
        fieldErrors[key] = [...(fieldErrors[key] ?? []), issue.message];
      }
      return {
        success: false,
        error: parsed.error.issues[0]?.message ?? "Datos no válidos",
        fieldErrors,
      };
    }

    const ctx = await getContexto();
    if (!ctx) {
      return { success: false, error: "Sesión no válida o sin organización activa" };
    }

    if (
      options.permission &&
      !hasPermission(ctx, options.permission.modulo, options.permission.accion)
    ) {
      return {
        success: false,
        error: `No tienes permiso para realizar esta acción (${options.permission.modulo}.${options.permission.accion})`,
      };
    }

    try {
      const data = await options.handler(parsed.data, ctx);
      return { success: true, data };
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Error inesperado en el servidor";
      return { success: false, error: message };
    }
  };
}
