import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as store from "../surfaceStore";
import {
  initialSurfaceStore,
  selectSurfacesByMessage,
  surfaceStoreReducer,
  SWIFTPRO_CATALOG_ID,
  type SurfaceStoreState,
} from "../surfaceStore";

const textComponent = (id: string, text = id) => ({ id, component: "Text", text });

const createMsg = (surfaceId: string, overrides: Record<string, unknown> = {}) => ({
  version: "1.0",
  createSurface: {
    surfaceId,
    catalogId: SWIFTPRO_CATALOG_ID,
    components: [
      { id: "root", component: "Column", children: ["a"] },
      textComponent("a", "first"),
    ],
    dataModel: { status: "pending", statusLabel: "Awaiting confirmation" },
    ...overrides,
  },
});

const apply = (
  state: SurfaceStoreState,
  messages: unknown[],
  messageId = "m1"
): SurfaceStoreState =>
  surfaceStoreReducer(state, { type: "apply", messageId, messages });

const created = (surfaceId = "s1", messageId = "m1") =>
  apply(initialSurfaceStore, [createMsg(surfaceId)], messageId);

const manyTexts = (count: number) => [
  { id: "root", component: "Column", children: [] },
  ...Array.from({ length: count - 1 }, (_, i) => textComponent(`t${i}`)),
];

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  warn = vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  warn.mockRestore();
});

const droppedWarned = () =>
  expect(warn).toHaveBeenCalledWith("[a2ui] dropped message", expect.any(String));

describe("surfaceStoreReducer: createSurface", () => {
  it("exports MAX_COMPONENTS = 300", () => {
    expect(store.MAX_COMPONENTS).toBe(300);
  });

  it("creates a surface with its components, data model and owning message", () => {
    const state = created("s1", "m1");
    const surface = state.surfaces.s1;
    expect(surface.messageId).toBe("m1");
    expect(Object.keys(surface.components).sort()).toEqual(["a", "root"]);
    expect(surface.dataModel.status).toBe("pending");
  });

  it("rejects version 0.8", () => {
    const msg = { ...createMsg("s1"), version: "0.8" };
    expect(apply(initialSurfaceStore, [msg])).toBe(initialSurfaceStore);
    droppedWarned();
  });

  it("rejects a message with two operation keys", () => {
    const msg = { ...createMsg("s1"), deleteSurface: { surfaceId: "s1" } };
    expect(apply(initialSurfaceStore, [msg])).toBe(initialSurfaceStore);
    droppedWarned();
  });

  it("rejects another catalogId", () => {
    const msg = createMsg("s1", { catalogId: "https://a2ui.org/basic_catalog.json" });
    expect(apply(initialSurfaceStore, [msg])).toBe(initialSurfaceStore);
    droppedWarned();
  });

  it("rejects more than 300 components", () => {
    const ok = createMsg("s1", { components: manyTexts(300) });
    expect(Object.keys(apply(initialSurfaceStore, [ok]).surfaces)).toEqual(["s1"]);

    const tooMany = createMsg("s2", { components: manyTexts(301) });
    expect(apply(initialSurfaceStore, [tooMany])).toBe(initialSurfaceStore);
    droppedWarned();
  });

  it("rejects a surface with no root component", () => {
    const msg = createMsg("s1", { components: [textComponent("a")] });
    expect(apply(initialSurfaceStore, [msg])).toBe(initialSurfaceStore);
    const empty = createMsg("s2", { components: [] });
    expect(apply(initialSurfaceStore, [empty])).toBe(initialSurfaceStore);
    droppedWarned();
  });

  it("rejects duplicate component ids", () => {
    const msg = createMsg("s1", {
      components: [
        { id: "root", component: "Column", children: ["a"] },
        textComponent("a", "one"),
        textComponent("a", "two"),
      ],
    });
    expect(apply(initialSurfaceStore, [msg])).toBe(initialSurfaceStore);
    droppedWarned();
  });

  it("ignores a second createSurface for a known surfaceId and keeps the original", () => {
    const first = created("s1", "m1");
    const again = createMsg("s1", {
      components: [textComponent("root", "replacement")],
    });
    const next = apply(first, [again], "m2");

    expect(next).toBe(first);
    expect(next.surfaces.s1.messageId).toBe("m1");
    expect(next.surfaces.s1.components.a).toBeDefined();
    droppedWarned();
  });

  it("keeps two different surfaceIds on one message as two surfaces", () => {
    const state = apply(initialSurfaceStore, [createMsg("s1"), createMsg("s2")]);
    expect(selectSurfacesByMessage(state).m1.map((s) => s.surfaceId)).toEqual(["s1", "s2"]);
  });
});

describe("surfaceStoreReducer: updateComponents", () => {
  const update = (surfaceId: string, components: unknown[]) => ({
    version: "1.0",
    updateComponents: { surfaceId, components },
  });

  it("replaces components by id and adds new ones", () => {
    const next = apply(created(), [
      update("s1", [
        { id: "root", component: "Column", children: ["a", "b"] },
        textComponent("a", "changed"),
        textComponent("b", "added"),
      ]),
    ]);
    const components = next.surfaces.s1.components;
    expect(components.root.children).toEqual(["a", "b"]);
    expect(components.a.text).toBe("changed");
    expect(components.b.text).toBe("added");
  });

  it("is ignored for an unknown surfaceId", () => {
    const state = created();
    expect(apply(state, [update("nope", [textComponent("x")])])).toBe(state);
    droppedWarned();
  });

  it("is ignored when the result would exceed 300 components", () => {
    const state = created();
    const extra = Array.from({ length: 299 }, (_, i) => textComponent(`x${i}`));
    expect(apply(state, [update("s1", extra)])).toBe(state);
    droppedWarned();
  });
});

describe("surfaceStoreReducer: updateDataModel", () => {
  const dataUpdate = (surfaceId: string, body: Record<string, unknown>) => ({
    version: "1.0",
    updateDataModel: { surfaceId, ...body },
  });

  it("changes only the key at the path", () => {
    const state = created();
    const next = apply(state, [dataUpdate("s1", { path: "/status", value: "confirmed" })]);
    const dataModel = next.surfaces.s1.dataModel;
    expect(dataModel.status).toBe("confirmed");
    expect(dataModel.statusLabel).toBe("Awaiting confirmation");
    expect(Object.keys(dataModel).sort().join(",")).toBe("status,statusLabel");
    expect(state.surfaces.s1.dataModel.status).toBe("pending");
  });

  it("replaces the model for path / with an object", () => {
    const next = apply(created(), [dataUpdate("s1", { path: "/", value: { fresh: 1 } })]);
    expect(next.surfaces.s1.dataModel).toEqual({ fresh: 1 });
  });

  it("is ignored for an unknown surfaceId", () => {
    const state = created();
    expect(apply(state, [dataUpdate("nope", { path: "/x", value: 1 })])).toBe(state);
    droppedWarned();
  });

  it("never moves a surface to a different message", () => {
    const next = apply(
      created("s1", "m1"),
      [dataUpdate("s1", { path: "/status", value: "confirmed" })],
      "m2"
    );
    expect(next.surfaces.s1.messageId).toBe("m1");
    expect(selectSurfacesByMessage(next).m2).toBeUndefined();
  });

  it("does not pollute Object.prototype through a blocked path", () => {
    apply(created(), [dataUpdate("s1", { path: "/__proto__/polluted", value: true })]);
    expect(({} as any).polluted).toBeUndefined();
  });
});

describe("surfaceStoreReducer: deleteSurface and reset", () => {
  it("deleteSurface removes the surface", () => {
    const state = apply(initialSurfaceStore, [createMsg("s1"), createMsg("s2")]);
    const next = apply(state, [{ version: "1.0", deleteSurface: { surfaceId: "s1" } }]);
    expect(Object.keys(next.surfaces)).toEqual(["s2"]);
  });

  it("reset clears every surface", () => {
    const state = apply(initialSurfaceStore, [createMsg("s1"), createMsg("s2")]);
    const next = surfaceStoreReducer(state, { type: "reset" });
    expect(Object.keys(next.surfaces)).toEqual([]);
    expect(selectSurfacesByMessage(next)).toEqual({});
  });
});

describe("surfaceStoreReducer: robustness and ordering", () => {
  it("never throws for junk messages", () => {
    const junk: unknown[] = [
      null,
      42,
      "x",
      [],
      { version: "1.0" },
      { version: "1.0", createSurface: null },
      { version: "1.0", updateComponents: { surfaceId: "s1", components: "x" } },
      { version: "1.0", updateDataModel: { surfaceId: "s1", path: 7, value: 1 } },
      { version: "1.0", deleteSurface: {} },
      { version: "1.0", callRendererFunction: {} },
    ];
    const state = created();
    expect(() => apply(state, junk)).not.toThrow();
    expect(apply(state, junk)).toBe(state);
  });

  it("keeps arrival order when an older message's surface is updated", () => {
    let state = apply(initialSurfaceStore, [createMsg("a")], "m1");
    state = apply(state, [createMsg("b"), createMsg("c")], "m2");
    state = apply(
      state,
      [{ version: "1.0", updateDataModel: { surfaceId: "a", path: "/status", value: "done" } }],
      "m2"
    );
    state = apply(
      state,
      [{ version: "1.0", updateDataModel: { surfaceId: "b", path: "/status", value: "done" } }],
      "m2"
    );

    const byMessage = selectSurfacesByMessage(state);
    expect(byMessage.m1.map((s) => s.surfaceId)).toEqual(["a"]);
    expect(byMessage.m2.map((s) => s.surfaceId)).toEqual(["b", "c"]);
  });
});
