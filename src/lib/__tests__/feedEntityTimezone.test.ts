import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DashboardDataTransformer } from "@/lib/dashboardDataTransformer";

// The evaluator's "score solicitation" action (Evaluator.service myActions) is
// also merged into the procurement My Actions feed. Its solicitation is
// populated with `name` only and `solicitation` is null at the top level; the
// entity zone comes on `evaluation.timezone`. The top-level `timezone` is the
// procurement lead's (actor), falling back to "UTC". The date must render in
// the evaluation's zone, never the browser's or the actor's.
const originalTz = process.env.TZ;
beforeAll(() => {
  process.env.TZ = "Africa/Lagos";
});
afterAll(() => {
  if (originalTz === undefined) delete process.env.TZ;
  else process.env.TZ = originalTz;
});

// 2026-11-25 18:44 UTC = 2026-11-26 07:44 NZDT (UTC+13) = 19:44 WAT (Lagos).
const releasedAction = {
  evaluation: {
    _id: "eva1",
    timezone: "Pacific/Auckland",
    solicitation: { _id: "sol1", name: "Harbour Works" },
  },
  evaluationGroup: { _id: "grp1", name: "Technical" },
  action: "score solicitation",
  statusText:
    "Technical group for Harbour Works has been released for evaluation, please proceed with scoring",
  createdAt: "2026-11-25T18:44:00.000Z",
  solicitation: null,
  type: "evaluation",
  timezone: "UTC",
};

describe("feed dates use the evaluation's timezone", () => {
  it("evaluator My Actions: released group renders in the evaluation zone", () => {
    const [item] = DashboardDataTransformer.transformEvaluatorMyActions([
      releasedAction,
    ] as any);
    expect(item.date).toBe("Nov 26, 2026 7:44 AM NZDT");
  });

  it("procurement My Actions: group released renders in the evaluation zone, not UTC", () => {
    const [item] = DashboardDataTransformer.transformProcurementMyActions([
      releasedAction,
    ]);
    expect(item.date).toBe("Nov 26, 2026 7:44 AM NZDT");
  });

  it("procurement My Actions: the solicitation zone still wins when present", () => {
    const [item] = DashboardDataTransformer.transformProcurementMyActions([
      {
        ...releasedAction,
        action: "release_group",
        solicitation: { _id: "sol1", name: "Harbour Works", timezone: "EST" },
      },
    ]);
    expect(item.date).toBe("Nov 25, 2026 1:44 PM EST");
  });
});
