import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import EditEvaluationDialog from "../components/EditEvaluationDialog";

// QA run 7: saving a draft evaluation sent two identical PUTs.

const getRequestMock = vi.fn();
const putRequestMock = vi.fn();

vi.mock("@/lib/axiosInstance", () => ({
  getRequest: (...args: unknown[]) => getRequestMock(...args),
  postRequest: vi.fn(),
  putRequest: (...args: unknown[]) => putRequestMock(...args),
  deleteRequest: vi.fn(),
}));

vi.mock("@/hooks/useToaster", () => ({
  useToastHandler: () => ({ success: vi.fn(), error: vi.fn() }),
}));

const evaluation = {
  _id: "ev-1",
  status: "draft",
  solicitation: { _id: "sol-1", name: "Harbour Bridge Works" },
  timezone: "NZST",
  startDate: "2026-11-28T11:00:00.000Z",
  endDate: "2026-11-29T11:00:00.000Z",
  evaluators: [],
  requiredDocuments: [],
  criterias: [],
};

const openAtStep4 = async () => {
    getRequestMock.mockImplementation(async ({ url }: { url: string }) => {
      if (url === "/procurement/evaluations/ev-1") return { data: { data: evaluation } };
      return { data: { data: [] } };
    });
    putRequestMock.mockResolvedValue({ data: { data: {} } });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={queryClient}>
        <EditEvaluationDialog evaluationId="ev-1" page="overview" />
      </QueryClientProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: /edit evaluation/i }));

    for (let i = 0; i < 3; i++) {
      fireEvent.click(await screen.findByRole("button", { name: "Continue" }));
    }
    // No request may be sent just by moving between steps.
    expect(putRequestMock).not.toHaveBeenCalled();
    return screen.findByRole("button", { name: "Save to Draft" });
};

describe("EditEvaluationDialog — one click, one save", () => {
  beforeEach(() => {
    getRequestMock.mockReset();
    putRequestMock.mockReset();
  });

  it("Save to Draft sends exactly one PUT", async () => {
    fireEvent.click(await openAtStep4());
    await waitFor(() => expect(putRequestMock).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 100));
    expect(putRequestMock).toHaveBeenCalledTimes(1);
  });

  it("a double-click on Save to Draft still sends one PUT", async () => {
    const save = await openAtStep4();
    // Keep the request in flight so the second click lands while saving.
    let finish: (v: unknown) => void = () => {};
    putRequestMock.mockImplementation(() => new Promise((r) => (finish = r)));
    fireEvent.click(save);
    fireEvent.click(save);
    await waitFor(() => expect(putRequestMock).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 100));
    expect(putRequestMock).toHaveBeenCalledTimes(1);
    finish({ data: { data: {} } });
  });
});
