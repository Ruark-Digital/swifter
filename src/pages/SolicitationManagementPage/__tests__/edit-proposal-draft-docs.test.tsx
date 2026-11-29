import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import EditProposalPage from "../components/EditProposalPage";

const getRequestMock = vi.fn();
const putRequestMock = vi.fn();

vi.mock("@/lib/axiosInstance", () => ({
  getRequest: (...args: unknown[]) => getRequestMock(...args),
  putRequest: (...args: unknown[]) => putRequestMock(...args),
  postRequest: vi.fn(),
}));

vi.mock("@/hooks/useToaster", () => ({
  useToastHandler: () => ({ success: vi.fn(), error: vi.fn() }),
}));

vi.mock("@/store/authSlice", () => ({
  useUser: () => ({ currency: "USD" }),
}));

vi.mock("@/components/SEO", () => ({
  SEOWrapper: () => null,
}));

vi.mock("@/lib/currencyUtils", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/currencyUtils")>()),
  resolveConversionRate: async () => 1,
}));

const FILE_NAME = "Download the Labour Rate Schedule.xlsx";

const criteria = {
  data: {
    data: {
      solicitation: { name: "Road Works", status: "active", solId: "SOL-1", typeId: {} },
      documents: [
        { _id: "doc-1", title: "Labour Rate Sheet", link: "", size: "", required: false, type: "xlsx" },
      ],
    },
  },
};

const proposal = (files: Array<{ name: string }>) => ({
  data: {
    data: {
      _id: "prop-1",
      action: [],
      status: "draft",
      solicitation: { _id: "sol-1", status: "active", timezone: "Africa/Lagos", solId: "SOL-1" },
      requiredDoc: files.length
        ? [
            {
              id: "doc-1",
              _id: "rd-1",
              files: files.map((f) => ({
                name: f.name,
                url: "https://x/u",
                type: "xlsx",
                size: "10",
                uploadedAt: "2026-11-28T10:00:00Z",
                _id: "f-1",
              })),
            },
          ]
        : [],
      updatedAt: "2026-11-28T10:00:00Z",
    },
  },
});

// The server's copy of the draft, changed by the PUT below.
let serverFiles: Array<{ name: string }> = [];

const renderPage = (queryClient: QueryClient) =>
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={["/dashboard/solicitations/sol-1/edit-proposal/prop-1"]}>
        <Routes>
          <Route
            path="/dashboard/solicitations/:id/edit-proposal/:proposalId"
            element={<EditProposalPage />}
          />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

describe("EditProposalPage — removed attachment after Save as Draft", () => {
  beforeEach(() => {
    serverFiles = [{ name: FILE_NAME }];
    getRequestMock.mockImplementation(async ({ url }: { url: string }) =>
      url.endsWith("/view-criteria") ? criteria : proposal(serverFiles),
    );
    putRequestMock.mockImplementation(async ({ payload }: { payload: { document?: Array<{ files: Array<{ name: string }> }> } }) => {
      // The backend replaces requiredDoc with the payload's document array.
      serverFiles = (payload.document ?? []).flatMap((d) => d.files);
      return { data: { data: {} } };
    });
  });
  afterEach(() => {
    getRequestMock.mockReset();
    putRequestMock.mockReset();
  });

  it("saves without the removed file and shows the saved state when the draft is reopened", async () => {
    // Same default staleTime as the app's QueryClient (App.tsx).
    const queryClient = new QueryClient({
      defaultOptions: { queries: { staleTime: 30000, retry: false } },
    });

    const first = renderPage(queryClient);
    fireEvent.click(await screen.findByRole("button", { name: `Remove ${FILE_NAME}` }));
    expect(screen.queryByText(FILE_NAME)).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Save as Draft" }));
    await waitFor(() => expect(putRequestMock).toHaveBeenCalledTimes(1));

    const payload = putRequestMock.mock.calls[0][0].payload;
    expect(payload.status).toBe("draft");
    expect(payload.document).toEqual([]);

    // Let any post-save refetch settle before leaving the page.
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    first.unmount();

    // Reopen the draft in the same session.
    renderPage(queryClient);
    expect(await screen.findByText("Labour Rate Sheet")).toBeTruthy();
    expect(screen.queryByText(FILE_NAME)).toBeNull();
  });
});
