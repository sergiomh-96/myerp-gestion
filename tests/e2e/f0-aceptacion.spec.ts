import { test, expect } from "@playwright/test";

test.describe("Fase 0 — Criterio de aceptación", () => {
  test("Admin ve ambos emisores y configuración; Comercial solo ve Emisor 1 y no entra a configuración", async ({
    page,
  }) => {
    // 1. Login como Admin (usuario de seed.sql)
    await page.goto("/login");
    await page.fill("#login-email", "admin@demo.local");
    await page.fill("#login-password", "Password123!");
    await page.click('button[type="submit"]');

    await page.waitForURL("**/panel");
    await expect(page.getByTestId("kpi-emisores")).toHaveText("2");

    // 2. Ir a Emisores y comprobar que existen los 2 emisores sembrados
    await page.goto("/configuracion/emisores");
    await expect(page.getByText("Sergio García López")).toBeVisible();
    await expect(page.getByText("Domótica Inteligente SL")).toBeVisible();

    // 3. Cerrar sesión
    await page.getByTestId("user-menu-trigger").click();
    await page.getByTestId("logout-button").click();
    await page.waitForURL("**/login");

    // 4. Login como Comercial (acceso limitado al Emisor 1)
    await page.fill("#login-email", "comercial@demo.local");
    await page.fill("#login-password", "Password123!");
    await page.click('button[type="submit"]');

    await page.waitForURL("**/panel");
    await expect(page.getByTestId("kpi-emisores")).toHaveText("1");

    // 5. Selector de emisor solo muestra Emisor 1
    await page.getByTestId("emisor-switcher").first().click();
    await expect(page.getByTestId("emisor-option-12345678Z")).toBeVisible();
    await expect(page.getByTestId("emisor-option-B12345674")).toHaveCount(0);

    // 6. Configuración bloqueada por URL directa
    await page.goto("/configuracion/emisores");
    await expect(page.getByText("Acceso denegado")).toBeVisible();
  });
});
