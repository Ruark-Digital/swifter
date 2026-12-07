// Catalog swiftpro.tech:chat/v1. Surface data is untrusted: every component reads
// only its own named props, maps enums through fixed lookups, renders strings as
// React text children and never spreads component JSON onto an element.
import React from "react";
import { Bar, BarChart, XAxis } from "recharts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import {
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { hasOwn, isPlainObject } from "./resolvePointer";
import type { A2uiComponent, SurfaceState } from "./surfaceStore";

export const MAX_CHILDREN = 50;
export const MAX_TABLE_COLUMNS = 12;
export const MAX_TABLE_ROWS = 200;
export const MAX_CHART_POINTS = 50;

export interface CatalogContext {
  surface: SurfaceState;
  resolveString(value: unknown): string;
  resolveBoolean(value: unknown): boolean;
  resolveBinding(value: unknown): unknown;
  renderChild(id: unknown): React.ReactNode;
  // True while a click is pending, after expiry, or with no action handler.
  inert: boolean;
  onAction?(component: A2uiComponent): void;
}

export interface CatalogProps {
  component: A2uiComponent;
  ctx: CatalogContext;
}

// Fixed-lookup enum mapping: anything not an own key of `map` gets `fallback`.
const pick = <V,>(map: Record<string, V>, key: unknown, fallback: V): V =>
  typeof key === "string" && hasOwn(map, key) ? map[key] : fallback;

// Repeated ids are dropped, so a child listed twice renders once and nested
// repeats cannot fan out into an exponential render.
const containerChildren = (component: A2uiComponent): string[] =>
  Array.isArray(component.children)
    ? Array.from(
        new Set(
          component.children
            .slice(0, MAX_CHILDREN)
            .filter((id): id is string => typeof id === "string")
        )
      )
    : [];

// Ids a component renders through ctx.renderChild, in order.
export const childIds = (component: A2uiComponent): string[] => {
  switch (component.component) {
    case "Card":
      return typeof component.child === "string" ? [component.child] : [];
    case "Column":
    case "Row":
      return containerChildren(component);
    default:
      return [];
  }
};

const CardView = ({ component, ctx }: CatalogProps) => {
  const title = ctx.resolveString(component.title);
  return (
    <Card className="w-full overflow-hidden rounded-xl shadow-none">
      {title && (
        <CardHeader className="px-4 pb-2 pt-3">
          <CardTitle className="text-sm font-semibold tracking-tight">{title}</CardTitle>
        </CardHeader>
      )}
      <CardContent className={cn("px-4 pb-3", title ? "pt-0" : "pt-3")}>
        {ctx.renderChild(component.child)}
      </CardContent>
    </Card>
  );
};

const GAP: Record<string, string> = { sm: "gap-2", md: "gap-3" };

const renderChildren = ({ component, ctx }: CatalogProps) =>
  containerChildren(component).map((id, index) => (
    <React.Fragment key={index}>{ctx.renderChild(id)}</React.Fragment>
  ));

const ColumnView = (props: CatalogProps) => (
  <div className={cn("flex flex-col", pick(GAP, props.component.gap, "gap-2"))}>
    {renderChildren(props)}
  </div>
);

// `distribute: "equal"` gives each child an equal share (stat tiles); the default
// packs children by content (button rows).
const DISTRIBUTE: Record<string, string> = {
  equal: "items-stretch [&>*]:min-w-[7.5rem] [&>*]:flex-1",
};

const RowView = (props: CatalogProps) => (
  <div
    className={cn(
      "flex flex-row flex-wrap",
      pick(DISTRIBUTE, props.component.distribute, "items-center"),
      pick(GAP, props.component.gap, "gap-2")
    )}
  >
    {renderChildren(props)}
  </div>
);

const TEXT_VARIANT: Record<string, string> = {
  body: "text-sm",
  caption: "text-xs text-muted-foreground",
  title: "text-sm font-semibold",
  metric: "text-xl font-semibold tabular-nums tracking-tight",
};

const TextView = ({ component, ctx }: CatalogProps) => (
  <p className={pick(TEXT_VARIANT, component.variant, TEXT_VARIANT.body)}>
    {ctx.resolveString(component.text)}
  </p>
);

type BadgeVariant = "default" | "secondary" | "destructive" | "outline";
const BADGE_TONE: Record<string, BadgeVariant> = {
  default: "default",
  secondary: "secondary",
  destructive: "destructive",
  outline: "outline",
};

const BadgeView = ({ component, ctx }: CatalogProps) => (
  <Badge className="w-fit" variant={pick(BADGE_TONE, component.tone, "secondary")}>
    {ctx.resolveString(component.text)}
  </Badge>
);

const BUTTON_VARIANT: Record<string, "default" | "outline"> = {
  primary: "default",
  secondary: "outline",
};

// The label is the text of the Text component named by `child`.
const buttonLabel = ({ component, ctx }: CatalogProps): string => {
  const { components } = ctx.surface;
  const labelId = component.child;
  if (typeof labelId !== "string" || !hasOwn(components, labelId)) return "";
  const label = components[labelId];
  return label.component === "Text" ? ctx.resolveString(label.text) : "";
};

const ButtonView = (props: CatalogProps) => {
  const { component, ctx } = props;
  const disabled = ctx.inert || ctx.resolveBoolean(component.disabled);
  return (
    <Button
      type="button"
      size="sm"
      variant={pick(BUTTON_VARIANT, component.variant, "default")}
      disabled={disabled}
      onClick={disabled ? undefined : () => ctx.onAction?.(component)}
    >
      {buttonLabel(props)}
    </Button>
  );
};

interface TableColumn {
  key: string;
  header: string;
  align?: unknown;
}

const toColumns = (value: unknown): TableColumn[] =>
  Array.isArray(value)
    ? value
        .filter(
          (col): col is TableColumn =>
            isPlainObject(col) &&
            typeof col.key === "string" &&
            typeof col.header === "string"
        )
        .slice(0, MAX_TABLE_COLUMNS)
    : [];

const cellText = (row: Record<string, unknown>, key: string): string => {
  if (!hasOwn(row, key)) return "";
  const value = row[key];
  return typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
    ? String(value)
    : "";
};

const TableView = ({ component, ctx }: CatalogProps) => {
  const rowsValue = ctx.resolveBinding(component.rows);
  const rows = Array.isArray(rowsValue) ? rowsValue : [];
  if (rows.length > MAX_TABLE_ROWS) {
    console.warn("[a2ui] dropped table: too many rows", rows.length);
    return null;
  }
  const columns = toColumns(component.columns);
  const caption = ctx.resolveString(component.caption);
  const alignRight = (col: TableColumn) =>
    col.align === "right" && "text-right tabular-nums";
  // The first column stays pinned while wider tables scroll sideways, so each
  // row keeps its label (e.g. the contract title) in view.
  const pinned = (index: number) =>
    index === 0 && "sticky left-0 z-[1] bg-card font-medium";
  return (
    <ScrollFade>
      <table className="w-full caption-bottom text-xs">
        {caption && <TableCaption className="mt-2 text-xs">{caption}</TableCaption>}
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            {columns.map((col, index) => (
              <TableHead
                key={index}
                className={cn(
                  "h-8 whitespace-nowrap px-2 text-[11px] font-semibold uppercase tracking-wide",
                  alignRight(col),
                  pinned(index)
                )}
              >
                {col.header}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.filter(isPlainObject).map((row, rowIndex) => (
            <TableRow key={rowIndex}>
              {columns.map((col, index) => (
                <TableCell
                  key={index}
                  className={cn(
                    "px-2 py-2",
                    index === 0 ? "min-w-[8rem]" : "whitespace-nowrap",
                    alignRight(col),
                    pinned(index)
                  )}
                >
                  {cellText(row, col.key)}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </table>
    </ScrollFade>
  );
};

// Horizontal scroller that fades whichever edge hides more columns, so a table
// wider than the chat column shows that it scrolls.
const ScrollFade = ({ children }: { children: React.ReactNode }) => {
  const ref = React.useRef<HTMLDivElement>(null);
  const [edges, setEdges] = React.useState({ left: false, right: false });
  const update = React.useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const left = el.scrollLeft > 1;
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
    setEdges((prev) =>
      prev.left === left && prev.right === right ? prev : { left, right }
    );
  }, []);
  React.useLayoutEffect(() => {
    update();
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [update]);
  return (
    <div className="relative">
      <div ref={ref} onScroll={update} className="overflow-x-auto">
        {children}
      </div>
      {edges.left && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-y-0 left-0 w-6 bg-gradient-to-r from-card to-transparent"
        />
      )}
      {edges.right && (
        <div
          aria-hidden
          data-testid="a2ui-table-more"
          className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-card to-transparent"
        />
      )}
    </div>
  );
};

interface ChartPoint {
  label: string;
  value: number;
}

const chartPoints = (value: unknown): ChartPoint[] =>
  Array.isArray(value)
    ? value
        .filter(
          (point): point is ChartPoint =>
            isPlainObject(point) &&
            typeof point.label === "string" &&
            typeof point.value === "number" &&
            Number.isFinite(point.value)
        )
        .slice(0, MAX_CHART_POINTS)
        .map(({ label, value }) => ({ label, value }))
    : [];

const ChartView = ({ component, ctx }: CatalogProps) => {
  if (component.kind !== "bar") return null;
  const data = chartPoints(ctx.resolveBinding(component.series));
  // Brand navy bars; in dark mode navy vanishes on the panel, so use the widget's violet accent.
  const config: ChartConfig = {
    value: {
      label: ctx.resolveString(component.label) || "Value",
      theme: { light: "#07004D", dark: "#a78bfa" },
    },
  };
  return (
    <ChartContainer config={config} className="aspect-auto h-40 w-full">
      <BarChart data={data}>
        <XAxis dataKey="label" tickLine={false} axisLine={false} />
        <ChartTooltip content={<ChartTooltipContent />} />
        <Bar dataKey="value" fill="var(--color-value)" radius={4} />
      </BarChart>
    </ChartContainer>
  );
};

export const CATALOG: Record<string, React.ComponentType<CatalogProps>> = {
  Card: CardView,
  Column: ColumnView,
  Row: RowView,
  Text: TextView,
  Badge: BadgeView,
  Button: ButtonView,
  Table: TableView,
  Chart: ChartView,
};
