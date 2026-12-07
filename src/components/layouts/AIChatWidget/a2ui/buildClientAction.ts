import { isPlainObject, resolvePointer } from "./resolvePointer";
import type { A2uiComponent, SurfaceState } from "./surfaceStore";

type Primitive = string | number | boolean;

// A2UI v1.0 renderer-to-agent action.
export interface A2uiClientAction {
  name: string;
  surfaceId: string;
  sourceComponentId: string;
  timestamp: string;
  context: Record<string, Primitive>;
  userMessage?: string;
}

const isPrimitive = (value: unknown): value is Primitive =>
  typeof value === "string" || typeof value === "number" || typeof value === "boolean";

// A literal primitive, or `{"@path": pointer}` resolved to a primitive; anything
// else (objects, `@call`, missing paths) is undefined.
const resolveValue = (surface: SurfaceState, value: unknown): Primitive | undefined => {
  const resolved =
    isPlainObject(value) && typeof value["@path"] === "string"
      ? resolvePointer(surface.dataModel, value["@path"])
      : value;
  return isPrimitive(resolved) ? resolved : undefined;
};

// Builds the action for a click on `component`, or null when it has no event name.
export function buildClientAction(
  surface: SurfaceState,
  component: A2uiComponent,
  now: Date = new Date()
): A2uiClientAction | null {
  const event = isPlainObject(component.action) ? component.action.event : undefined;
  if (!isPlainObject(event) || typeof event.name !== "string" || !event.name) {
    return null;
  }

  const context: Record<string, Primitive> = {};
  if (isPlainObject(event.context)) {
    for (const [key, value] of Object.entries(event.context)) {
      if (key === "__proto__") continue;
      const resolved = resolveValue(surface, value);
      if (resolved !== undefined) context[key] = resolved;
    }
  }

  const action: A2uiClientAction = {
    name: event.name,
    surfaceId: surface.surfaceId,
    sourceComponentId: component.id,
    timestamp: now.toISOString(),
    context,
  };
  const userMessage = resolveValue(surface, event.userMessage);
  if (typeof userMessage === "string" && userMessage) action.userMessage = userMessage;
  return action;
}
