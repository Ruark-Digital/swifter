import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { getRequest } from "@/lib/axiosInstance";
import { formatListDate } from "@/lib/zonedDate";
import { useFeedEntityTimezones } from "@/hooks/useDashboardData";

// pdf.js (pulled in by the page module) reads DOMMatrix at import time.
vi.stubGlobal("DOMMatrix", class {});

vi.mock("@/lib/axiosInstance", async (orig) => ({
  ...(await orig<typeof import("@/lib/axiosInstance")>()),
  getRequest: vi.fn(),
}));
vi.mock("@/hooks/useUserQueryKey", () => ({
  useUserQueryKey: (key: unknown[]) => key,
}));

let mod: typeof import("../index");
beforeAll(async () => {
  mod = await import("../index");
}, 240_000);

// A Pacific/Auckland contract ending 22 Dec 00:00 NZDT is stored as the instant
// 21 Dec 11:00Z. Shown in any zone west of +11 (the browser here) it reads
// 21 Dec — a day early.
const END = "2026-12-21T11:00:00.000Z";
const CREATED = "2026-12-01T10:00:00Z"; // after DATETIME_LEGACY_CUTOFF

describe("list rows use the row's own timezone, with its label", () => {
  it("contract + vendor rows show the Auckland end date and zone", () => {
    const item = {
      _id: "1",
      id: "1",
      contractId: "C-1",
      title: "T",
      status: "publish",
      endDate: END,
      datePublished: END,
      createdAt: CREATED,
      timezone: "Pacific/Auckland",
    } as any;
    const [r] = mod.mapContractsToRows([item]);
    expect(r.endDate).toBe("22 Dec 2026 NZDT");
    expect(r.published).toBe("22 Dec 2026 NZDT");
    const [v] = mod.mapVendorContractsToRows([item]);
    expect(v.endDate).toBe("22 Dec 2026 NZDT");
  });

  it("formatListDate labels with the row zone and adds nothing without one", () => {
    expect(formatListDate(END, "Pacific/Auckland", CREATED)).toBe("22 Dec 2026 NZDT");
    expect(formatListDate(END, "Pacific/Auckland", CREATED, { kind: "instant" })).toBe(
      "22 Dec 2026 NZDT",
    );
    // MSA list without a row zone: the old UTC rendering, unlabelled.
    expect(formatListDate(END, undefined, CREATED, { fallbackTz: "UTC" })).toBe(
      "21 Dec 2026",
    );
    // No zone: old behaviour (string's own offset, no label).
    expect(formatListDate("2027-07-20T09:00:00.000+14:00", undefined, CREATED)).toBe(
      "20 Jul 2027",
    );
  });
});

describe("dashboard feed uses the server's contractTimezone", () => {
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      {children}
    </QueryClientProvider>
  );
  beforeEach(() => vi.mocked(getRequest).mockReset());

  it("keeps the feed's contractTimezone and skips the detail lookup", async () => {
    vi.mocked(getRequest).mockResolvedValue({ data: { data: { timezone: "Europe/Berlin" } } } as any);
    const feed = [{ contractRef: "c1", contractDef: "Contract", contractTimezone: "Pacific/Auckland" }];
    const { result } = renderHook(() => useFeedEntityTimezones("contract_manager" as any, [feed]), {
      wrapper,
    });
    await new Promise((r) => setTimeout(r, 20));
    expect(result.current[0]?.[0].contractTimezone).toBe("Pacific/Auckland");
    expect(getRequest).not.toHaveBeenCalled();
  });

  it("still looks the zone up when the feed item has none", async () => {
    vi.mocked(getRequest).mockResolvedValue({ data: { data: { timezone: "Europe/Berlin" } } } as any);
    const feed = [{ contractRef: "c2", contractDef: "Contract" }];
    const { result } = renderHook(() => useFeedEntityTimezones("contract_manager" as any, [feed]), {
      wrapper,
    });
    await waitFor(() => expect(result.current[0]?.[0].contractTimezone).toBe("Europe/Berlin"));
  });
});
