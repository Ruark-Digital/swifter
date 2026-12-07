// A2UI spec pinned: v1.0 (https://a2ui.org/specification/v1.0-a2ui/). Catalog swiftpro.tech:chat/v1. Do not mix versions.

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

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export const hasOwn = (obj: object, key: string): boolean =>
  Object.prototype.hasOwnProperty.call(obj, key);

// Build a surface from a createSurface message, or return the drop reason.
const createSurfaceFrom = (
  message: unknown,
  state: SurfaceStoreState,
  messageId: string
): SurfaceState | string => {
  if (!isPlainObject(message)) return "not an object";
  if (message.version !== A2UI_VERSION) return "unsupported version";
  const create = message.createSurface;
  if (!isPlainObject(create)) return "unsupported message type";
  const { surfaceId, catalogId, components, dataModel } = create;
  if (typeof surfaceId !== "string" || !surfaceId) return "missing surfaceId";
  if (hasOwn(state.surfaces, surfaceId)) return "duplicate surfaceId";
  if (catalogId !== SWIFTPRO_CATALOG_ID) return "unsupported catalog";
  if (!Array.isArray(components)) return "components is not an array";

  const byId: Record<string, A2uiComponent> = Object.create(null);
  for (const component of components) {
    if (
      isPlainObject(component) &&
      typeof component.id === "string" &&
      typeof component.component === "string"
    ) {
      byId[component.id] = component as A2uiComponent;
    }
  }

  return {
    surfaceId,
    messageId,
    seq: state.nextSeq,
    catalogId,
    components: byId,
    dataModel: isPlainObject(dataModel) ? dataModel : {},
  };
};

export const surfaceStoreReducer = (
  state: SurfaceStoreState,
  action: SurfaceStoreAction
): SurfaceStoreState => {
  if (action.type === "reset") return initialSurfaceStore;
  if (action.type !== "apply" || !Array.isArray(action.messages)) return state;

  let next = state;
  for (const message of action.messages) {
    const result = createSurfaceFrom(message, next, action.messageId);
    if (typeof result === "string") {
      console.warn("[a2ui] dropped message", result);
      continue;
    }
    const surfaces: Record<string, SurfaceState> = Object.assign(
      Object.create(null),
      next.surfaces
    );
    surfaces[result.surfaceId] = result;
    next = { surfaces, nextSeq: next.nextSeq + 1 };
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
