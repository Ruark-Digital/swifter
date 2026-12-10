// Captures manual screenshots from a SwiftPro test environment.
//
//   SP_PASS=<test password> node capture.cjs <plan.json> [roleKey ...]
//
// plan.json: { baseUrl, roles: { key: { email, steps: [...] } } }
// Step keys (all optional, run in this order within one step):
//   goto: "/path"            navigate
//   click: "text"            click first visible element with this exact text
//   clickSel: "css"          click first match of a selector
//   clickRole: [role, name]  click by ARIA role + accessible name
//   rowMenu: n               open the "..." actions menu of table row n (0-based)
//   firstRow: true           click the first table row's first link/cell
//   scrollTo: "css"          scroll the first match into view
//   press: "Escape"          press a key
//   wait: ms                 extra settle time
//   shot: "name"             save screenshots/<name>.png
//   full: true               full-page screenshot instead of viewport
//   dump: true               write visible text to dumps/<name>.txt
// A failing step is logged and skipped so one bad selector doesn't end a run.
const { chromium } = require("@playwright/test");
const fs = require("fs");
const path = require("path");

const planPath = process.argv[2];
const only = process.argv.slice(3);
const plan = JSON.parse(fs.readFileSync(planPath, "utf8"));
const pass = process.env.SP_PASS;
if (!pass) throw new Error("Set SP_PASS");

const root = path.resolve(__dirname, "..");
const shotsDir = path.join(root, "screenshots");
const dumpsDir = path.join(root, "tools", "dumps");
fs.mkdirSync(shotsDir, { recursive: true });
fs.mkdirSync(dumpsDir, { recursive: true });

const settle = async (page, extra = 0) => {
  await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(900 + extra);
};

async function runRole(browser, key, role) {
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1.5,
    colorScheme: "light",
  });
  await ctx.addInitScript(() => {
    try { localStorage.setItem("swiftpro-theme", "light"); } catch (e) {}
  });
  const page = await ctx.newPage();
  await page.goto(plan.baseUrl + "/");
  if (role.preLoginShot) {
    await settle(page);
    await page.screenshot({ path: path.join(shotsDir, role.preLoginShot + ".png") });
  }
  await page.getByPlaceholder("Enter Email Address").fill(role.email);
  await page.getByPlaceholder("Enter Password").fill(pass);
  await page.getByRole("button", { name: "Log In" }).click();
  await page.waitForURL(/dashboard/, { timeout: 30000 });
  await settle(page, 1500);
  console.log(`[${key}] signed in -> ${page.url()}`);

  for (const s of role.steps) {
    const label = s.shot || s.goto || s.click || s.clickSel || "step";
    try {
      if (s.goto) { await page.goto(plan.baseUrl + s.goto); await settle(page, 800); }
      if (s.click) { await page.getByText(s.click, { exact: true }).first().click({ timeout: 8000 }); await settle(page); }
      if (s.clickSel) { await page.locator(s.clickSel).first().click({ timeout: 8000 }); await settle(page); }
      if (s.clickRole) { await page.getByRole(s.clickRole[0], { name: s.clickRole[1] }).first().click({ timeout: 8000 }); await settle(page); }
      if (s.rowMenu !== undefined) {
        await page.locator("tbody tr").nth(s.rowMenu).locator("button").last().click({ timeout: 8000 });
        await settle(page);
      }
      if (s.firstRow) {
        const row = page.locator("tbody tr").first();
        const link = row.locator("a").first();
        if (await link.count()) await link.click({ timeout: 8000 });
        else await row.locator("td").nth(s.cell ?? 0).click({ timeout: 8000 });
        await settle(page, 800);
      }
      if (s.scrollTo) { await page.locator(s.scrollTo).first().scrollIntoViewIfNeeded({ timeout: 8000 }); await page.waitForTimeout(400); }
      if (s.press) { await page.keyboard.press(s.press); await settle(page); }
      if (s.wait) await page.waitForTimeout(s.wait);
      if (s.shot) {
        await page.screenshot({ path: path.join(shotsDir, s.shot + ".png"), fullPage: !!s.full });
        if (s.dump) {
          const text = await page.evaluate(() => document.body.innerText);
          fs.writeFileSync(path.join(dumpsDir, s.shot + ".txt"), page.url() + "\n\n" + text);
        }
        console.log(`[${key}] ${s.shot}  (${page.url().replace(plan.baseUrl, "")})`);
      }
    } catch (e) {
      console.log(`[${key}] FAILED ${label}: ${String(e.message).split("\n")[0]}`);
    }
  }
  await ctx.close();
}

(async () => {
  const browser = await chromium.launch();
  for (const [key, role] of Object.entries(plan.roles)) {
    if (only.length && !only.includes(key)) continue;
    try { await runRole(browser, key, role); }
    catch (e) { console.log(`[${key}] ROLE FAILED: ${String(e.message).split("\n")[0]}`); }
  }
  await browser.close();
})();
