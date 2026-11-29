import type { BidComparisonItem } from "../hooks/useEvaluationDetailApi";

/**
 * The bid-comparison API returns `total` converted to the company's base
 * currency (`total / rate`) and `rank` as a price-band label from the
 * backend's rankPrices() ("Lowest Price", "Competitive", "Fair Price",
 * "Highest Price", or "Normal" when every bid has the same price).
 */

/** Format a bid total in the proposal's own currency when it is known. */
export const formatBidTotal = (item: BidComparisonItem): string => {
  if (item.total == null) return "N/A";
  const companyCurrency = item.companyCurrency || item.currency || "USD";
  const proposalCurrency = item.currency || companyCurrency;
  // Undo the base-currency conversion to get the amount the vendor submitted.
  const amount =
    proposalCurrency === companyCurrency
      ? item.total
      : item.total * (item.rate || 1);
  return amount.toLocaleString("en-US", {
    style: "currency",
    currency: proposalCurrency,
  });
};

/** Human-readable rank; "Normal" (no price spread) and empty mean unranked. */
export const getBidRankLabel = (rank: unknown): string => {
  // The API's dense ranks start at 1; anything else is not a real rank.
  if (typeof rank === "number") {
    return Number.isInteger(rank) && rank >= 1 ? `${rank}` : "Unranked";
  }
  if (typeof rank !== "string") return "Unranked";
  const label = rank.trim();
  if (!label || label.toLowerCase() === "normal") return "Unranked";
  return label;
};

/**
 * Bid score, or null when the bid has not been scored. The API sends score 0
 * both for "scored 0" and "never scored"; its per-bid `scored` flag (backend
 * 0c400e3c) tells them apart. Without the flag (older API), fall back to the
 * evaluation-wide completedScorings count from the /evaluators summary; an
 * unknown count does not hide a real score.
 */
export const getBidScore = (
  score: number | null | undefined,
  completedScorings: number | null | undefined,
  scored?: boolean | null
): number | null => {
  if (score == null || scored === false) return null;
  if (scored === true) return score;
  if (completedScorings === 0) return null;
  return score;
};

/** Price band used to colour the rank badge: rankLabel, or a legacy label rank. */
export const getBidRankBand = (
  item: Pick<BidComparisonItem, "rank" | "rankLabel">
): string | null => {
  const band =
    item.rankLabel ?? (typeof item.rank === "string" ? item.rank : null);
  return band && band.toLowerCase() !== "normal" ? band : null;
};

/**
 * Rank badge text: "1 · Lowest Price" when the API gives a band, the plain
 * number when it does not, and the label alone for legacy label-only ranks.
 */
export const formatBidRankText = (rank: string, band: string | null): string => {
  if (!band || rank === "Unranked" || rank === band) return rank;
  return `${rank} · ${band}`;
};

/** Badge colour classes for a price band (same in the table and the sheet). */
export const getBidRankColor = (band: string | null | undefined): string => {
  switch (band) {
    case "Lowest Price":
      return "bg-green-100 text-green-800 hover:bg-green-100 border-green-200";
    case "Competitive":
      return "bg-blue-100 text-blue-800 hover:bg-blue-100 border-blue-200";
    case "Fair Price":
      return "bg-yellow-100 text-yellow-800 hover:bg-yellow-100 border-yellow-200";
    case "Highest Price":
      return "bg-orange-100 text-orange-800 hover:bg-orange-100 border-orange-200";
    default:
      return "bg-gray-100 text-gray-800 hover:bg-gray-100 border-gray-200";
  }
};
