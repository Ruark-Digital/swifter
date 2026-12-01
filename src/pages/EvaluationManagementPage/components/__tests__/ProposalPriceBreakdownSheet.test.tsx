import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getRequest } from "@/lib/axiosInstance";
import { ProposalPriceBreakdownSheet } from "../ProposalPriceBreakdownSheet";

vi.mock("@/lib/axiosInstance", () => ({ getRequest: vi.fn() }));
// The signed-in user's company currency (set at login from Company.currency).
vi.mock("@/store/authSlice", () => ({ useUser: () => ({ currency: "CAD" }) }));
vi.mock("@/hooks/useToaster", () => ({
  useToastHandler: () => ({ success: vi.fn(), error: vi.fn() }),
}));

const LONG_DESCRIPTION =
  "Advoco apostolus " + "tenus vulticulus cohaero conqueror ".repeat(12).trim();

const renderSheet = (
  props: Partial<React.ComponentProps<typeof ProposalPriceBreakdownSheet>> = {}
) => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <ProposalPriceBreakdownSheet proposalId="p1" {...props} />
    </QueryClientProvider>
  );
  fireEvent.click(screen.getByRole("button", { name: "View Breakdown" }));
};

describe("ProposalPriceBreakdownSheet", () => {
  beforeEach(() => {
    vi.mocked(getRequest).mockResolvedValue({
      data: {
        message: "ok",
        data: [
          {
            component: "vinco aspicio dedecor",
            description: LONG_DESCRIPTION,
            quantity: 70,
            unitOfMeasurement: "each",
            unitPrice: 10,
            subtotal: 700,
            subItems: [],
            currency: "CAD",
          },
        ],
      },
    } as never);
  });

  it("renders quantity, unit price and total, with the description capped", async () => {
    renderSheet({ vendorName: "Alabian Academy", evaluationScore: 40 });
    const qty = await screen.findByText("70");
    expect(qty).toBeInTheDocument();
    expect(screen.getByText("CA$10.00")).toBeInTheDocument();
    // Line total and grand total.
    expect(screen.getAllByText("CA$700.00").length).toBeGreaterThanOrEqual(2);

    // The description column must not grow without limit (it pushed the
    // numeric columns off-screen); the full text stays available on hover.
    const description = screen.getByTitle(LONG_DESCRIPTION);
    expect(description.className).toMatch(/max-w-\[\d+px\]/);
    expect(description.className).toContain("whitespace-normal");
    expect(screen.getByText("CA$10.00").className).toContain(
      "whitespace-nowrap"
    );
  });

  it('shows "Not scored" when no score exists, and 0% for a real zero', async () => {
    renderSheet({ evaluationScore: null });
    expect(await screen.findByText("Not scored")).toBeInTheDocument();
    expect(screen.queryByText("0%")).not.toBeInTheDocument();
  });

  it("shows 0% for a real score of zero", async () => {
    renderSheet({ evaluationScore: 0 });
    expect(await screen.findByText("0%")).toBeInTheDocument();
    expect(screen.queryByText("Not scored")).not.toBeInTheDocument();
  });

  it("shows no demo placeholder data when values are missing", async () => {
    renderSheet({});
    await screen.findByText("70");
    for (const fake of ["Zenith Solutions", "April 30, 2025", "Best Price"]) {
      expect(screen.queryByText(fake, { exact: false })).not.toBeInTheDocument();
    }
    // Submitted by, Submission Date and Rank fall back to an honest empty value.
    expect(screen.getAllByText("—").length).toBe(3);
  });

  it("falls back to the company currency, not USD, when items omit it", async () => {
    vi.mocked(getRequest).mockResolvedValue({
      data: {
        message: "ok",
        data: [
          {
            component: "Desks",
            quantity: 50,
            unitOfMeasurement: "each",
            unitPrice: 12,
            subtotal: 600,
            subItems: [],
          },
        ],
      },
    } as never);
    renderSheet({});
    expect(await screen.findByText("CA$12.00")).toBeInTheDocument();
    expect(screen.queryByText("$12.00")).not.toBeInTheDocument();
  });

  // Bid Comparison shows CA$ (base currency); a USD sheet rendered "$4,500.00"
  // with nothing saying the amounts are US dollars.
  it("labels the amounts when the proposal currency differs from the base currency", async () => {
    vi.mocked(getRequest).mockResolvedValue({
      data: {
        message: "ok",
        data: [
          {
            component: "Laptops",
            quantity: 3,
            unitOfMeasurement: "each",
            unitPrice: 1500,
            subtotal: 4500,
            subItems: [],
            currency: "USD",
          },
        ],
      },
    } as never);
    renderSheet({});
    expect(await screen.findByText("Amounts in USD")).toBeInTheDocument();
    // Amounts themselves keep their existing format.
    expect(screen.getAllByText("$4,500.00").length).toBeGreaterThanOrEqual(2);
  });

  it("adds no currency label when the proposal is in the base currency", async () => {
    renderSheet({});
    await screen.findByText("CA$10.00");
    expect(screen.queryByText(/^Amounts in /)).not.toBeInTheDocument();
  });

  it("colours the rank badge by its price band, not always green", async () => {
    renderSheet({ rank: "2 · Highest Price", rankBand: "Highest Price" });
    const badge = await screen.findByText("2 · Highest Price");
    expect(badge.className).toContain("bg-orange-100");
    expect(badge.className).not.toContain("bg-green-100");
  });
});
