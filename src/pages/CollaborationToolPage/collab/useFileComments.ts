import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getRequest, patchRequest, postRequest } from "@/lib/axiosInstance";
import type { Mentionable } from "./useContractMentionables";

/**
 * Rich comment shape used by the collaboration tool — supports threading,
 * redline linkage and @mentions.
 */
export type FileCommentRich = {
  id: string;
  author: string;
  createdAt: string;
  content: string;
  redlineId?: string | null;
  redlineKind?: "insertion" | "deletion" | null;
  /** SuperDoc document-comment id this comment is anchored to (click-to-scroll). */
  anchorCommentId?: string | null;
  mentions?: Mentionable[];
  /** Id the client generated before the server assigned `_id` (kept so a
   *  reply / marker created against it still resolves after a refetch). */
  clientId?: string;
  /** Root comment this one replies to (thread convention, see commentThreads). */
  replyTo?: string | null;
  /** Marker comments: resolve / reopen a thread, or delete one comment. */
  action?: "resolve" | "reopen" | "delete" | "edit";
  /** True once the text was changed (PATCH sets it in the stored metadata;
   *  a legacy edit marker sets it client-side). */
  edited?: boolean;
  /** The comment a marker applies to. */
  target?: string | null;
  /**
   * True for comments imported from the .docx (`comment:<id>` location, no
   * sentinel JSON). Word writes `w:date` as the author's local wall-clock time
   * with a misleading `Z` suffix, so `createdAt` must be shown as-is in UTC
   * rather than converted to the viewer's zone.
   */
  wallClock?: boolean;
};

/**
 * Format a comment timestamp for the feed. Wall-clock (docx-imported) dates
 * are rendered in UTC so they match the clock time Word shows; true-UTC
 * in-app dates are converted to the viewer's zone.
 */
export const formatCommentTimestamp = (
  value?: string | Date,
  wallClock?: boolean,
) => {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    day: "2-digit",
    month: "short",
    year: "numeric",
    ...(wallClock ? { timeZone: "UTC" } : {}),
  }).format(date);
};

/**
 * Wire shape the backend `/file-comment/{fileId}` endpoint accepts/returns.
 * Per the live API each item is `{ author, text, date, _id }` — `_id` is
 * assigned by the server on insert and is stable across refetches.
 */
type FileCommentWire = {
  author: string;
  text: string;
  date: string;
  _id?: string;
  /**
   * Where the comment is anchored in the document, as SuperDoc records it —
   * e.g. `"comment:111"` for a native document comment. Present on comments
   * created in the editor (not the sentinel-JSON rich comments this client
   * writes). We derive the click-to-scroll anchor from it.
   */
  location?: string;
};

/**
 * Extract the SuperDoc comment entity id from a wire `location`. Only
 * `comment:<id>` locations yield an anchor (the id `navigateTo` scrolls to);
 * anything else (or absent) → null.
 */
export const anchorCommentIdFromLocation = (
  location: unknown,
): string | null => {
  if (typeof location !== "string") return null;
  const prefix = "comment:";
  if (!location.startsWith(prefix)) return null;
  const id = location.slice(prefix.length);
  return id.length > 0 ? id : null;
};

/**
 * Sentinel used to round-trip rich metadata inside the `text` field.
 * If `text` is JSON with this marker we decode the rich fields; otherwise
 * the comment is treated as plain content (legacy / non-collab clients).
 */
const SENTINEL_KEY = "__ct__";

const encodeRichToWire = (rich: FileCommentRich): FileCommentWire => {
  // Keep the client id once the server assigned `_id`, so replies and markers
  // that point at it still resolve after an edit rewrites the text.
  const meta: Record<string, unknown> = {
    [SENTINEL_KEY]: 1,
    id: rich.clientId ?? rich.id,
  };
  if (rich.redlineId) meta.redlineId = rich.redlineId;
  if (rich.redlineKind) meta.redlineKind = rich.redlineKind;
  if (rich.anchorCommentId) meta.anchorCommentId = rich.anchorCommentId;
  if (rich.mentions && rich.mentions.length > 0) meta.mentions = rich.mentions;
  if (rich.replyTo) meta.replyTo = rich.replyTo;
  if (rich.action && rich.target) {
    meta.action = rich.action;
    meta.target = rich.target;
  }
  if (rich.edited) meta.edited = 1;
  meta.content = rich.content;
  return {
    author: rich.author,
    date: rich.createdAt,
    text: JSON.stringify(meta),
  };
};

export const decodeWireToRich = (
  wire: FileCommentWire,
  index: number,
): FileCommentRich => {
  // Prefer the server-assigned `_id` so React keys stay stable across
  // refetches; fall back to the sentinel-embedded `id` (set client-side
  // for optimistic updates), then to a synthetic key.
  const fallbackId = wire._id || `${wire.date}-${index}`;
  // Editor-created comments carry their anchor in `location` (e.g. "comment:111")
  // rather than the sentinel JSON, so derive the click-to-scroll anchor from it.
  const locationAnchor = anchorCommentIdFromLocation(wire.location);
  const base: FileCommentRich = {
    id: fallbackId,
    author: wire.author || "Unknown User",
    createdAt: wire.date || new Date().toISOString(),
    content: wire.text ?? "",
    anchorCommentId: locationAnchor,
    wallClock: locationAnchor !== null,
  };

  if (typeof wire.text !== "string" || !wire.text.startsWith("{")) return base;

  try {
    const parsed = JSON.parse(wire.text);
    if (!parsed || parsed[SENTINEL_KEY] !== 1) return base;
    return {
      // Server `_id` takes precedence — it's the canonical identity.
      // The client-set sentinel `id` is only used when the wire item
      // has no `_id` (e.g., optimistic local entries before save).
      id: wire._id || (typeof parsed.id === "string" ? parsed.id : base.id),
      author: base.author,
      createdAt: base.createdAt,
      content: typeof parsed.content === "string" ? parsed.content : "",
      redlineId: typeof parsed.redlineId === "string" ? parsed.redlineId : null,
      redlineKind:
        parsed.redlineKind === "insertion" || parsed.redlineKind === "deletion"
          ? parsed.redlineKind
          : null,
      anchorCommentId:
        typeof parsed.anchorCommentId === "string"
          ? parsed.anchorCommentId
          : locationAnchor,
      mentions: Array.isArray(parsed.mentions) ? parsed.mentions : undefined,
      clientId: typeof parsed.id === "string" ? parsed.id : undefined,
      replyTo: typeof parsed.replyTo === "string" ? parsed.replyTo : null,
      action:
        parsed.action === "resolve" ||
        parsed.action === "reopen" ||
        parsed.action === "delete" ||
        parsed.action === "edit"
          ? parsed.action
          : undefined,
      target: typeof parsed.target === "string" ? parsed.target : null,
      edited: parsed.edited === 1 ? true : undefined,
      wallClock: base.wallClock,
    };
  } catch {
    return base;
  }
};

type FileCommentListResponse = {
  status?: number;
  message?: string;
  // Live API shape: `data` is the container document for the file with a
  // `comments` array (plural). Older swagger drafts called it `comment`
  // (singular) — we accept either for safety.
  data?: {
    _id?: string;
    company?: string;
    file?: string;
    comments?: FileCommentWire[];
    comment?: FileCommentWire[];
  } | null;
};

type FileCommentSaveResponse = FileCommentListResponse;

/**
 * Lists comments attached to a file via the public file-comment endpoint.
 * Swagger: GET /file-comment/{fileId}
 */
export function useFileComments(fileId: string | undefined) {
  return useQuery<FileCommentRich[]>({
    queryKey: ["file-comments", fileId],
    enabled: Boolean(fileId),
    staleTime: 5_000,
    // The other side's comments and replies must show up without a reload: poll
    // while the page is visible and refetch when the tab regains focus. (The
    // backend has no comment push channel; the collab socket carries only the
    // document and presence.)
    refetchInterval: 8_000,
    refetchOnWindowFocus: true,
    queryFn: async () => {
      if (!fileId) return [];
      const res = await getRequest({ url: `/contract/file-comment/${fileId}` });
      const body = res.data as FileCommentListResponse | undefined;
      const wire =
        body?.data?.comments ?? body?.data?.comment ?? [];
      return wire.map((w, i) => decodeWireToRich(w, i));
    },
  });
}

/**
 * Posts a rich comment to the file-comment endpoint.
 * Swagger: POST /file-comment/{fileId} body { author, text, date }
 */
export function useAddFileComment(fileId: string | undefined) {
  const qc = useQueryClient();
  return useMutation<FileCommentRich, unknown, FileCommentRich>({
    mutationKey: ["file-comments-add", fileId],
    mutationFn: async (rich) => {
      if (!fileId) throw new Error("fileId required");
      const wire = encodeRichToWire(rich);
      await postRequest({ url: `/contract/file-comment/${fileId}`, payload: wire });
      return rich;
    },
    onSuccess: (rich) => {
      qc.setQueryData<FileCommentRich[] | undefined>(
        ["file-comments", fileId],
        (prev) => (prev ? [rich, ...prev] : [rich]),
      );
      qc.invalidateQueries({ queryKey: ["file-comments", fileId] });
    },
  });
}

/**
 * Edits one stored comment in place.
 * Swagger: PATCH /file-comment/{fileId}/{commentId} body { text }
 * The new text is written with the same metadata (thread, redline, mentions)
 * plus `edited`, so the "edited" marker survives a reload.
 */
export function useEditFileComment(fileId: string | undefined) {
  const qc = useQueryClient();
  return useMutation<
    FileCommentRich,
    unknown,
    { comment: FileCommentRich; text: string }
  >({
    mutationKey: ["file-comments-edit", fileId],
    mutationFn: async ({ comment, text }) => {
      if (!fileId) throw new Error("fileId required");
      const next: FileCommentRich = { ...comment, content: text, edited: true };
      await patchRequest({
        url: `/contract/file-comment/${fileId}/${comment.id}`,
        payload: { text: encodeRichToWire(next).text },
      });
      return next;
    },
    onSuccess: (next) => {
      qc.setQueryData<FileCommentRich[] | undefined>(
        ["file-comments", fileId],
        (prev) => prev?.map((c) => (c.id === next.id ? next : c)),
      );
      qc.invalidateQueries({ queryKey: ["file-comments", fileId] });
    },
  });
}

export type { FileCommentSaveResponse };
