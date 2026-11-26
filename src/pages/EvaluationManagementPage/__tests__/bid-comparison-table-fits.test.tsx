import { readFileSync } from "fs";
import path from "path";
import { render } from "@testing-library/react";
import { DataTable } from "@/components/layouts/DataTable";

// QA run 7: at 1280px the Bid Comparison table scrolled sideways and cut off
// the Actions header, because DataTable's table is min-w-max (cells never
// wrap). The bid table overrides it with min-w-0 so its cells wrap to fit.
describe("Bid Comparison table width", () => {
  it("the bid table opts out of DataTable's min-w-max", () => {
    const src = readFileSync(path.resolve(__dirname, "../EvaluationDetailPage.tsx"), "utf-8");
    const start = src.indexOf("columns={bidComparisonColumns}");
    expect(start).toBeGreaterThan(-1);
    const props = src.slice(start, src.indexOf("/>", start));
    expect(props).toMatch(/table:\s*"min-w-0"/);
  });

  it("DataTable replaces min-w-max when a table class sets min-w-0", () => {
    const { container } = render(
      <DataTable
        data={[{ a: "x" }]}
        columns={[{ accessorKey: "a", header: "A" }]}
        classNames={{ table: "min-w-0" }}
        options={{
          disablePagination: true,
          disableSelection: true,
          isLoading: false,
          totalCounts: 1,
          manualPagination: false,
          setPagination: () => {},
          pagination: { pageIndex: 0, pageSize: 10 },
        }}
      />
    );
    const table = container.querySelector("table")!;
    expect(table.className).toContain("min-w-0");
    expect(table.className).not.toContain("min-w-max");
  });
});
