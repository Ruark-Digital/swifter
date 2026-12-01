import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, test, vi } from "vitest";
import ClauseLibraryTabContent from "../layouts/ClauseLibraryTabContent";
import { getRequest } from "@/lib/axiosInstance";

vi.mock("@/lib/axiosInstance", () => ({
  getRequest: vi.fn(),
}));

vi.mock("@/hooks/useUserRole", () => ({
  useUserRole: () => ({ isApprover: false, isViewOnly: false }),
}));

vi.mock("@/hooks/useToaster", () => ({
  useToastHandler: () => ({ success: vi.fn(), error: vi.fn() }),
}));

vi.mock("@/hooks/useDateTimeZone", () => ({
  useDateTimeZone: () => "UTC",
}));

vi.mock("@/components/ui/tabs", () => ({
  TabsContent: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
}));

// GET /contract/manager/contracts/:id/clauses returns
// analysis: { status, attempts, lastError, updatedAt }
// (swifter-backend origin/dev-contract
// src/service/contract/ContractClause.service.ts:191).
const respondWith = (analysis: Record<string, unknown>) =>
  vi.mocked(getRequest).mockResolvedValue({
    data: { data: { sections: [], analysis } },
  } as any);

const renderTab = () =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MemoryRouter initialEntries={["/contracts/c-1"]}>
        <Routes>
          <Route
            path="/contracts/:id"
            element={<ClauseLibraryTabContent isActive />}
          />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

describe("Clause Library analysis status", () => {
  beforeEach(() => vi.mocked(getRequest).mockReset());

  test("shows a readable error when the analysis failed", async () => {
    respondWith({
      status: "failed",
      attempts: 3,
      lastError: "AI provider unavailable (503)",
    });
    renderTab();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /clause analysis failed/i,
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      "AI provider unavailable (503)",
    );
  });

  test("shows the analysis is still running", async () => {
    respondWith({ status: "running", attempts: 1, lastError: null });
    renderTab();
    expect(
      await screen.findByText(/clause analysis in progress/i),
    ).toBeInTheDocument();
  });

  test("shows no status notice once the analysis completed", async () => {
    respondWith({ status: "completed", attempts: 1, lastError: null });
    renderTab();
    expect(await screen.findByText("No clauses found.")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(
      screen.queryByText(/clause analysis in progress/i),
    ).not.toBeInTheDocument();
  });
});
