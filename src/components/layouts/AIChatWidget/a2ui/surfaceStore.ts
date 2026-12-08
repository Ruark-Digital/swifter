// A2UI spec pinned: v1.0 (https://a2ui.org/specification/v1.0-a2ui/). Catalog swiftpro.tech:chat/v1. Do not mix versions.

import { hasOwn, isPlainObject, setPointer } from "./resolvePointer";

export const A2UI_VERSION = "1.0";
export const SWIFTPRO_CATALOG_ID = "swiftpro.tech:chat/v1";

export interface A2uiComponent {
  id: string;
  component: string;
  [prop: string]: unknown;
}

export interface A2uiMessage {
  version: string;
  createSurface?: {
    surfaceId: string;
    catalogId: string;
    components: unknown[];
    dataModel?: unknown;
  };
  updateComponents?: unknown;
  updateDataModel?: unknown;
  deleteSurface?: unknown;
}

// Payload of one `event: a2ui` SSE frame.
export interface A2uiEventPayload {
  tool?: string;
  tool_call_id?: string | null;
  messages: unknown[];
}

export interface SurfaceState {
  surfaceId: string;
  // Id of the assistant message whose stream created this surface.
  messageId: string;
  // Arrival order, used to render several surfaces of one message in order.
  seq: number;
  catalogId: string;
  components: Record<string, A2uiComponent>;
  dataModel: Record<string, unknown>;
}

export interface SurfaceStoreState {
  surfaces: Record<string, SurfaceState>;
  nextSeq: number;
}

export type SurfaceStoreAction =
  | { type: "apply"; messageId: string; messages: unknown[] }
  | { type: "reset" };

export const initialSurfaceStore: SurfaceStoreState = {
  surfaces: Object.create(null),
  nextSeq: 0,
};

// FE size limit per surface (RESEARCH pitfall 12).
export const MAX_COMPONENTS = 300;

export { hasOwn };

type Surfaces = Record<string, SurfaceState>;

// Null-prototype copy so ids like "__proto__" stay plain keys.
const copyRecord = <V>(record: Record<string, V>): Record<string, V> =>
  Object.assign(Object.create(null), record);

// Index well-formed components by id, or return the drop reason.
const indexComponents = (
  components: unknown[],
  into: Record<string, A2uiComponent>
): Record<string, A2uiComponent> | string => {
  const seen = new Set<string>();
  for (const component of components) {
    if (
      !isPlainObject(component) ||
      typeof component.id !== "string" ||
      typeof component.component !== "string"
    ) {
      continue;
    }
    if (seen.has(component.id)) return "duplicate component id";
    seen.add(component.id);
    into[component.id] = component as A2uiComponent;
  }
  if (Object.keys(into).length > MAX_COMPONENTS) return "too many components";
  return into;
};

const createSurface = (
  op: Record<string, unknown>,
  state: SurfaceStoreState,
  messageId: string
): SurfaceStoreState | string => {
  const { surfaceId, catalogId, components, dataModel } = op;
  if (typeof surfaceId !== "string" || !surfaceId) return "missing surfaceId";
  if (hasOwn(state.surfaces, surfaceId)) return "duplicate surfaceId";
  if (catalogId !== SWIFTPRO_CATALOG_ID) return "unsupported catalog";
  if (!Array.isArray(components)) return "components is not an array";
  if (components.length > MAX_COMPONENTS) return "too many components";

  const byId = indexComponents(components, Object.create(null));
  if (typeof byId === "string") return byId;
  if (!hasOwn(byId, "root")) return "missing root component";

  const surfaces: Surfaces = copyRecord(state.surfaces);
  surfaces[surfaceId] = {
    surfaceId,
    messageId,
    seq: state.nextSeq,
    catalogId,
    components: byId,
    dataModel: isPlainObject(dataModel) ? dataModel : {},
  };
  return { surfaces, nextSeq: state.nextSeq + 1 };
};

// Replace one known surface; messageId and seq never change after creation.
const withSurface = (
  state: SurfaceStoreState,
  surface: SurfaceState
): SurfaceStoreState => {
  const surfaces: Surfaces = copyRecord(state.surfaces);
  surfaces[surface.surfaceId] = surface;
  return { ...state, surfaces };
};

const knownSurface = (
  state: SurfaceStoreState,
  surfaceId: unknown
): SurfaceState | undefined =>
  typeof surfaceId === "string" && hasOwn(state.surfaces, surfaceId)
    ? state.surfaces[surfaceId]
    : undefined;

const updateComponents = (
  op: Record<string, unknown>,
  state: SurfaceStoreState
): SurfaceStoreState | string => {
  const surface = knownSurface(state, op.surfaceId);
  if (!surface) return "unknown surfaceId";
  if (!Array.isArray(op.components) || op.components.length === 0) {
    return "components is not a non-empty array";
  }
  if (op.components.length > MAX_COMPONENTS) return "too many components";
  const merged = indexComponents(op.components, copyRecord(surface.components));
  if (typeof merged === "string") return merged;
  return withSurface(state, { ...surface, components: merged });
};

const updateDataModel = (
  op: Record<string, unknown>,
  state: SurfaceStoreState
): SurfaceStoreState | string => {
  const surface = knownSurface(state, op.surfaceId);
  if (!surface) return "unknown surfaceId";
  const path = op.path === undefined ? "/" : op.path;
  if (typeof path !== "string") return "path is not a string";
  if (!hasOwn(op, "value")) return "missing value";
  const dataModel = setPointer(surface.dataModel, path, op.value);
  if (dataModel === surface.dataModel) return state;
  return withSurface(state, { ...surface, dataModel });
};

const deleteSurface = (
  op: Record<string, unknown>,
  state: SurfaceStoreState
): SurfaceStoreState | string => {
  const surface = knownSurface(state, op.surfaceId);
  if (!surface) return "unknown surfaceId";
  const surfaces: Surfaces = copyRecord(state.surfaces);
  delete surfaces[surface.surfaceId];
  return { ...state, surfaces };
};

// Apply one server message, or return the drop reason.
const applyMessage = (
  message: unknown,
  state: SurfaceStoreState,
  messageId: string
): SurfaceStoreState | string => {
  if (!isPlainObject(message)) return "not an object";
  if (message.version !== A2UI_VERSION) return "unsupported version";
  const keys = Object.keys(message).filter((key) => key !== "version");
  if (keys.length !== 1) return "expected exactly one operation";
  const [name] = keys;
  const op = message[name];
  if (!isPlainObject(op)) return "operation is not an object";
  switch (name) {
    case "createSurface":
      return createSurface(op, state, messageId);
    case "updateComponents":
      return updateComponents(op, state);
    case "updateDataModel":
      return updateDataModel(op, state);
    case "deleteSurface":
      return deleteSurface(op, state);
    default:
      return "unsupported message type";
  }
};

const dropMessage = (reason: string) => {
  console.warn("[a2ui] dropped message", reason);
};

export const surfaceStoreReducer = (
  state: SurfaceStoreState,
  action: SurfaceStoreAction
): SurfaceStoreState => {
  if (action.type === "reset") return initialSurfaceStore;
  if (action.type !== "apply" || !Array.isArray(action.messages)) return state;

  let next = state;
  for (const message of action.messages) {
    const result = applyMessage(message, next, action.messageId);
    if (typeof result === "string") dropMessage(result);
    else next = result;
  }
  return next;
};

// Surfaces grouped by owning assistant message, each list in arrival order.
export const selectSurfacesByMessage = (
  state: SurfaceStoreState
): Record<string, SurfaceState[]> => {
  const byMessage: Record<string, SurfaceState[]> = Object.create(null);
  for (const surface of Object.values(state.surfaces)) {
    (byMessage[surface.messageId] ??= []).push(surface);
  }
  for (const list of Object.values(byMessage)) {
    list.sort((a, b) => a.seq - b.seq);
  }
  return byMessage;
};
