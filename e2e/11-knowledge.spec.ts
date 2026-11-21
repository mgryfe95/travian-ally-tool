import { expect, test, type Page } from "@playwright/test";

async function login(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("E-Mail").fill(email);
  await page.getByLabel("Passwort").fill("correct-horse-battery");
  await page.getByRole("button", { name: "Anmelden" }).click();
  await page.waitForURL((u) => u.pathname === "/");
}

test("Wissen: Tabelle mit zwei Spalten, Spalte + Zeile + MD-Seite, Vorschlag → Admin übernimmt; Skill mit Chat", async ({ page, browser }) => {
  await login(page, "member@example.com");
  await page.getByRole("navigation", { name: "Hauptnavigation" }).getByRole("link", { name: "Wissen" }).click();
  await expect(page.getByRole("heading", { name: "Wissen", level: 1 })).toBeVisible();
  await page.getByLabel("Titel").first().fill("Helden-Wiederbelebung");
  await page.getByRole("button", { name: "Anlegen" }).first().click();
  await expect(page.getByRole("heading", { name: /Helden-Wiederbelebung/, level: 1 })).toBeVisible();
  await expect(page.getByRole("columnheader", { name: /Name/ })).toBeVisible();
  await expect(page.getByRole("columnheader", { name: /Wert/ })).toBeVisible();
  await page.getByLabel("Spaltenname").fill("Erklärung");
  await page.getByLabel("Typ", { exact: true }).selectOption("md");
  await page.getByRole("button", { name: "Hinzufügen" }).last().click();
  await expect(page.getByRole("columnheader", { name: /Erklärung/ })).toBeVisible();
  const add = page.locator("form", { has: page.getByRole("heading", { name: "Zeile hinzufügen" }) });
  await add.getByLabel("Name").fill("Level 10");
  await add.getByLabel("Wert").fill("1500 Holz");
  await add.getByLabel("Erklärung").fill("Die Kosten steigen **mit dem Level**.");
  await add.getByRole("button", { name: "Hinzufügen" }).click();
  await expect(page.getByRole("cell", { name: "1500 Holz" })).toBeVisible();
  await page.getByRole("link", { name: /📄 Die Kosten steigen/ }).click();
  await expect(page.getByText("mit dem Level")).toBeVisible();
  await page.getByRole("link", { name: /← Helden-Wiederbelebung/ }).click();
  await page.getByText("Einstellungen").click();
  await page.getByLabel("Hinweis für die Admins (optional)").fill("Noch keine Allianz-Daten zu Helden-Wiederbelebung");
  await page.getByRole("button", { name: "Für die Allianz vorschlagen" }).click();
  await expect(page.getByText(/Vorgeschlagen – die Allianz-Admins/)).toBeVisible();

  // Skill mit verknüpfter Tabelle und eigenem Chat
  await page.goto("/ai?tab=skills");
  await page.getByLabel("Name", { exact: true }).fill("Helden-Coach");
  await page.getByLabel("Anweisungen für die KI").fill("Antworte kurz.");
  await page.getByLabel("Helden-Wiederbelebung").check();
  await page.getByRole("button", { name: "Skill speichern" }).click();
  await expect(page.getByRole("link", { name: "Helden-Coach" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Neuer Chat" })).toHaveCount(1);

  const other = await browser.newContext({ locale: "de-DE" });
  const b = await other.newPage();
  await login(b, "boss@example.com");
  await b.goto("/knowledge");
  const prop = b.locator("#proposals");
  await expect(prop.getByText("Noch keine Allianz-Daten zu Helden-Wiederbelebung")).toBeVisible();
  await prop.getByRole("button", { name: "Für alle übernehmen" }).click();
  await expect(b.getByRole("region", { name: "Wissen der Allianz" }).getByRole("link", { name: "Helden-Wiederbelebung" })).toBeVisible();
  await other.close();
});
