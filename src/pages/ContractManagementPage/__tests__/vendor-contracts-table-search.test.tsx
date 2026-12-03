import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { describe, expect, test, vi } from "vitest";
import VendorContractsTable, {
  type VendorContractRow,
} from "../components/VendorContractsTable";

vi.mock("@/components/layouts/SolicitationFilters", () => ({
  DropdownFilters: () => null,
}));

vi.mock("@/components/layouts/ConfirmAlert", () => ({
  ConfirmAlert: () => null,
}));

vi.mock("../components/VendorEmptyState", () => ({
  default: () => <div>Empty</div>,
}));

vi.mock("react-router-dom", () => ({
  Link: ({ children, to }: React.PropsWithChildren<{ to: string }>) => (
    <a href={to}>{children}</a>
  ),
}));

vi.mock("@/components/layouts/DataTable", () => ({
  DataTable: ({ data, header }: any) => (
    <div>
      {header?.()}
      {data.map((row: VendorContractRow) => (
        <div key={row.id}>{row.title}</div>
      ))}
    </div>
  ),
}));

const row: VendorContractRow = {
  id: "65f0c0ffee0000000000abcd",
  contractId: "CONMC6338",
  title: "Civil and Foundations Installation",
  code: "CONMC6338",
  company: "Acme",
  contractRelationship: "-",
  status: "Published",
};

describe("VendorContractsTable search", () => {
  test("filters the current page locally when search is not server-driven", () => {
    render(<VendorContractsTable rows={[row]} />);
    fireEvent.change(screen.getByTestId("vendor-search-input"), {
      target: { value: "CONMC9999" },
    });
    expect(
      screen.queryByText("Civil and Foundations Installation"),
    ).not.toBeInTheDocument();
  });

  test("passes the raw input to the parent and does not filter locally when search is server-driven", () => {
    const onSearchChange = vi.fn();
    render(
      <VendorContractsTable
        rows={[row]}
        search=""
        onSearchChange={onSearchChange}
      />,
    );

    fireEvent.change(screen.getByTestId("vendor-search-input"), {
      target: { value: "  CONMC9999 " },
    });
    expect(onSearchChange).toHaveBeenCalledWith("  CONMC9999 ");
    // The BE owns matching in this mode, so the row stays visible.
    expect(
      screen.getByText("Civil and Foundations Installation"),
    ).toBeInTheDocument();
  });
});
