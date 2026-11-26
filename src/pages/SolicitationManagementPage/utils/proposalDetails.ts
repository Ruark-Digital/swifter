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
 * "Average Score" text. The API's averageScore is a 0-100 percentage of the
 * assessed weight, so 0 is a real score; only a missing value hides it.
 */
export const formatAverageScore = (
  averageScore: number | null | undefined
): string | null =>
  typeof averageScore === "number" && Number.isFinite(averageScore)
    ? `${averageScore}/100`
    : null;
