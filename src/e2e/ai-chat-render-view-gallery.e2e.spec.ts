import { test, expect, Page } from "@playwright/test";
import { readFileSync } from "fs";
import path from "path";
import { fileURLToPath } from "url";
import {
  SCREENSHOTS,
  collectConsoleErrors,
  content,
  done,
  fulfillSse,
  setup,
  sse,
} from "./chatMocks";

// Screenshot gallery: render_view surfaces across several mocked conversations,
// themes and widths. Each scenario's a2ui frame was built by the real mcp
// renderView builders (fixtures/render-view-gallery.json).

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const GALLERY: Record<string, string> = JSON.parse(
  readFileSync(path.join(__dirname, "fixtures/render-view-gallery.json"), "utf8")
);

interface Turn {
  ask: string;
  reply: string;
  scenario: string;
}

// Answers each chat request with the next scripted turn.
const scripted = (turns: Turn[]) => {
  let i = 0;
  return async (_body: unknown, route: Parameters<typeof fulfillSse>[0]) => {
    const turn = turns[Math.min(i++, turns.length - 1)];
    await fulfillSse(route, sse(GALLERY[turn.scenario], content(turn.reply), done()));
  };
};

async function runConversation(
  page: Page,
  name: string,
  turns: Turn[],
  opts: { theme?: "light" | "dark"; expand?: boolean } = {}
) {
  const errors = collectConsoleErrors(page);
  await setup(page, scripted(turns), opts.theme ?? "light");
  await page.goto("http://localhost:5173/dashboard");
  await page.getByRole("button", { name: "Open SwiftPro Assistant" }).click();
  if (opts.expand) await page.locator("button:has(svg.lucide-expand)").click();

  const input = page.getByRole("textbox").last();
  for (const [index, turn] of turns.entries()) {
    await input.fill(turn.ask);
    await input.press("Enter");
    const surfaces = page.getByTestId("a2ui-surfaces");
    await expect(surfaces).toHaveCount(index + 1);
    const latest = surfaces.nth(index);
    await expect(page.getByText(turn.reply)).toBeVisible();
    await latest.evaluate((el) => el.closest("[data-chat-message]")?.scrollIntoView({ block: "start" }));
    await page.waitForTimeout(300); // let recharts finish its bar animation
    await page.screenshot({ path: path.join(SCREENSHOTS, `gallery-${name}-${index + 1}.png`) });
  }
  expect(errors).toEqual([]);
}

test.describe("render_view gallery", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("finance chat: invoices as table, chart, then detail", async ({ page }) => {
    await runConversation(page, "finance", [
      { ask: "Show my invoices", reply: "Here are your latest invoices.", scenario: "invoiceTable" },
      { ask: "Chart them by amount", reply: "Invoice amounts, charted.", scenario: "invoiceChart" },
      { ask: "Open the first one", reply: "Details for that invoice.", scenario: "invoiceDetail" },
    ]);
    // Brand navy bars in light mode.
    const bar = page.locator(".recharts-bar-rectangle path").first();
    await expect(bar).toHaveAttribute("fill", "var(--color-value)");
    expect(await bar.evaluate((el) => getComputedStyle(el).fill)).toBe("rgb(7, 0, 77)");
  });

  test("portfolio overview (expanded)", async ({ page }) => {
    await runConversation(
      page,
      "portfolio",
      [
        { ask: "How is my portfolio doing?", reply: "Your portfolio at a glance.", scenario: "portfolioStats" },
        { ask: "Chart the totals", reply: "Portfolio totals, charted.", scenario: "portfolioValue" },
      ],
      { expand: true }
    );
  });

  test("vendor spend (dark, expanded)", async ({ page }) => {
    await runConversation(
      page,
      "vendors-dark",
      [
        { ask: "Which vendors do we spend most with?", reply: "Spend by vendor.", scenario: "vendorSpendChart" },
        { ask: "List them", reply: "All vendors.", scenario: "vendorTable" },
      ],
      { theme: "dark", expand: true }
    );
    const bar = page.locator(".recharts-bar-rectangle path").first();
    expect(await bar.evaluate((el) => getComputedStyle(el).fill)).toBe("rgb(167, 139, 250)");
  });

  test("procurement: solicitations", async ({ page }) => {
    await runConversation(page, "procurement", [
      { ask: "Open solicitations?", reply: "Current solicitations.", scenario: "solicitationTable" },
      { ask: "Tell me about the first", reply: "Solicitation details.", scenario: "solicitationDetail" },
    ]);
  });

  test("RFI follow-up (dark)", async ({ page }) => {
    await runConversation(
      page,
      "rfi-dark",
      [
        { ask: "Any RFIs?", reply: "Recent RFIs.", scenario: "rfiTable" },
        { ask: "Chart them", reply: "RFIs, charted.", scenario: "rfiChart" },
      ],
      { theme: "dark" }
    );
  });
});

test.describe("render_view gallery (mobile)", () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test("mobile: stats then chart", async ({ page }) => {
    await runConversation(page, "mobile", [
      { ask: "Portfolio summary", reply: "Your portfolio at a glance.", scenario: "portfolioStats" },
      { ask: "Invoice amounts", reply: "Invoice amounts, charted.", scenario: "invoiceChart" },
    ]);
  });
});
