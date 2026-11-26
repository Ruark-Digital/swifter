import { readFileSync } from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import {
  awardErrorMessage,
  formatAverageScore,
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
  it("shows a genuine 0 and hides only a missing value", () => {
    expect(formatAverageScore(0)).toBe("0/100");
    expect(formatAverageScore(70.25)).toBe("70.25/100");
    expect(formatAverageScore(null)).toBeNull();
  });
});
