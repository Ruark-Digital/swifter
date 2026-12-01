import { describe, expect, it } from "vitest";
import {
  formatBidRankText,
  formatBidTotal,
  getBidRankBand,
  getBidRankColor,
  getBidRankLabel,
  getBidScore,
} from "../bidComparison";
import type { BidComparisonItem } from "../../hooks/useEvaluationDetailApi";

const item = (over: Partial<BidComparisonItem>): BidComparisonItem => ({
  proposalId: "p1",
  vendorName: "V",
  vendorEmail: null,
  total: 1,
  score: 0,
  submission: null,
  rank: "Normal",
  currency: "USD",
  companyCurrency: "CAD",
  rate: 1,
  ...over,
});

describe("formatBidTotal: totals in the company's base currency", () => {
  it("shows a USD proposal's base total in the company currency (CA$)", () => {
    // The API already converted total to CAD; it must not be re-converted.
    expect(
      formatBidTotal(
        item({ total: 7_000_000, currency: "USD", rate: 0.73 })
      )
    ).toBe("CA$7,000,000.00");
  });
  it("shows the API total as returned, without applying rate", () => {
    expect(formatBidTotal(item({ total: 100 / 0.8, rate: 0.8 }))).toBe(
      "CA$125.00"
    );
  });
  it("falls back to the user's company currency, then USD", () => {
    const noCompany = item({ companyCurrency: null, total: 5 });
    expect(formatBidTotal(noCompany, "EUR")).toBe("€5.00");
    expect(formatBidTotal(noCompany)).toBe("$5.00");
  });
  it("shows N/A for a missing total", () => {
    expect(formatBidTotal(item({ total: null }))).toBe("N/A");
  });
});

describe("getBidRankLabel (S1-FE-16)", () => {
  it("never shows the backend's 'Normal' placeholder", () => {
    expect(getBidRankLabel("Normal")).toBe("Unranked");
    expect(getBidRankLabel("")).toBe("Unranked");
    expect(getBidRankLabel(null)).toBe("Unranked");
  });
  it("keeps meaningful price-band labels", () => {
    expect(getBidRankLabel("Lowest Price")).toBe("Lowest Price");
  });
});

describe("getBidScore", () => {
  it("is null (Not scored) when no scorings were submitted, even if the API sends 0", () => {
    expect(getBidScore(0, 0)).toBeNull();
    expect(getBidScore(null, 3)).toBeNull();
  });
  it("keeps a real score, including 0, once scorings exist", () => {
    expect(getBidScore(0, 2)).toBe(0);
    expect(getBidScore(40.5, 2)).toBe(40.5);
    expect(getBidScore(12, undefined)).toBe(12);
  });
});

describe("bid comparison with the dense numeric rank API (42230062)", () => {
  const row = item({
    total: 700,
    currency: "CAD",
    rate: 1,
    companyCurrency: "CAD",
    rank: 1,
    rankLabel: "Lowest Price",
  });

  it("shows the numeric rank and colours it by rankLabel", () => {
    expect(getBidRankLabel(row.rank)).toBe("1");
    expect(getBidRankBand(row)).toBe("Lowest Price");
  });

  it("is Unranked only when there is no real rank", () => {
    expect(getBidRankLabel(null)).toBe("Unranked");
    expect(getBidRankLabel(0)).toBe("Unranked");
    expect(getBidRankBand(item({ rank: null, rankLabel: null }))).toBeNull();
    // Older API builds sent the band in `rank`; "Normal" is not a band.
    expect(getBidRankBand(item({ rank: "Highest Price" }))).toBe("Highest Price");
    expect(getBidRankBand(item({ rank: "Normal" }))).toBeNull();
  });

  it("formats the total in the company currency", () => {
    expect(formatBidTotal(row)).toBe("CA$700.00");
  });
});

describe("rank badge text", () => {
  it('shows "1 · Lowest Price" when the API gives a band', () => {
    expect(formatBidRankText("1", "Lowest Price")).toBe("1 · Lowest Price");
  });
  it("shows the plain number without a band, and Unranked without a rank", () => {
    expect(formatBidRankText("2", null)).toBe("2");
    expect(formatBidRankText("Unranked", null)).toBe("Unranked");
    expect(formatBidRankText("Unranked", "Lowest Price")).toBe("Unranked");
  });
  it("does not repeat a legacy label-only rank", () => {
    expect(formatBidRankText("Highest Price", "Highest Price")).toBe("Highest Price");
  });
});

describe("per-bid scored flag (backend 0c400e3c)", () => {
  // Acme scored 7/10; Beta never scored. The evaluation has scorings (Acme's),
  // so the evaluation-wide rule alone would show Beta as 0%.
  const completedScorings = 2;
  const acme = item({ proposalId: "acme", score: 70, scored: true });
  const beta = item({ proposalId: "beta", score: 0, scored: false });

  it("shows Not scored for the unscored bid and keeps the scored one", () => {
    expect(getBidScore(acme.score, completedScorings, acme.scored)).toBe(70);
    expect(getBidScore(beta.score, completedScorings, beta.scored)).toBeNull();
  });

  it("keeps a genuine 0 when the bid is scored", () => {
    expect(getBidScore(0, completedScorings, true)).toBe(0);
    // Even if the evaluation-wide count has not loaded or says 0.
    expect(getBidScore(0, 0, true)).toBe(0);
  });

  it("falls back to the evaluation-wide rule when the flag is missing", () => {
    expect(getBidScore(0, 0, undefined)).toBeNull();
    expect(getBidScore(0, 2, undefined)).toBe(0);
  });
});

describe("rank badge colour", () => {
  it("uses the band colour, e.g. orange for Highest Price", () => {
    expect(getBidRankColor("Highest Price")).toContain("bg-orange-100");
    expect(getBidRankColor("Lowest Price")).toContain("bg-green-100");
    expect(getBidRankColor(null)).toContain("bg-gray-100");
  });
});
