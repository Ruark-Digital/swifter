import { test, expect, Page, Route } from "@playwright/test";
import { readFileSync } from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Phase 5 browser test: the AI chat widget renders A2UI surfaces from the
// golden SSE fixtures (built by the real mcp builders) and sends Confirm/Cancel
// back as a fingerprint-only userAction. Auth, REST and the chat endpoint are
// all mocked, so no LLM or backend is needed. Lives outside AIChatWidget/ so the
// widget's Vitest run does not pick it up.

const BASE_URL = "http://localhost:5173";
const FIXTURES = path.resolve(
  __dirname,
  "../components/layouts/AIChatWidget/__tests__/fixtures"
);
const CONTRACT_LIST_SSE = readFileSync(path.join(FIXTURES, "contract-list.golden.sse"), "utf8");
const CONFIRM_CARD_SSE = readFileSync(path.join(FIXTURES, "confirm-card.golden.sse"), "utf8");
const RENDER_VIEW_SSE = readFileSync(path.join(FIXTURES, "render-view.golden.sse"), "utf8");
const FINGERPRINT = "0123456789abcdef0123456789abcdef";
const CONFIRM_SURFACE_ID = "confirm-1b2c3d4e-0000-4000-8000-000000000002";
const SCREENSHOTS = path.resolve(__dirname, "../../test-results/a2ui-screens");

// The golden card expires at a fixed past time; move it an hour ahead for live-card tests.
const liveConfirmCard = () =>
  CONFIRM_CARD_SSE.replace(
    /"expiresAt":"[^"]+"/,
    `"expiresAt":"${new Date(Date.now() + 3600_000).toISOString()}"`
  );

const sse = (...events: Array<[string, unknown] | string>) =>
  events
    .map((e) => (typeof e === "string" ? e.trimEnd() + "\n\n" : `event: ${e[0]}\ndata: ${JSON.stringify(e[1])}\n\n`))
    .join("");

const content = (text: string): [string, unknown] => ["content", { content: text }];
const done = (extra: Record<string, unknown> = {}): [string, unknown] => [
  "done",
  { finished: true, toolsUsed: [], totalToolCalls: 0, agentTurns: 1, ...extra },
];

// Mirrors buildActionStatusUpdate in the mcp a2uiSurfaces.js.
const statusUpdate = (status: string, label: string, inert: boolean): [string, unknown] => [
  "a2ui",
  {
    tool: "postContractsInvoiceApproveByContractIdInvoiceId",
    messages: [
      { version: "1.0", updateDataModel: { surfaceId: CONFIRM_SURFACE_ID, path: "/status", value: status } },
      { version: "1.0", updateDataModel: { surfaceId: CONFIRM_SURFACE_ID, path: "/statusLabel", value: label } },
      { version: "1.0", updateDataModel: { surfaceId: CONFIRM_SURFACE_ID, path: "/inert", value: inert } },
    ],
  },
];

type ChatHandler = (body: any, route: Route) => Promise<void>;

async function setup(page: Page, chat: ChatHandler, theme: "light" | "dark" = "light") {
  await page.addInitScript((t) => {
    const now = new Date().toISOString();
    window.localStorage.setItem("swiftpro-theme", t);
    window.localStorage.setItem(
      "auth",
      JSON.stringify({
        state: {
          user: {
            _id: "cm-user",
            email: "qa-ai@example.test",
            name: "AI QA User",
            role: { _id: "role-cm", name: "contract_manager", __v: 0 },
            companyId: { name: "Test Co", _id: "company-1" },
            status: "active",
            isAi: true,
            isDeleted: false,
            module: {
              _id: "module-1",
              companyId: "company-1",
              contractManagement: true,
              solicitationManagement: false,
              evaluationsManagement: false,
              vendorManagement: false,
              reportsAnalytics: true,
              vendorsQA: false,
              generalUpdatesNotifications: false,
              addendumManagement: false,
              myActions: false,
              createdAt: now,
              updatedAt: now,
              __v: 0,
            },
          },
          token: "test-token",
          refresh: null,
        },
        version: 0,
      })
    );
  }, theme);

  // Any REST call: an empty, successful payload.
  await page.route("**/api/v1/**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ status: 200, message: "ok", data: [] }),
    })
  );
  // The chat endpoint (origin derived from VITE_API_BASE_URL + /chat/).
  await page.route(/\/chat\/(reset)?(\?.*)?$/, async (route) => {
    if (route.request().url().includes("/chat/reset")) {
      return route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
    }
    await chat(route.request().postDataJSON(), route);
  });
}

const fulfillSse = (route: Route, body: string) =>
  route.fulfill({ status: 200, headers: { "Content-Type": "text/event-stream" }, body });

async function openAndAsk(page: Page, question: string) {
  await page.goto(`${BASE_URL}/dashboard`);
  await page.getByRole("button", { name: "Open SwiftPro Assistant" }).click();
  const input = page.getByRole("textbox").last();
  await input.fill(question);
  await input.press("Enter");
}

function collectConsoleErrors(page: Page, allow: RegExp[] = []) {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() !== "error") return;
    const text = msg.text();
    // Ignore network noise from unmocked third-party assets.
    if (/Failed to load resource|net::ERR_|favicon/i.test(text)) return;
    // Pre-existing, outside Phase 5: RoleBasedDashboard StatsCard SVG uses stroke-* props.
    if (/Invalid DOM property .*stroke-/.test(text)) return;
    if (allow.some((re) => re.test(text))) return;
    errors.push(text);
  });
  page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
  return errors;
}

test.describe("Phase 5 A2UI surfaces in the AI chat", () => {
  test.setTimeout(180_000);

  test("UAT 1: contract-list table renders under the markdown answer", async ({ page }) => {
    const errors = collectConsoleErrors(page);
    await setup(page, async (body, route) => {
      expect(body.stream).toBe(true);
      await fulfillSse(route, sse(CONTRACT_LIST_SSE, content("Here are your **contracts**."), done()));
    });
    await openAndAsk(page, "show my contracts");

    await expect(page.getByText("Here are your")).toBeVisible({ timeout: 60_000 });
    await expect(page.getByText("Contracts (1)")).toBeVisible();
    const table = page.getByRole("table").last();
    await expect(table.getByRole("columnheader", { name: "Contract" })).toBeVisible();
    await expect(table.getByRole("cell", { name: "Waterfall Rider" })).toBeVisible();
    await expect(table.getByRole("cell", { name: "AIGCON003" })).toBeVisible();
    await expect(table.getByRole("cell", { name: "USD 10,150" })).toBeVisible();
    await expect(page.getByText("Page 1, 10 per page")).toBeVisible();
    // READABLE_REFERENCE_RULE: no raw Mongo ObjectIds in the surface.
    await expect(table).not.toContainText(/\b[a-f0-9]{24}\b/);
    await page.screenshot({ path: `${SCREENSHOTS}/contract-table-light.png` });
    expect(errors).toEqual([]);
  });

  test("UAT 2: Confirm sends only the fingerprint and locks the card", async ({ page }) => {
    const errors = collectConsoleErrors(page);
    const actionBodies: any[] = [];
    await setup(page, async (body, route) => {
      if (body.userAction) {
        actionBodies.push(body);
        await fulfillSse(
          route,
          sse(
            statusUpdate("confirmed", "Confirmed", true),
            content("Done: Contracts invoice approve."),
            done({ agentTurns: 0, userAction: { name: "confirm_write", status: "confirmed" } })
          )
        );
        return;
      }
      await fulfillSse(route, sse(liveConfirmCard(), content("This write needs your confirmation."), done()));
    });
    await openAndAsk(page, "approve invoice INV-0042");

    await expect(page.getByText("Confirm: Contracts invoice approve")).toBeVisible({ timeout: 60_000 });
    await expect(page.getByText("Awaiting confirmation")).toBeVisible();
    await expect(page.getByRole("cell", { name: "Matches PO 1182" })).toBeVisible();
    await page.screenshot({ path: `${SCREENSHOTS}/confirm-card-light.png` });

    const confirm = page.getByRole("button", { name: "Confirm", exact: true });
    await expect(confirm).toBeEnabled();
    await confirm.click();

    await expect(page.getByText("Done: Contracts invoice approve.")).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText("Confirmed", { exact: true })).toBeVisible();
    await expect(confirm).toBeDisabled();
    await expect(page.getByRole("button", { name: "Cancel", exact: true })).toBeDisabled();

    expect(actionBodies).toHaveLength(1);
    const sent = actionBodies[0];
    expect(sent.messages).toEqual([]);
    expect(sent.userAction.version).toBe("1.0");
    expect(sent.userAction.action.name).toBe("confirm_write");
    expect(sent.userAction.action.surfaceId).toBe(CONFIRM_SURFACE_ID);
    // D-08/D-09: the client sends no tool name or arguments, only the fingerprint.
    expect(sent.userAction.action.context).toEqual({ fingerprint: FINGERPRINT });
    expect(JSON.stringify(sent)).not.toMatch(/postContractsInvoiceApprove|Matches PO 1182/);
    await page.screenshot({ path: `${SCREENSHOTS}/confirm-card-confirmed-light.png` });
    expect(errors).toEqual([]);
  });

  test("UAT 2: Cancel sends cancel_write and shows Cancelled", async ({ page }) => {
    const errors = collectConsoleErrors(page);
    let sentName = "";
    await setup(page, async (body, route) => {
      if (body.userAction) {
        sentName = body.userAction.action.name;
        await fulfillSse(
          route,
          sse(
            statusUpdate("cancelled", "Cancelled", true),
            content("Cancelled. Nothing was changed."),
            done({ agentTurns: 0, userAction: { name: "cancel_write", status: "cancelled" } })
          )
        );
        return;
      }
      await fulfillSse(route, sse(liveConfirmCard(), content("This write needs your confirmation."), done()));
    });
    await openAndAsk(page, "approve invoice INV-0042");

    const cancel = page.getByRole("button", { name: "Cancel", exact: true });
    await expect(cancel).toBeEnabled({ timeout: 60_000 });
    await cancel.click();
    await expect(page.getByText("Cancelled. Nothing was changed.")).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText("Cancelled", { exact: true })).toBeVisible();
    await expect(cancel).toBeDisabled();
    expect(sentName).toBe("cancel_write");
    expect(errors).toEqual([]);
  });

  test("UAT 3: an expired card is inert and sends nothing", async ({ page }) => {
    let actionCalls = 0;
    await setup(page, async (body, route) => {
      if (body.userAction) actionCalls += 1;
      // The golden card as-is: its expiresAt is already in the past.
      await fulfillSse(route, sse(CONFIRM_CARD_SSE, content("This write needs your confirmation."), done()));
    });
    await openAndAsk(page, "approve invoice INV-0042");

    await expect(page.getByText("Confirm: Contracts invoice approve")).toBeVisible({ timeout: 60_000 });
    const confirm = page.getByRole("button", { name: "Confirm", exact: true });
    await expect(confirm).toBeDisabled();
    await confirm.click({ force: true });
    await page.waitForTimeout(1000);
    expect(actionCalls).toBe(0);
  });

  test("WR-03: a JSON AI_UNAVAILABLE reply shows an error and re-enables the card", async ({ page }) => {
    collectConsoleErrors(page);
    await setup(page, async (body, route) => {
      if (body.userAction) {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ code: "AI_UNAVAILABLE", error: "AI is not available for this user" }),
        });
        return;
      }
      await fulfillSse(route, sse(liveConfirmCard(), content("This write needs your confirmation."), done()));
    });
    await openAndAsk(page, "approve invoice INV-0042");

    const confirm = page.getByRole("button", { name: "Confirm", exact: true });
    await expect(confirm).toBeEnabled({ timeout: 60_000 });
    await confirm.click();
    await expect(page.getByText("Sorry, I couldn't complete that action. Please try again.")).toBeVisible({
      timeout: 30_000,
    });
    await expect(confirm).toBeEnabled();
  });

  test("UAT 5: a markdown-only answer renders with no surface and no errors", async ({ page }) => {
    const errors = collectConsoleErrors(page);
    await setup(page, async (_body, route) => {
      await fulfillSse(route, sse(content("You have **3** open contracts.\n\n- Alpha\n- Beta"), done()));
    });
    await openAndAsk(page, "how many contracts are open?");

    await expect(page.getByText("open contracts.")).toBeVisible({ timeout: 60_000 });
    await expect(page.locator("strong", { hasText: "3" })).toBeVisible();
    await expect(page.getByRole("listitem").filter({ hasText: "Beta" })).toBeVisible();
    await expect(page.getByRole("table")).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("Layout: the table fits the reply column and wide tables scroll with a cue", async ({ page }) => {
    const errors = collectConsoleErrors(page);
    await setup(page, async (_body, route) => {
      await fulfillSse(route, sse(CONTRACT_LIST_SSE, content("Here are your **contracts**."), done()));
    });
    await openAndAsk(page, "show my contracts");
    const surfaces = page.getByTestId("a2ui-surfaces");
    await expect(surfaces.getByText("Contracts (1)")).toBeVisible({ timeout: 60_000 });

    // The surface spans the reply column rather than a narrow bubble.
    const panel = await page.locator("[data-chat-message='ai']").last().boundingBox();
    const surface = await surfaces.boundingBox();
    expect(panel && surface && surface.width / panel.width).toBeGreaterThan(0.95);

    // Default width: if columns overflow, the right edge fades and the table scrolls to Term.
    const scroller = surfaces.locator(".overflow-x-auto").first();
    const overflows = await scroller.evaluate((el) => el.scrollWidth > el.clientWidth + 1);
    if (overflows) {
      await expect(surfaces.getByTestId("a2ui-table-more")).toBeAttached();
      await scroller.evaluate((el) => el.scrollTo({ left: el.scrollWidth }));
      await expect(surfaces.getByTestId("a2ui-table-more")).toHaveCount(0);
    }
    await page.screenshot({ path: `${SCREENSHOTS}/contract-table-scrolled.png` });

    // Expanded panel: the whole table fits with no horizontal scroll.
    await page.locator("button:has(svg.lucide-expand)").click();
    await expect
      .poll(() => scroller.evaluate((el) => el.scrollWidth <= el.clientWidth + 1))
      .toBe(true);
    await expect(surfaces.getByTestId("a2ui-table-more")).toHaveCount(0);
    await page.screenshot({ path: `${SCREENSHOTS}/contract-table-expanded.png` });
    expect(errors).toEqual([]);
  });

  test("render_view: model-chosen table, bar chart and stat tiles render from server data", async ({ page }) => {
    const errors = collectConsoleErrors(page);
    await setup(page, async (_body, route) => {
      await fulfillSse(route, sse(RENDER_VIEW_SSE, content("Here is the invoice picture."), done()));
    });
    await openAndAsk(page, "chart my invoices and show the status totals");
    const surfaces = page.getByTestId("a2ui-surfaces");
    await expect(surfaces.getByText("Invoice amounts")).toBeVisible({ timeout: 60_000 });

    // table
    await expect(surfaces.getByRole("columnheader", { name: "Invoice number" })).toBeVisible();
    await expect(surfaces.getByRole("cell", { name: "Northgate Fit-out" })).toBeVisible();
    await expect(surfaces.getByRole("cell", { name: "2026-12-01" })).toBeVisible();
    // bar chart (recharts svg) with its value table
    await expect(surfaces.locator(".recharts-wrapper")).toHaveCount(1);
    await expect(surfaces.getByRole("cell", { name: "1,200.5" }).first()).toBeVisible();
    // stat tiles
    await expect(surfaces.getByText("Invoice status")).toBeVisible();
    for (const [label, value] of [["Approved", "6"], ["Pending", "4"], ["Rejected", "1"]]) {
      await expect(surfaces.getByText(label, { exact: true })).toBeVisible();
      await expect(surfaces.getByText(value, { exact: true })).toBeVisible();
    }
    await expect(surfaces).not.toContainText(/[0-9a-f]{24}/);
    await page.locator("button:has(svg.lucide-expand)").click();
    await surfaces.getByText("Invoice status").scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${SCREENSHOTS}/render-view-expanded.png` });
    expect(errors).toEqual([]);
  });

  test("UAT 7: surfaces in dark mode (screenshots)", async ({ page }) => {
    await setup(
      page,
      async (body, route) => {
        await fulfillSse(
          route,
          sse(CONTRACT_LIST_SSE, liveConfirmCard(), content("Contracts and a pending write."), done())
        );
      },
      "dark"
    );
    await openAndAsk(page, "show my contracts and approve INV-0042");
    await expect(page.getByText("Confirm: Contracts invoice approve")).toBeVisible({ timeout: 60_000 });
    await expect(page.getByText("Contracts (1)")).toBeVisible();
    await page.screenshot({ path: `${SCREENSHOTS}/surfaces-dark.png` });
  });
});
