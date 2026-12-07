import React, { useMemo, useRef } from "react";
import { CATALOG, childIds, type CatalogContext } from "./catalog";
import { hasOwn, isPlainObject, resolvePointer } from "./resolvePointer";
import type { A2uiComponent, SurfaceState } from "./surfaceStore";

// Only own keys of CATALOG render (per D-05); unknown types are dropped and logged.
export const MAX_RENDER_DEPTH = 12;

type Components = SurfaceState["components"];

// Parent of each component reachable from root, kept under the first parent that
// reaches it and at most MAX_RENDER_DEPTH levels deep. Cycles, shared children,
// missing ids and over-deep chains get no entry, so each id renders at most once.
const buildRenderTree = (components: Components): Map<string, string | null> => {
  const parents = new Map<string, string | null>();
  const visit = (id: string, parent: string | null, depth: number) => {
    if (depth > MAX_RENDER_DEPTH || parents.has(id) || !hasOwn(components, id)) {
      return;
    }
    parents.set(id, parent);
    for (const child of childIds(components[id])) visit(child, id, depth + 1);
  };
  visit("root", null, 1);
  return parents;
};

interface A2uiSurfaceProps {
  surface: SurfaceState;
  onAction?: (component: A2uiComponent) => void;
}

export const A2uiSurface: React.FC<A2uiSurfaceProps> = ({ surface, onAction }) => {
  const warned = useRef(new Set<string>());
  const tree = useMemo(() => buildRenderTree(surface.components), [surface.components]);
  const model = surface.dataModel;

  // `{"@path": pointer}` resolved against the data model; anything else (literals,
  // `@call`) is unresolved.
  const resolveBinding = (value: unknown): unknown =>
    isPlainObject(value) && typeof value["@path"] === "string"
      ? resolvePointer(model, value["@path"])
      : undefined;

  const resolveString = (value: unknown): string => {
    const resolved = typeof value === "string" ? value : resolveBinding(value);
    return typeof resolved === "string" ||
      typeof resolved === "number" ||
      typeof resolved === "boolean"
      ? String(resolved)
      : "";
  };

  const resolveBoolean = (value: unknown): boolean =>
    value === true || resolveBinding(value) === true;

  const renderNode = (id: unknown, parent: string | null): React.ReactNode => {
    if (typeof id !== "string" || !tree.has(id) || tree.get(id) !== parent) {
      return null;
    }
    const component = surface.components[id];
    if (!hasOwn(CATALOG, component.component)) {
      const key = `${surface.surfaceId}:${component.component}`;
      if (!warned.current.has(key)) {
        warned.current.add(key);
        console.warn("[a2ui] dropped unknown component type", component.component);
      }
      return null;
    }
    const Component = CATALOG[component.component];
    const ctx: CatalogContext = {
      surface,
      resolveString,
      resolveBoolean,
      resolveBinding,
      renderChild: (childId) => renderNode(childId, id),
      onAction,
    };
    return <Component component={component} ctx={ctx} />;
  };

  return <>{renderNode("root", null)}</>;
};
