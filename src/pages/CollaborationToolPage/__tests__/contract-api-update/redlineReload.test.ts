/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, expect, it } from "vitest";
import * as redlineApi from "../../collab/useAiRedlineSuggestions";
import * as redlineItems from "../../collab/redlineItems";

describe("an applied replacement still reads Remote → Hybrid after reload", () => {
  it("sends the replacement parts with the analysis request", () => {
    const [r] = redlineApi.withDocumentPositions([
      {
        redlineId: "r1",
        kind: "insertion",
        text: "Hybrid",
        deletedText: "Remote",
        insertedText: "Hybrid",
      },
    ]);
    expect(r).toMatchObject({ deletedText: "Remote", insertedText: "Hybrid" });
  });

  it("rebuilds the card from the persisted fields when the live mark is gone", () => {
    const { parsePersistedBody } = redlineApi as any;
    const { persistedRedline } = redlineItems as any;
    expect(typeof parsePersistedBody).toBe("function");
    expect(typeof persistedRedline).toBe("function");
    const { suggestions } = parsePersistedBody({
      data: {
        redlineAnalysis: [
          {
            redlineId: "r1",
            sourceText: "Hybrid",
            kind: "insertion",
            deletedText: "Remote",
            insertedText: "Hybrid",
            riskLevel: "low",
          },
          {
            redlineId: "r2",
            sourceText: "penalty clause",
            kind: "deletion",
            deletedText: "",
            insertedText: "",
            riskLevel: "low",
          },
        ],
      },
    });
    // After acceptance the tracked change is applied: no live mark.
    const card = persistedRedline(suggestions[0], undefined);
    expect(card).toMatchObject({
      kind: "insertion",
      deletedText: "Remote",
      insertedText: "Hybrid",
    });
    const plain = persistedRedline(suggestions[1], undefined);
    expect(plain.kind).toBe("deletion");
    expect(plain.deletedText).toBeUndefined();
  });

  it("still prefers the live editor mark when present", () => {
    const { persistedRedline } = redlineItems as any;
    const card = persistedRedline(
      { redlineId: "r1", sourceText: "Hybrid", kind: "insertion", deletedText: "A", insertedText: "B" },
      { redlineId: "r1", kind: "deletion", text: "x", deletedText: "Remote", insertedText: "Hybrid" },
    );
    expect(card).toMatchObject({ kind: "deletion", deletedText: "Remote", insertedText: "Hybrid" });
  });
});
