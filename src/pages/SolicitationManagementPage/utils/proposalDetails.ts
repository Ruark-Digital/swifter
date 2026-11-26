import type { ApiResponseError } from "@/types";

/**
 * Currency to show proposal amounts in: the proposal's own currency, then the
 * buying company's currency (user.currency, set at login from the company),
 * and only then USD.
 */
export const resolveProposalCurrency = (
  proposalCurrency?: string | null,
  companyCurrency?: string | null
): string => proposalCurrency || companyCurrency || "USD";

/** Award errors as toast text; a 409 means the solicitation is already awarded. */
export const awardErrorMessage = (
  error: ApiResponseError | null | undefined
): ApiResponseError | string | undefined => {
  if (error?.response?.status === 409) {
    return "This solicitation has already been awarded. The page has been refreshed to show the current award.";
  }
  return error ?? undefined;
};

/**
 * Score text in the page's "x%" format. Scores are 0-100, so 0 is a real
 * score; only a missing value returns null.
 */
export const formatAverageScore = (
  averageScore: number | null | undefined
): string | null =>
  typeof averageScore === "number" && Number.isFinite(averageScore)
    ? `${averageScore.toFixed(0)}%`
    : null;

/**
 * Whether any evaluator has scored this vendor, from the per-vendor
 * evaluator-score response: an evaluator with no weighted scorings for the
 * vendor is "pending". A submitted score of 0 counts as scored.
 * Returns null while the data is unavailable (unknown, so do not warn).
 */
export const hasEvaluatorScorings = (
  scores: { evaluators?: { status?: string | null }[] } | null | undefined
): boolean | null => {
  if (!scores || !Array.isArray(scores.evaluators)) return null;
  return scores.evaluators.some(
    (e) => e.status === "completed" || e.status === "in progress"
  );
};
