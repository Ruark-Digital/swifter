import React, { useEffect, useMemo, useRef, useState } from "react";
import { buildClientAction, type A2uiClientAction } from "./buildClientAction";
import { CATALOG, childIds, type CatalogContext } from "./catalog";
import { hasOwn, isPlainObject, resolvePointer } from "./resolvePointer";
import type { A2uiComponent, SurfaceState } from "./surfaceStore";

// Only own keys of CATALOG render (per D-05); unknown types are dropped and logged.
export const MAX_RENDER_DEPTH = 12;

// How often a live card re-checks its expiresAt (per D-08).
export const EXPIRY_TICK_MS = 30_000;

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
  onAction?: (action: A2uiClientAction) => Promise<void> | void;
}

const parseTime = (value: unknown): number =>
  typeof value === "string" ? Date.parse(value) : NaN;

export const A2uiSurface: React.FC<A2uiSurfaceProps> = ({ surface, onAction }) => {
  const warned = useRef(new Set<string>());
  const tree = useMemo(() => buildRenderTree(surface.components), [surface.components]);
  const model = surface.dataModel;

  // The data model the user clicked on. Any new data model (the server status
  // update) unlocks the buttons; the server data then decides via /inert.
  const [pendingModel, setPendingModel] = useState<object | null>(null);
  const pending = pendingModel === model;

  // The client clock only disables buttons; the server TTL is authoritative.
  const expiresAt = parseTime(model.expiresAt);
  const [now, setNow] = useState(() => Date.now());
  const expired = Number.isFinite(expiresAt) && now > expiresAt;
  useEffect(() => {
    if (!Number.isFinite(expiresAt) || expired) return;
    const timer = setInterval(() => setNow(Date.now()), EXPIRY_TICK_MS);
    return () => clearInterval(timer);
  }, [expiresAt, expired]);

  const inert = pending || expired || !onAction;

  // The only caller of onAction: a click on an enabled Button.
  const handleAction = (component: A2uiComponent) => {
    if (!onAction || pending) return;
    const clickedAt = Date.now();
    if (Number.isFinite(expiresAt) && clickedAt > expiresAt) {
      setNow(clickedAt);
      return;
    }
    const action = buildClientAction(surface, component, new Date(clickedAt));
    if (!action) return;
    setPendingModel(model);
    new Promise<void>((resolve) => resolve(onAction(action))).catch(() =>
      setPendingModel((current) => (current === model ? null : current))
    );
  };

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
      inert,
      onAction: handleAction,
    };
    return <Component component={component} ctx={ctx} />;
  };

  return <>{renderNode("root", null)}</>;
};
