import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resolvePointer, setPointer } from "../resolvePointer";

const model = () => ({
  rows: [{ title: "Waterfall Rider" }, { title: "Second" }],
  "a/b": 1,
  "m~n": 2,
  "~1": 3,
  nested: { status: "pending", keep: { deep: true } },
});

// Object nested `depth` levels under key "a", with "leaf" at the bottom.
const nestedA = (depth: number): Record<string, unknown> => {
  let node: unknown = "leaf";
  for (let i = 0; i < depth; i++) node = { a: node };
  return node as Record<string, unknown>;
};

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  warn = vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  warn.mockRestore();
});

describe("resolvePointer", () => {
  it("returns the root for an empty pointer and for /", () => {
    const root = model();
    expect(resolvePointer(root, "")).toBe(root);
    expect(resolvePointer(root, "/")).toBe(root);
  });

  it("walks objects and arrays", () => {
    expect(resolvePointer(model(), "/rows/0/title")).toBe("Waterfall Rider");
    expect(resolvePointer(model(), "/nested/status")).toBe("pending");
  });

  it("unescapes ~1 to / and ~0 to ~ in that order", () => {
    expect(resolvePointer(model(), "/a~1b")).toBe(1);
    expect(resolvePointer(model(), "/m~0n")).toBe(2);
    expect(resolvePointer(model(), "/~01")).toBe(3);
  });

  it("returns undefined for a missing segment", () => {
    expect(resolvePointer(model(), "/nope")).toBeUndefined();
    expect(resolvePointer(model(), "/rows/5/title")).toBeUndefined();
    expect(resolvePointer(model(), "/nested/status/x")).toBeUndefined();
  });

  it("returns undefined for __proto__, constructor and prototype segments", () => {
    const root = JSON.parse('{"__proto__":{"x":1},"constructor":{"x":2},"o":{"prototype":{"x":3}}}');
    expect(resolvePointer(root, "/__proto__/x")).toBeUndefined();
    expect(resolvePointer(root, "/constructor/x")).toBeUndefined();
    expect(resolvePointer(root, "/o/prototype/x")).toBeUndefined();
  });

  it("returns undefined for inherited properties", () => {
    expect(resolvePointer(model(), "/toString")).toBeUndefined();
    expect(resolvePointer(model(), "/rows/length")).toBeUndefined();
  });

  it("returns undefined for a non-digit array index", () => {
    expect(resolvePointer(model(), "/rows/x")).toBeUndefined();
    expect(resolvePointer(model(), "/rows/-1")).toBeUndefined();
    expect(resolvePointer(model(), "/rows/01")).toBeUndefined();
  });

  it("returns undefined beyond 32 segments", () => {
    expect(resolvePointer(nestedA(32), "/a".repeat(32))).toBe("leaf");
    expect(resolvePointer(nestedA(33), "/a".repeat(33))).toBeUndefined();
  });

  it("returns undefined for a pointer that does not start with /", () => {
    expect(resolvePointer(model(), "rows")).toBeUndefined();
    expect(resolvePointer(model(), 42 as unknown as string)).toBeUndefined();
  });
});

describe("setPointer", () => {
  it("returns a new root with copies along the path and leaves the input unchanged", () => {
    const root = model();
    const before = JSON.stringify(root);
    const next = setPointer(root, "/nested/status", "confirmed");

    expect(next).not.toBe(root);
    expect(next.nested).not.toBe(root.nested);
    expect(next.nested.status).toBe("confirmed");
    expect(next.nested.keep).toBe(root.nested.keep);
    expect(next.rows).toBe(root.rows);
    expect(JSON.stringify(root)).toBe(before);
  });

  it("writes into arrays by index", () => {
    const root = model();
    const next = setPointer(root, "/rows/1/title", "Changed");
    expect(Array.isArray(next.rows)).toBe(true);
    expect(next.rows[1].title).toBe("Changed");
    expect(root.rows[1].title).toBe("Second");
  });

  it("creates missing intermediate objects", () => {
    const next = setPointer({} as Record<string, unknown>, "/a/b", 1);
    expect(next).toEqual({ a: { b: 1 } });
  });

  it("deletes the key when value is null", () => {
    const root = model();
    const next = setPointer(root, "/nested/status", null);
    expect(Object.prototype.hasOwnProperty.call(next.nested, "status")).toBe(false);
    expect(root.nested.status).toBe("pending");
  });

  it("replaces the root when the pointer is / and the value is a plain object", () => {
    const replacement = { fresh: true };
    expect(setPointer(model(), "/", replacement)).toBe(replacement);
    expect(setPointer(model(), "", replacement)).toBe(replacement);
  });

  it("keeps the root when / is given a non-object value", () => {
    const root = model();
    expect(setPointer(root, "/", "x")).toBe(root);
    expect(setPointer(root, "/", [1])).toBe(root);
  });

  it("returns the original root unchanged and warns for a blocked segment", () => {
    const root = model();
    expect(setPointer(root, "/nested/constructor", 1)).toBe(root);
    expect(setPointer(root, "/prototype", 1)).toBe(root);
    expect(warn).toHaveBeenCalled();
  });

  it("never creates a property on Object.prototype", () => {
    const root = {};
    expect(setPointer(root, "/__proto__/polluted", true)).toBe(root);
    expect(setPointer(root, "/constructor/prototype/polluted", true)).toBe(root);
    expect(({} as any).polluted).toBeUndefined();
  });
});
