import { Page, Route } from "@playwright/test";
import path from "path";
import { fileURLToPath } from "url";

// Shared mocks for the AI chat browser specs: a seeded isAi user, empty REST
// responses and a scripted chat endpoint that streams SSE frames.

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const BASE_URL = "http://localhost:5173";
export const SCREENSHOTS = path.resolve(__dirname, "../../test-results/a2ui-screens");

export const sse = (...events: Array<[string, unknown] | string>) =>
  events
    .map((e) => (typeof e === "string" ? e.trimEnd() + "\n\n" : `event: ${e[0]}\ndata: ${JSON.stringify(e[1])}\n\n`))
    .join("");

export const content = (text: string): [string, unknown] => ["content", { content: text }];
export const done = (extra: Record<string, unknown> = {}): [string, unknown] => [
  "done",
  { finished: true, toolsUsed: [], totalToolCalls: 0, agentTurns: 1, ...extra },
];

export type ChatHandler = (body: any, route: Route) => Promise<void>;

export async function setup(page: Page, chat: ChatHandler, theme: "light" | "dark" = "light") {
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

export const fulfillSse = (route: Route, body: string) =>
  route.fulfill({ status: 200, headers: { "Content-Type": "text/event-stream" }, body });

export async function openAndAsk(page: Page, question: string) {
  await page.goto(`${BASE_URL}/dashboard`);
  await page.getByRole("button", { name: "Open SwiftPro Assistant" }).click();
  const input = page.getByRole("textbox").last();
  await input.fill(question);
  await input.press("Enter");
}

export function collectConsoleErrors(page: Page, allow: RegExp[] = []) {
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
