/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, expect, it } from "vitest";
import * as versionsApi from "../../collab/useFileVersionsApi";

describe("version history shows the author the BE resolved", () => {
  it("uses updatedByName instead of the email local part or Team member", () => {
    const { toUiVersion } = versionsApi as any;
    expect(typeof toUiVersion).toBe("function");
    const row = {
      versionId: "v1",
      createdAt: "2026-11-26T10:00:00.000Z",
      updatedBy: "64a1user",
      updatedByName: "Ada Obi",
    };
    // No local name map: before, this read "Team member".
    expect(toUiVersion(row, {}).author).toBe("Ada Obi");
    // A local map holding only an email: before, this read "Cm".
    expect(toUiVersion(row, { "64a1user": "cm@qat.example" }).author).toBe("Ada Obi");
  });

  it("falls back to the old resolution when the BE sends no name", () => {
    const { toUiVersion } = versionsApi as any;
    const row = {
      versionId: "v2",
      createdAt: "2026-11-26T10:00:00.000Z",
      updatedBy: "64a1user",
      updatedByName: null,
    };
    expect(toUiVersion(row, { "64a1user": "Ada Obi" }).author).toBe("Ada Obi");
    expect(toUiVersion(row, {}).author).toBe("Team member");
  });
});
