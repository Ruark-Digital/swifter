import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getRequest, postRequest } from "@/lib/axiosInstance";
import { parseBlobErrorBody } from "@/lib/apiErrorMessage";
import type { Version, VersionKind } from "../components/VersionHistoryModal";

// Backend version row returned by GET /file/versions/{docName}. Swagger
// 2.3.0 documents these fields under `data.versions[]`.
type BeFileVersion = {
  id?: string;
  versionId: string;
  name?: string;
  type?: string;
  size?: number;
  source?: string;
  snapshotKind?: "full" | "delta";
  previousVersionId?: string | null;
  isActive?: boolean;
  restorable?: boolean;
  restorePath?: string;
  updatedBy?: string;
  /** The author's name, resolved by the BE from `updatedBy` (null if unknown). */
  updatedByName?: string | null;
  createdAt: string;
};

type BeFileVersionsResponse = {
  status?: number;
  message?: string;
  data?: {
    activeVersionId?: string | null;
    versions?: BeFileVersion[];
  } | null;
};

// `source` strings the BE uses today (e.g. "collab", "upload"). Mapped
// onto the existing UI VersionKind palette so the timeline icons stay
// consistent with local snapshots.
const kindFromSource = (source?: string, snapshotKind?: string): VersionKind => {
  const s = (source || "").toLowerCase();
  if (s === "upload") return "edit";
  if (s === "collab") return snapshotKind === "delta" ? "edit" : "edit";
  return "edit";
};

const labelFromVersion = (v: BeFileVersion): string => {
  if (v.isActive) return "Active version";
  if (v.source === "upload") return "Uploaded snapshot";
  if (v.source === "collab") return "Collab snapshot";
  return v.name || "Saved version";
};

/** "pm1@beta.example" → "Pm1": a readable stand-in when only an email is known. */
const nameFromEmail = (value: string): string => {
  const local = value.split("@")[0] ?? value;
  const words = local.replace(/[._-]+/g, " ").trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : "Team member";
};
export const readableAuthor = (raw: string, authorNames: Record<string, string>): string => {
  const name = authorNames[raw] ?? (raw.includes("@") ? raw : undefined);
  if (!name) return "Team member";
  return name.includes("@") ? nameFromEmail(name) : name;
};

export const toUiVersion = (
  v: BeFileVersion,
  authorNames: Record<string, string> = {},
): Version => ({
  // versionId is unique and stable per BE; prefer it over the Mongo id
  // so the same record keys consistently across refetches.
  id: v.versionId || v.id || `${v.createdAt}`,
  timestamp: v.createdAt,
  // The BE resolves the author's name (`updatedByName`). Older rows without it
  // fall back to resolving the updater id against the contract's people.
  author:
    v.updatedByName?.trim() ||
    (v.updatedBy ? readableAuthor(v.updatedBy, authorNames) : "Unknown User"),
  label: labelFromVersion(v),
  kind: kindFromSource(v.source, v.snapshotKind),
  source: "be",
  // A version is restorable when the BE says so AND hands us a path to POST
  // to. The active version isn't restorable (restoring the current state is a
  // no-op), which the BE reflects by omitting the flag/path on that row.
  restorable: Boolean(v.restorable && v.restorePath),
  restorePath: v.restorePath,
});

/**
 * Lists server-persisted versions for a collab document.
 * Swagger: GET /file/versions/{docName}
 *
 * The axios baseURL is /api/v1/dev; swagger paths live under /contract,
 * so we self-prefix here.
 */
export function useFileVersions(
  docName: string | undefined,
  authorNames: Record<string, string> = {},
) {
  return useQuery<
    { rows: BeFileVersion[]; activeVersionId: string | null },
    unknown,
    { versions: Version[]; activeVersionId: string | null }
  >({
    // Keyed by doc only; author names are applied in `select` so a changing
    // names map never refetches.
    queryKey: ["collab-file-versions", docName],
    enabled: Boolean(docName),
    staleTime: 15_000,
    select: (d) => ({
      versions: d.rows.map((r) => toUiVersion(r, authorNames)),
      activeVersionId: d.activeVersionId,
    }),
    queryFn: async () => {
      if (!docName) return { rows: [], activeVersionId: null };
      const res = await getRequest({
        url: `/contract/file/versions/${encodeURIComponent(docName)}`,
      });
      const body = res.data as BeFileVersionsResponse | undefined;
      const rows = body?.data?.versions ?? [];
      return {
        rows,
        activeVersionId: body?.data?.activeVersionId ?? null,
      };
    },
  });
}

const parseFilenameFromDisposition = (disposition: string | undefined): string | null => {
  if (!disposition) return null;
  // Handle both `filename="x.yjs"` and `filename=x.yjs`
  const match = /filename\*?=(?:UTF-8'')?["']?([^"';\n]+)["']?/i.exec(
    disposition,
  );
  return match ? decodeURIComponent(match[1]) : null;
};

const DOCX_MIME =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

/** The download name, always with a `.docx` extension. */
export const docxFileName = (
  disposition: string | undefined,
  docName: string,
): string => {
  const name = parseFilenameFromDisposition(disposition) || docName;
  return /\.docx$/i.test(name) ? name : `${name.replace(/\.[a-z0-9]+$/i, "")}.docx`;
};

/**
 * Downloads the latest stored version of a collab document as a Word file.
 * GET /contract-export/{docName}/download returns the .docx (the swagger block
 * is titled /collab-export, but the router is mounted at /contract-export).
 */
export function useDownloadLatestCollab() {
  return useMutation<void, unknown, { docName: string }>({
    mutationKey: ["collab-export-download"],
    mutationFn: async ({ docName }) => {
      if (!docName) throw new Error("docName required");
      let res;
      try {
        res = await getRequest({
          url: `/contract/contract-export/${encodeURIComponent(docName)}/download`,
          config: { responseType: "blob" },
        });
      } catch (error) {
        await parseBlobErrorBody(error);
        throw error;
      }

      const blob = new Blob([res.data], { type: DOCX_MIME });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = docxFileName(
        (res.headers as Record<string, string> | undefined)?.[
          "content-disposition"
        ],
        docName,
      );
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    },
  });
}

/**
 * Restores a server-persisted version, making it the new active version.
 *
 * POSTs to the `restorePath` the BE hands back on each version row. That path
 * is relative to the `/contract` API group (same convention as the GET above),
 * so we self-prefix `/contract`. On success the versions list is invalidated
 * so the newly-active version surfaces immediately.
 */
export function useRestoreVersion() {
  const queryClient = useQueryClient();
  return useMutation<void, unknown, { restorePath: string; docName: string }>({
    mutationKey: ["collab-version-restore"],
    mutationFn: async ({ restorePath }) => {
      if (!restorePath) throw new Error("restorePath required");
      await postRequest({
        url: `/contract${restorePath}`,
        payload: {},
      });
    },
    onSuccess: (_data, { docName }) => {
      queryClient.invalidateQueries({
        queryKey: ["collab-file-versions", docName],
      });
    },
  });
}
