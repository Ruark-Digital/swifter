/**
 * A user-facing message for a failed API call.
 *
 * The backend sends a readable `message` for every handled error: 409 for an
 * approval that was already decided, 422 "Validation Error - "x" is required"
 * for bad input, and 502/503 messages for AI provider failures. Show that
 * message; never axios's own "Request failed with status code …" text.
 */
export const apiErrorMessage = (error: unknown, fallback: string): string => {
  const data = (error as { response?: { data?: { message?: unknown } } })
    ?.response?.data;
  const serverMessage =
    typeof data?.message === "string" ? data.message.trim() : "";
  if (serverMessage) return serverMessage;
  const raw =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : "";
  if (!raw.trim() || /status code \d{3}/i.test(raw) || /network error/i.test(raw)) {
    return fallback;
  }
  return raw;
};

/** HTTP status of a failed axios call, if any. */
export const apiErrorStatus = (error: unknown): number | undefined =>
  (error as { response?: { status?: number } })?.response?.status;

/**
 * A blob request's error body arrives as a Blob, so its JSON `message` is
 * unreadable until parsed. Replace it with the parsed body (when it is JSON)
 * so `apiErrorMessage` can read the server message.
 */
export const parseBlobErrorBody = async (error: unknown): Promise<void> => {
  const response = (error as { response?: { data?: unknown } })?.response;
  if (!response || !(response.data instanceof Blob)) return;
  try {
    response.data = JSON.parse(await response.data.text());
  } catch {
    // Not JSON: leave the body as it was.
  }
};

/**
 * The message for an approve/reject that another approver already decided:
 * the BE answers 409 "Contract already approved" / "MSA contract already
 * rejected". Null for any other error.
 */
export const alreadyDecidedMessage = (
  error: unknown,
  entity: "Contract" | "MSA",
): string | null => {
  if (apiErrorStatus(error) !== 409) return null;
  const message = apiErrorMessage(
    error,
    `This ${entity} has already been approved or rejected`,
  ).replace(/\.$/, "");
  return `${message}. The page now shows its current status.`;
};
