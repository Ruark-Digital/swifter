import { beforeEach, describe, expect, it, vi } from "vitest";
import React from "react";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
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

import { useUserRole } from "../useUserRole";
import { __resetActiveRoleStoreForTests } from "../useActiveRole";
import ContractsEmptyState from "@/pages/ContractManagementPage/components/EmptyState";
import MsaEmptyState from "@/pages/MsaPage/components/EmptyState";
import { ContractModuleRoute } from "@/routes/ContractModuleRoute";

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

  it("procurement lead who also holds contract_manager: Create shown while procurement is active", () => {
    window.localStorage.setItem("activeRole:u-both", "procurement");
    h.user = userWith("u-both", ["procurement", "contract_manager"]);
    renderAll();
    expect(screen.getByTestId("active-role")).toHaveTextContent("procurement");
    expect(screen.getByTestId("create-contract-cta")).toBeInTheDocument();
    expect(screen.getByTestId("create-msa-cta")).toBeInTheDocument();
    expect(screen.getByText("contracts module page")).toBeInTheDocument();
  });

  it("contract_manager held only through the legacy `role` field still counts", () => {
    h.user = { _id: "u-legacy", role: role("contract_manager") };
    renderAll();
    expect(screen.getByTestId("create-contract-cta")).toBeInTheDocument();
  });
});
