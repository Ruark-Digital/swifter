import { beforeEach, describe, expect, it, vi } from "vitest";
import React from "react";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import "@testing-library/jest-dom/vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

// Real useUserRole: only the signed-in user (auth store) is mocked, so these
// tests exercise the role data the app actually reads (`roles` + legacy `role`).
const h = vi.hoisted(() => ({ user: null as unknown }));
vi.mock("@/store/authSlice", () => ({ useUser: () => h.user }));
vi.mock("@/config/dashboardConfig", () => ({ getDashboardConfig: () => ({}) }));
vi.mock("@/pages/ContractManagementPage/components/CreateContractSheet", () => ({
  default: ({ trigger }: { trigger: React.ReactNode }) => <>{trigger}</>,
}));
vi.mock("@/pages/MsaPage/layouts/CreateMSADialog", () => ({
  default: ({ trigger }: { trigger: React.ReactNode }) => <>{trigger}</>,
}));
// The real Dashboard layout (it owns the active-role redirect); its chrome is stubbed.
vi.mock("@/layouts/Sidebar", () => ({ SideBar: () => null }));
vi.mock("@/layouts/Header", () => ({ Header: () => null }));
vi.mock("@/components/layouts/Footer", () => ({ default: () => null }));
vi.mock("@/hooks/useInactivityLogout", () => ({ useInactivityLogout: () => {} }));

import { useUserRole } from "../useUserRole";
import { __resetActiveRoleStoreForTests } from "../useActiveRole";
import ContractsEmptyState from "@/pages/ContractManagementPage/components/EmptyState";
import MsaEmptyState from "@/pages/MsaPage/components/EmptyState";
import { ContractModuleRoute } from "@/routes/ContractModuleRoute";
import { Dashboard } from "@/layouts/Dashboard";
import { getNavigationForRole } from "@/lib/navigation";

// jsdom has no matchMedia; the layout's SidebarProvider reads it.
window.matchMedia ??= ((query: string) => ({
  matches: false,
  media: query,
  onchange: null,
  addListener: () => {},
  removeListener: () => {},
  addEventListener: () => {},
  removeEventListener: () => {},
  dispatchEvent: () => false,
})) as typeof window.matchMedia;

const role = (name: string) => ({ _id: `${name}-id`, name, __v: 0 });
const userWith = (id: string, names: string[]) => ({
  _id: id,
  role: role(names[0]),
  roles: names.map(role),
});

const ActiveRole = () => <div data-testid="active-role">{useUserRole().userRole}</div>;

const renderAll = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <ActiveRole />
        <ContractsEmptyState />
        <MsaEmptyState />
        <ContractModuleRoute>
          <div>contracts module page</div>
        </ContractModuleRoute>
      </MemoryRouter>
    </QueryClientProvider>,
  );

// The app as the user meets it: the Dashboard layout around the module routes.
const renderApp = (path: string) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <ActiveRole />
        <Routes>
          <Route path="/dashboard" element={<Dashboard />}>
            <Route
              path="contract-management"
              element={
                <ContractModuleRoute>
                  <ContractsEmptyState />
                </ContractModuleRoute>
              }
            />
            <Route
              path="msa"
              element={
                <ContractModuleRoute>
                  <MsaEmptyState />
                </ContractModuleRoute>
              }
            />
            <Route path="solicitation" element={<div>solicitation page</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

describe("who can create contracts and MSAs (contract_manager only, BE 9a6af119)", () => {
  beforeEach(() => {
    __resetActiveRoleStoreForTests();
    window.localStorage.clear();
  });

  it("procurement-only: no Create, and the module shows the no-access state", () => {
    h.user = userWith("u-proc", ["procurement"]);
    renderAll();
    expect(screen.getByTestId("active-role")).toHaveTextContent("procurement");
    expect(screen.queryByTestId("create-contract-cta")).not.toBeInTheDocument();
    expect(screen.queryByTestId("create-msa-cta")).not.toBeInTheDocument();
    // Neutral empty-state text, no mention of roles.
    expect(screen.getByText("There are no contracts to show yet.")).toBeInTheDocument();
    expect(screen.getByText("There are no MSAs to show yet.")).toBeInTheDocument();
    // No page that then fails with 403: the existing no-access state instead.
    expect(screen.getByTestId("no-access")).toBeInTheDocument();
    expect(screen.queryByText("contracts module page")).not.toBeInTheDocument();
  });

  it("contract_manager: Create Contract and Create MSA shown", () => {
    h.user = userWith("u-cm", ["contract_manager"]);
    renderAll();
    expect(screen.getByTestId("create-contract-cta")).toBeInTheDocument();
    expect(screen.getByTestId("create-msa-cta")).toBeInTheDocument();
    expect(screen.getByText("contracts module page")).toBeInTheDocument();
  });

  // Product decision (Adeola, QA run 13): a procurement lead who also holds
  // contract_manager must switch the active role to Contract Manager first.
  it.each([
    ["/dashboard/contract-management", "create-contract-cta"],
    ["/dashboard/msa", "create-msa-cta"],
  ])(
    "procurement lead who also holds contract_manager: %s redirects and Create is hidden while Procurement is active",
    async (path, cta) => {
      window.localStorage.setItem("activeRole:u-both", "procurement");
      h.user = userWith("u-both", ["procurement", "contract_manager"]);
      renderApp(path);
      expect(screen.getByTestId("active-role")).toHaveTextContent("procurement");
      expect(await screen.findByText("solicitation page")).toBeInTheDocument();
      expect(screen.queryByTestId(cta)).not.toBeInTheDocument();
    },
  );

  it("procurement lead who also holds contract_manager: no Contracts or MSA menu while Procurement is active", () => {
    const menu = getNavigationForRole("procurement", "/dashboard", {
      contractManagement: true,
    } as never);
    const targets = menu.flatMap((item) => [item.to, ...(item.children ?? []).map((c) => c.to)]);
    expect(targets).not.toContain("/dashboard/contract-management");
    expect(targets).not.toContain("/dashboard/msa");
  });

  it.each([
    ["/dashboard/contract-management", "create-contract-cta"],
    ["/dashboard/msa", "create-msa-cta"],
  ])(
    "procurement lead who also holds contract_manager: Create shown on %s once Contract Manager is active",
    (path, cta) => {
      window.localStorage.setItem("activeRole:u-both", "contract_manager");
      h.user = userWith("u-both", ["procurement", "contract_manager"]);
      renderApp(path);
      expect(screen.getByTestId("active-role")).toHaveTextContent("contract_manager");
      expect(screen.getByTestId(cta)).toBeInTheDocument();
      expect(screen.queryByText("solicitation page")).not.toBeInTheDocument();
    },
  );

  it("contract_manager held only through the legacy `role` field still counts", () => {
    h.user = { _id: "u-legacy", role: role("contract_manager") };
    renderAll();
    expect(screen.getByTestId("create-contract-cta")).toBeInTheDocument();
  });
});
