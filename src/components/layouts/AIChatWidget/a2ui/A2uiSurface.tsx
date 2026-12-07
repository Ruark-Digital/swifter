import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { hasOwn, type SurfaceState } from "./surfaceStore";

// Surface data is untrusted: every string is rendered as a React text child.
// Props are picked explicitly (never spread), no raw HTML, no evaluation.

const FORBIDDEN_SEGMENTS = new Set(["__proto__", "constructor", "prototype"]);

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

// Walk a JSON Pointer through own properties only.
const lookupPath = (model: Record<string, unknown>, pointer: string): unknown => {
  if (!pointer.startsWith("/")) return undefined;
  let current: unknown = model;
  for (const segment of pointer.slice(1).split("/")) {
    if (FORBIDDEN_SEGMENTS.has(segment)) return undefined;
    if (typeof current !== "object" || current === null) return undefined;
    if (!hasOwn(current, segment)) return undefined;
    current = (current as Record<string, unknown>)[segment];
  }
  return current;
};

// A literal value, or `{"@path": "/pointer"}` resolved against the data model.
const resolveValue = (value: unknown, model: Record<string, unknown>): unknown => {
  if (isPlainObject(value) && typeof value["@path"] === "string") {
    return lookupPath(model, value["@path"]);
  }
  return value;
};

const resolveString = (value: unknown, model: Record<string, unknown>): string => {
  const resolved = resolveValue(value, model);
  return typeof resolved === "string" ? resolved : "";
};

const cellText = (row: Record<string, unknown>, key: string): string => {
  if (!hasOwn(row, key)) return "";
  const value = row[key];
  return typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
    ? String(value)
    : "";
};

interface TableColumn {
  key: string;
  header: string;
  align?: string;
}

const toColumns = (value: unknown): TableColumn[] =>
  Array.isArray(value)
    ? value.filter(
        (col): col is TableColumn =>
          isPlainObject(col) &&
          typeof col.key === "string" &&
          typeof col.header === "string"
      )
    : [];

const renderComponent = (
  id: unknown,
  surface: SurfaceState,
  visited: Set<string>
): React.ReactNode => {
  if (typeof id !== "string" || visited.has(id)) return null;
  if (!hasOwn(surface.components, id)) return null;
  visited.add(id);

  const node = surface.components[id];
  const model = surface.dataModel;

  switch (node.component) {
    case "Card": {
      const title = resolveString(node.title, model);
      return (
        <Card className="shadow-none">
          {title && (
            <CardHeader className="p-3 pb-2">
              <CardTitle className="text-sm font-semibold">{title}</CardTitle>
            </CardHeader>
          )}
          <CardContent className={cn("p-3", title && "pt-0")}>
            {renderComponent(node.child, surface, visited)}
          </CardContent>
        </Card>
      );
    }
    case "Column": {
      const children = Array.isArray(node.children) ? node.children : [];
      return (
        <div className="flex flex-col gap-2">
          {children.map((childId, index) => (
            <React.Fragment key={index}>
              {renderComponent(childId, surface, visited)}
            </React.Fragment>
          ))}
        </div>
      );
    }
    case "Text": {
      const text = resolveString(node.text, model);
      return (
        <p
          className={
            node.variant === "caption"
              ? "text-xs text-muted-foreground"
              : "text-sm"
          }
        >
          {text}
        </p>
      );
    }
    case "Table": {
      const columns = toColumns(node.columns);
      const rowsValue = resolveValue(node.rows, model);
      const rows = Array.isArray(rowsValue) ? rowsValue.filter(isPlainObject) : [];
      return (
        <Table className="text-xs">
          <TableHeader>
            <TableRow>
              {columns.map((col) => (
                <TableHead
                  key={col.key}
                  className={cn("h-8 px-2", col.align === "right" && "text-right")}
                >
                  {col.header}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row, rowIndex) => (
              <TableRow key={rowIndex}>
                {columns.map((col) => (
                  <TableCell
                    key={col.key}
                    className={cn("px-2 py-1.5", col.align === "right" && "text-right")}
                  >
                    {cellText(row, col.key)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      );
    }
    default:
      return null;
  }
};

export const A2uiSurface: React.FC<{ surface: SurfaceState }> = ({ surface }) => (
  <>{renderComponent("root", surface, new Set<string>())}</>
);
