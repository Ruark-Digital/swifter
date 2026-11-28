import { readFileSync } from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import {
  awardErrorMessage,
  formatAverageScore,
  hasEvaluatorScorings,
  resolveProposalCurrency,
} from "../proposalDetails";

const read = (rel: string) =>
  readFileSync(path.resolve(__dirname, "../..", rel), "utf-8");

describe("proposal currency (API now returns proposalDetails.currency)", () => {
  it("uses the proposal currency, then the company currency", () => {
    expect(resolveProposalCurrency("NGN", "CAD")).toBe("NGN");
    expect(resolveProposalCurrency(undefined, "CAD")).toBe("CAD");
    expect(resolveProposalCurrency(null, null)).toBe("USD");
  });

  it("no proposal view hardcodes USD any more", () => {
    const page = read("ProposalDetailsPage.tsx");
    expect(page).not.toMatch(/const currency = "USD"/);
    expect(page).toContain("proposal?.proposalDetails?.currency");
    for (const f of [
      "components/ProposalDetailsSheet.tsx",
      "components/ReadOnlyProposalDialog.tsx",
      "components/AmendProposalDialog.tsx",
      "../EvaluationManagementPage/components/ProposalPriceBreakdownSheet.tsx",
    ]) {
      expect(read(f), f).not.toMatch(/\|\|\s*"USD"/);
    }
  });
});

describe("award state", () => {
  it("is driven by the API's isAwarded, not local state", () => {
    const page = read("ProposalDetailsPage.tsx");
    expect(page).not.toContain("justAwarded");
    expect(page).toContain("proposalDetails?.isAwarded === true");
  });

  it("explains a 409 (already awarded) instead of a raw error", () => {
    const conflict = { response: { status: 409, data: { message: "Solicitation already awarded" } } };
    expect(awardErrorMessage(conflict as never)).toMatch(/already been awarded/);
    const other = { response: { status: 500, data: { message: "boom" } } };
    expect(awardErrorMessage(other as never)).toBe(other);
  });
});

describe("evaluator average score", () => {
  it('uses the page "x%" format and shows a genuine 0', () => {
    expect(formatAverageScore(0)).toBe("0%");
    expect(formatAverageScore(70.25)).toBe("70%");
    expect(formatAverageScore(null)).toBeNull();
    expect(formatAverageScore(undefined)).toBeNull();
  });

  it("every score on the page goes through the same formatter", () => {
    const page = read("ProposalDetailsPage.tsx");
    expect(page).not.toMatch(/\/100/);
    expect(page.match(/formatAverageScore\(/g)?.length).toBeGreaterThanOrEqual(3);
  });
});

describe("no-evaluator-scores warning (award dialog)", () => {
  it("treats a submitted 0/10 as scored, using per-vendor evaluator status", () => {
    // Beta: one evaluator submitted 0/10 on both criteria.
    expect(
      hasEvaluatorScorings({ evaluators: [{ status: "completed" }, { status: "pending" }] })
    ).toBe(true);
    expect(hasEvaluatorScorings({ evaluators: [{ status: "in progress" }] })).toBe(true);
    expect(hasEvaluatorScorings({ evaluators: [{ status: "pending" }, { status: "" }] })).toBe(false);
    expect(hasEvaluatorScorings({ evaluators: [] })).toBe(false);
    // Unknown (not loaded): never warn.
    expect(hasEvaluatorScorings(undefined)).toBeNull();
  });

  it("the page warns from scorings, not from a 0 score value", () => {
    const page = read("ProposalDetailsPage.tsx");
    expect(page).toContain("hasEvaluatorScorings(evaluatorScores) === false");
    expect(page).not.toMatch(/!evaluatorScores\?\.averageScore/);
  });
});

describe("Evaluation Summary and Criteria Breakdown", () => {
  const page = () => read("ProposalDetailsPage.tsx");

  it('labels overview.evaluation as "Evaluation progress"', () => {
    // overview.evaluation = sum of scoring progress / (criteria x evaluators).
    expect(page()).toMatch(/Evaluation progress\s*<\/label>/);
  });

  it("always shows each criterion's name, even when its score is 0", () => {
    const start = page().indexOf("criterias.map(");
    const row = page().slice(start, page().indexOf("Avg:", start));
    expect(row).toContain("{criteria.title");
    // `weight && <label>` hid the name for a 0 score and rendered "0".
    expect(row).not.toMatch(/criteria\.scoring\?\.weight &&/);
  });
});
