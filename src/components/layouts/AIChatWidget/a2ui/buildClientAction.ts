import type { A2uiComponent, SurfaceState } from "./surfaceStore";

// A2UI v1.0 renderer-to-agent action.
export interface A2uiClientAction {
  name: string;
  surfaceId: string;
  sourceComponentId: string;
  timestamp: string;
  context: Record<string, string | number | boolean>;
  userMessage?: string;
}

// RED stub: replaced in the GREEN commit.
export function buildClientAction(
  _surface: SurfaceState,
  _component: A2uiComponent,
  _now: Date = new Date()
): A2uiClientAction | null {
  return null;
}
