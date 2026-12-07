import React from "react";
import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import goldenFrameRaw from "../../__tests__/fixtures/contract-list.golden.sse?raw";
import MessageContainer from "../../components/MessageContainer";
import { A2uiSurface, MAX_RENDER_DEPTH } from "../A2uiSurface";
import { CATALOG } from "../catalog";
import {
  initialSurfaceStore,
  surfaceStoreReducer,
  SWIFTPRO_CATALOG_ID,
  type SurfaceState,
} from "../surfaceStore";

// Record the data handed to recharts; the real chart still renders.
const chartData = vi.hoisted(() => ({ last: undefined as unknown }));
vi.mock("recharts", async (importOriginal) => {
  const actual = await importOriginal<typeof import("recharts")>();
  const BarChart = (props: React.ComponentProps<typeof actual.BarChart>) => {
    chartData.last = props.data;
    return <actual.BarChart {...props} />;
  };
  return { ...actual, BarChart };
});

const surfaceFrom = (
  components: unknown[],
  dataModel: Record<string, unknown> = {}
): SurfaceState => {
  const state = surfaceStoreReducer(initialSurfaceStore, {
    type: "apply",
    messageId: "m1",
    messages: [
      {
        version: "1.0",
        createSurface: {
          surfaceId: "s1",
          catalogId: SWIFTPRO_CATALOG_ID,
          components,
          dataModel,
        },
      },
    ],
  });
  return state.surfaces.s1;
};

const goldenSurface = (): SurfaceState => {
  const dataLine = goldenFrameRaw
    .replace(/\r\n/g, "\n")
    .split("\n")
    .find((line) => line.startsWith("data: "));
  const payload = JSON.parse((dataLine ?? "").slice("data: ".length));
  const state = surfaceStoreReducer(initialSurfaceStore, {
    type: "apply",
    messageId: "m1",
    messages: payload.messages,
  });
  return Object.values(state.surfaces)[0];
};

const text = (id: string, value: unknown, extra: Record<string, unknown> = {}) => ({
  id,
  component: "Text",
  text: value,
  ...extra,
});

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  chartData.last = undefined;
});
afterEach(() => {
  warn.mockRestore();
});

const warnedAbout = (needle: string) =>
  warn.mock.calls.some((call) => call.map(String).join(" ").includes(needle));

describe("A2uiSurface catalog renderer", () => {
  it("renders the golden contract-list surface through the catalog", () => {
    render(<A2uiSurface surface={goldenSurface()} />);

    expect(screen.getByText("Contracts (1)")).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Contract" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Value" })).toBeInTheDocument();
    for (const cell of ["Waterfall Rider", "AIGCON003", "publish", "Deel", "USD 10,150"]) {
      expect(screen.getByRole("cell", { name: cell })).toBeInTheDocument();
    }
    expect(screen.getByText("Page 1, 10 per page")).toBeInTheDocument();
  });

  it("renders the 05-04 confirm card shape: values, status badge and two buttons", () => {
    const surface = surfaceFrom(
      [
        { id: "root", component: "Card", child: "body", title: "Confirm: Contracts invoice approve" },
        { id: "body", component: "Column", children: ["vals", "status", "btns"] },
        {
          id: "vals",
          component: "Table",
          rows: { "@path": "/values" },
          columns: [
            { key: "field", header: "Field" },
            { key: "value", header: "Value" },
          ],
        },
        { id: "status", component: "Badge", text: { "@path": "/statusLabel" }, tone: "secondary" },
        { id: "btns", component: "Row", children: ["ok", "no"] },
        {
          id: "ok",
          component: "Button",
          child: "okT",
          variant: "primary",
          disabled: { "@path": "/inert" },
          action: { event: { name: "confirm_write", context: { fingerprint: "f" } } },
        },
        text("okT", "Confirm"),
        {
          id: "no",
          component: "Button",
          child: "noT",
          variant: "secondary",
          disabled: { "@path": "/inert" },
          action: { event: { name: "cancel_write", context: { fingerprint: "f" } } },
        },
        text("noT", "Cancel"),
      ],
      {
        values: [{ field: "action", value: "approved" }],
        statusLabel: "Awaiting confirmation",
        inert: false,
      }
    );
    // Buttons are enabled only with an action handler (05-07).
    render(<A2uiSurface surface={surface} onAction={vi.fn()} />);

    expect(screen.getByText("Confirm: Contracts invoice approve")).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "approved" })).toBeInTheDocument();
    expect(screen.getByText("Awaiting confirmation")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Confirm" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeEnabled();
  });

  it("drops an unknown component type with a warning and renders its siblings", () => {
    const surface = surfaceFrom([
      { id: "root", component: "Column", children: ["frame", "sibling"] },
      { id: "frame", component: "Iframe", src: "https://example.com" },
      text("sibling", "sibling text"),
    ]);
    const { container } = render(<A2uiSurface surface={surface} />);

    expect(screen.getByText("sibling text")).toBeInTheDocument();
    expect(container.querySelector("iframe")).toBeNull();
    expect(warnedAbout("Iframe")).toBe(true);
  });

  it("renders markup in a string as literal text", () => {
    const markup = "<img src=x onerror=alert(1)>";
    const { container } = render(
      <A2uiSurface surface={surfaceFrom([text("root", markup)])} />
    );

    expect(screen.getByText(markup)).toBeInTheDocument();
    expect(container.querySelector("img")).toBeNull();
  });

  it("ignores hostile extra keys on a component", () => {
    const surface = surfaceFrom([
      text("root", "only text", {
        dangerouslySetInnerHTML: { __html: "<script>alert(1)</script>" },
        style: { color: "red" },
        onClick: "alert(1)",
        href: "javascript:alert(1)",
      }),
    ]);
    const { container } = render(<A2uiSurface surface={surface} />);

    expect(screen.getByText("only text")).toBeInTheDocument();
    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector("[style]")).toBeNull();
    expect(container.querySelector("[href]")).toBeNull();
    expect(container.querySelector("[onclick]")).toBeNull();
  });

  it("renders a self-referencing Column once", () => {
    const surface = surfaceFrom([
      { id: "root", component: "Column", children: ["root", "a"] },
      text("a", "once"),
    ]);
    render(<A2uiSurface surface={surface} />);

    expect(screen.getAllByText("once")).toHaveLength(1);
  });

  it("renders a child listed twice by the same container once", () => {
    const surface = surfaceFrom([
      { id: "root", component: "Column", children: ["a", "a", "b", "a"] },
      text("a", "repeated"),
      text("b", "single"),
    ]);
    render(<A2uiSurface surface={surface} />);

    expect(screen.getAllByText("repeated")).toHaveLength(1);
    expect(screen.getAllByText("single")).toHaveLength(1);
  });

  it("does not fan out nested Columns that repeat their child", () => {
    const components = Array.from({ length: 6 }, (_, i) => ({
      id: i === 0 ? "root" : `c${i}`,
      component: "Column",
      children: Array.from({ length: 50 }, () => (i === 5 ? "leaf" : `c${i + 1}`)),
    }));
    const surface = surfaceFrom([...components, text("leaf", "leaf once")]);
    const { container } = render(<A2uiSurface surface={surface} />);

    expect(container.querySelectorAll("div.flex-col")).toHaveLength(6);
    expect(screen.getAllByText("leaf once")).toHaveLength(1);
  });

  it("renders at most 12 levels of nested Columns", () => {
    const components = Array.from({ length: 20 }, (_, i) => ({
      id: i === 0 ? "root" : `c${i}`,
      component: "Column",
      children: [i === 19 ? "leaf" : `c${i + 1}`],
    }));
    const surface = surfaceFrom([...components, text("leaf", "too deep")]);
    const { container } = render(<A2uiSurface surface={surface} />);

    expect(MAX_RENDER_DEPTH).toBe(12);
    expect(container.querySelectorAll("div.flex-col")).toHaveLength(12);
    expect(screen.queryByText("too deep")).toBeNull();
  });

  it("renders nothing for a missing child id", () => {
    const surface = surfaceFrom([
      { id: "root", component: "Column", children: ["ghost", "a"] },
      text("a", "present"),
    ]);
    render(<A2uiSurface surface={surface} />);

    expect(screen.getByText("present")).toBeInTheDocument();
  });

  it("renders an empty string for an @call binding", () => {
    const { container } = render(
      <A2uiSurface surface={surfaceFrom([text("root", { "@call": "now" })])} />
    );

    expect(container.querySelector("p")?.textContent).toBe("");
  });

  it("renders nothing when the root is an unknown type", () => {
    const { container } = render(
      <A2uiSurface surface={surfaceFrom([{ id: "root", component: "Script" }])} />
    );

    expect(container.innerHTML).toBe("");
  });

  it("drops a table bound to more than 200 rows with a warning", () => {
    const rows = Array.from({ length: 201 }, (_, i) => ({ title: `row ${i}` }));
    const surface = surfaceFrom(
      [
        {
          id: "root",
          component: "Table",
          rows: { "@path": "/rows" },
          columns: [{ key: "title", header: "Title" }],
        },
      ],
      { rows }
    );
    const { container } = render(<A2uiSurface surface={surface} />);

    expect(container.querySelector("table")).toBeNull();
    expect(warn).toHaveBeenCalled();
  });

  it("renders only the first 12 of 13 table columns", () => {
    const columns = Array.from({ length: 13 }, (_, i) => ({ key: `k${i}`, header: `H${i}` }));
    const surface = surfaceFrom(
      [{ id: "root", component: "Table", rows: { "@path": "/rows" }, columns }],
      { rows: [{ k0: "a" }] }
    );
    render(<A2uiSurface surface={surface} />);

    expect(screen.getAllByRole("columnheader")).toHaveLength(12);
    expect(screen.queryByRole("columnheader", { name: "H12" })).toBeNull();
  });

  it("maps Badge tone destructive and falls back to secondary for an unknown tone", () => {
    const surface = surfaceFrom([
      { id: "root", component: "Row", children: ["bad", "odd"] },
      { id: "bad", component: "Badge", text: "Rejected", tone: "destructive" },
      { id: "odd", component: "Badge", text: "Odd", tone: "neon" },
    ]);
    render(<A2uiSurface surface={surface} />);

    expect(screen.getByText("Rejected").className).toContain("bg-red-500");
    expect(screen.getByText("Odd").className).toContain("bg-slate-100");
  });

  it("renders a bar chart and drops non-numeric points", () => {
    const surface = surfaceFrom(
      [
        {
          id: "root",
          component: "Chart",
          kind: "bar",
          series: { "@path": "/series" },
          label: "Invoices",
        },
      ],
      {
        series: [
          { label: "approved", value: 6 },
          { label: "pending", value: 4 },
          { label: "bad", value: "x" },
        ],
      }
    );
    const { container } = render(<A2uiSurface surface={surface} />);

    expect(container.querySelector("[data-chart]")).not.toBeNull();
    expect(chartData.last).toEqual([
      { label: "approved", value: 6 },
      { label: "pending", value: 4 },
    ]);
  });

  it("renders a Button with its child Text as the label and honors disabled", () => {
    const surface = surfaceFrom(
      [
        { id: "root", component: "Row", children: ["go"] },
        { id: "go", component: "Button", child: "goT", disabled: { "@path": "/inert" } },
        text("goT", "Go"),
      ],
      { inert: true }
    );
    render(<A2uiSurface surface={surface} />);

    const button = screen.getByRole("button", { name: "Go" });
    expect(button).toHaveAttribute("type", "button");
    expect(button).toBeDisabled();
  });
});

describe("MessageContainer surface fallback", () => {
  const renderMessage = (surface: SurfaceState) =>
    render(
      <MessageContainer
        id="m1"
        content="Hello"
        sender="ai"
        timestamp={new Date("2026-12-07T10:00:00Z")}
        surfaces={[surface]}
      />
    );

  it("keeps the markdown when a surface renderer throws", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const original = CATALOG.Text;
    CATALOG.Text = () => {
      throw new Error("boom");
    };
    try {
      renderMessage(surfaceFrom([text("root", "never shown")]));

      expect(screen.getByText("Hello")).toBeInTheDocument();
      expect(screen.queryByText("never shown")).toBeNull();
      expect(warnedAbout("[a2ui] surface render failed")).toBe(true);
    } finally {
      CATALOG.Text = original;
      error.mockRestore();
    }
  });

  it("keeps the markdown when the surface root is an unknown type", () => {
    renderMessage(surfaceFrom([{ id: "root", component: "Marquee" }]));

    expect(screen.getByText("Hello")).toBeInTheDocument();
    expect(screen.getByTestId("a2ui-surfaces").textContent).toBe("");
  });
});

describe("render_view stat_cards surface", () => {
  // The exact component shape the mcp render_view stat_cards layout emits.
  const statCards = (distribute: unknown = "equal") =>
    surfaceFrom(
      [
        { id: "root", component: "Card", child: "body", title: "Invoice status" },
        { id: "body", component: "Row", distribute, children: ["tile0", "tile1"] },
        { id: "tile0", component: "Card", child: "tcol0" },
        { id: "tcol0", component: "Column", gap: "sm", children: ["tlabel0", "tvalue0"] },
        text("tlabel0", { "@path": "/tiles/0/label" }, { variant: "caption" }),
        text("tvalue0", { "@path": "/tiles/0/value" }, { variant: "metric" }),
        { id: "tile1", component: "Card", child: "tcol1" },
        { id: "tcol1", component: "Column", gap: "sm", children: ["tlabel1", "tvalue1"] },
        text("tlabel1", { "@path": "/tiles/1/label" }, { variant: "caption" }),
        text("tvalue1", { "@path": "/tiles/1/value" }, { variant: "metric" }),
      ],
      { tiles: [{ label: "Approved", value: "6" }, { label: "Pending", value: "4" }] }
    );

  it("renders one tile per bound label and value, with the metric style", () => {
    render(<A2uiSurface surface={statCards()} />);
    expect(screen.getByText("Invoice status")).toBeInTheDocument();
    expect(screen.getByText("Approved")).toBeInTheDocument();
    const value = screen.getByText("6");
    expect(value.className).toContain("text-xl");
    expect(value.className).toContain("tabular-nums");
    expect(screen.getByText("4")).toBeInTheDocument();
  });

  it("spreads tiles evenly only for distribute equal; anything else packs by content", () => {
    const { container, unmount } = render(<A2uiSurface surface={statCards()} />);
    const row = container.querySelector(".flex-row") as HTMLElement;
    expect(row.className).toContain("[&>*]:flex-1");
    unmount();
    const other = render(<A2uiSurface surface={statCards("evil; color:red")} />);
    const packed = other.container.querySelector(".flex-row") as HTMLElement;
    expect(packed.className).not.toContain("flex-1");
    expect(packed.className).toContain("items-center");
  });
});
