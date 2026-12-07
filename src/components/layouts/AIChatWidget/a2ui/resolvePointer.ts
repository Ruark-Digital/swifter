// RFC 6901 JSON Pointer over untrusted surface data. Walks own properties only
// and never reads or writes __proto__, constructor or prototype.

export const MAX_POINTER_SEGMENTS = 32;

const BLOCKED_SEGMENTS = new Set(["__proto__", "constructor", "prototype"]);
const ARRAY_INDEX = /^(0|[1-9][0-9]*)$/;

export const hasOwn = (obj: object, key: string): boolean =>
  Object.prototype.hasOwnProperty.call(obj, key);

export const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

// Segments of a pointer ("" and "/" both mean the root), or null when invalid.
const parsePointer = (pointer: unknown): string[] | null => {
  if (typeof pointer !== "string") return null;
  if (pointer === "" || pointer === "/") return [];
  if (!pointer.startsWith("/")) return null;
  const segments = pointer
    .slice(1)
    .split("/")
    .map((segment) => segment.replace(/~1/g, "/").replace(/~0/g, "~"));
  return segments.length > MAX_POINTER_SEGMENTS ? null : segments;
};

export const resolvePointer = (root: unknown, pointer: string): unknown => {
  const segments = parsePointer(pointer);
  if (!segments) return undefined;
  let current = root;
  for (const segment of segments) {
    if (BLOCKED_SEGMENTS.has(segment)) return undefined;
    if (Array.isArray(current)) {
      if (!ARRAY_INDEX.test(segment) || Number(segment) >= current.length) {
        return undefined;
      }
      current = current[Number(segment)];
    } else if (isPlainObject(current) && hasOwn(current, segment)) {
      current = current[segment];
    } else {
      return undefined;
    }
  }
  return current;
};

const INVALID = Symbol("invalid");

// Copy-on-write set of `segments` under `node`; INVALID when a step is impossible.
const setIn = (node: unknown, segments: string[], value: unknown): unknown => {
  const [key, ...rest] = segments;
  const last = rest.length === 0;

  if (Array.isArray(node)) {
    if (!ARRAY_INDEX.test(key) || Number(key) > node.length) return INVALID;
    const index = Number(key);
    const copy = node.slice();
    if (last) {
      if (value === null) copy.splice(index, 1);
      else copy[index] = value;
      return copy;
    }
    const child = setIn(copy[index], rest, value);
    if (child === INVALID) return INVALID;
    copy[index] = child;
    return copy;
  }

  // Spread defines own data properties, so an existing own "__proto__" key is
  // copied as data and never changes the copy's prototype.
  const copy: Record<string, unknown> = isPlainObject(node) ? { ...node } : {};
  if (last) {
    if (value === null) delete copy[key];
    else copy[key] = value;
    return copy;
  }
  const child = setIn(hasOwn(copy, key) ? copy[key] : undefined, rest, value);
  if (child === INVALID) return INVALID;
  copy[key] = child;
  return copy;
};

export const setPointer = <T>(root: T, pointer: string, value: unknown): T => {
  const segments = parsePointer(pointer);
  if (!segments || segments.some((segment) => BLOCKED_SEGMENTS.has(segment))) {
    console.warn("[a2ui] blocked data model path", pointer);
    return root;
  }
  if (segments.length === 0) {
    if (isPlainObject(value)) return value as T;
    console.warn("[a2ui] data model root must be an object");
    return root;
  }
  const next = setIn(root, segments, value);
  if (next === INVALID) {
    console.warn("[a2ui] invalid data model path", pointer);
    return root;
  }
  return next as T;
};
