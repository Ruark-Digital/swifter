import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, test, vi } from "vitest";
import InvitationsPage from "..";
import { getRequest } from "@/lib/axiosInstance";

vi.mock("@/lib/axiosInstance", () => ({
  getRequest: vi.fn(),
}));

vi.mock("@/components/layouts/DataTable", () => ({
  DataTable: ({ header }: any) => <div>{header?.()}</div>,
}));

vi.mock("../components/SolicitationDetailsSheet", () => ({
  default: () => null,
}));

// Render each filter option as a plain button so the test can pick one.
vi.mock("@/components/layouts/SolicitationFilters", () => ({
  DropdownFilters: ({ filters, onFilterChange }: any) => (
    <div>
      {filters.map((f: any) =>
        f.options.map((o: any) => (
          <button
            key={`${f.title}-${o.value}`}
            onClick={() => onFilterChange(f.title, o.value, o.label)}
          >
            {`${f.title}: ${o.label}`}
          </button>
        )),
      )}
    </div>
  ),
}));

// Values the BE filters on for /my-invitations: vendors[].status
// (swifter-backend src/route/vendor/vendorSolicitation.route.ts, enum
// declined | confirmed | invited).
const renderPage = () =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MemoryRouter>
        <InvitationsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );

const lastInvitationsStatus = () => {
  const urls = vi
    .mocked(getRequest)
    .mock.calls.map(([arg]: any) => arg.url as string)
    .filter((u) => u.startsWith("/vendor/solicitations/my-invitations"));
  const last = urls[urls.length - 1];
  return new URLSearchParams(last.split("?")[1]).get("status");
};

describe("Invitations page Status filter", () => {
  beforeEach(() => {
    vi.mocked(getRequest).mockReset();
    vi.mocked(getRequest).mockResolvedValue({
      data: { data: { data: [], total: 0 } },
    } as any);
  });

  test.each([
    ["Confirmed", "confirmed"],
    ["Declined", "declined"],
    ["Pending", "invited"],
  ])("%s sends invitation status %s", async (label, expected) => {
    renderPage();
    fireEvent.click(screen.getByText(`Status: ${label}`));
    await waitFor(() => expect(lastInvitationsStatus()).toBe(expected));
  });

  test("every Status option is an invitation status the API accepts", () => {
    renderPage();
    const values = screen
      .getAllByText(/^Status: /)
      .map((b) => b.textContent!.replace("Status: ", ""))
      .filter((l) => l !== "All");
    // No solicitation statuses (active/closed/awarded/draft) and no
    // options the API cannot filter on.
    expect(values).toEqual(["Confirmed", "Declined", "Pending"]);
  });

  test("All sends no status", async () => {
    renderPage();
    fireEvent.click(screen.getByText("Status: Pending"));
    await waitFor(() => expect(lastInvitationsStatus()).toBe("invited"));
    fireEvent.click(screen.getByText("Status: All"));
    await waitFor(() => expect(lastInvitationsStatus()).toBeNull());
  });
});
