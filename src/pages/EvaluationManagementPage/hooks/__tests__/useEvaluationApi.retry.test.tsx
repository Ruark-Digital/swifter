import React from "react";
import { readFileSync } from "fs";
import path from "path";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getRequest } from "@/lib/axiosInstance";
import {
  retryUnlessClientError,
  useAssignedEvaluationsList,
  useMyEvaluationsList,
} from "../useEvaluationApi";

vi.mock("@/lib/axiosInstance", () => ({
  getRequest: vi.fn(),
  postRequest: vi.fn(),
}));
vi.mock("@/hooks/useUserQueryKey", () => ({
  useUserQueryKey: (key: unknown[]) => key,
}));

// No retry override: the hooks' own retry setting must apply. One client per
// test so cached queries do not leak between tests.
let client: QueryClient;
const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={client}>{children}</QueryClientProvider>
);

// Shaped like an AxiosError: an Error carrying the HTTP response.
const notFound = () =>
  Object.assign(new Error("404 Evaluator not found"), {
  response: { status: 404, data: { message: "Evaluator not found" } },
});

describe("evaluation list queries", () => {
  beforeEach(() => {
    vi.mocked(getRequest).mockReset();
    client = new QueryClient();
  });

  it("does not call /evaluator/my-evaluations when disabled (non-evaluator)", async () => {
    vi.mocked(getRequest).mockResolvedValue({ data: {} } as never);
    renderHook(() => useAssignedEvaluationsList({}, "u1", false), { wrapper });
    renderHook(() => useMyEvaluationsList({}, "u1", false), { wrapper });
    await new Promise((r) => setTimeout(r, 50));
    expect(getRequest).not.toHaveBeenCalled();
  });

  it("still loads for evaluators (enabled)", async () => {
    vi.mocked(getRequest).mockResolvedValue({ data: { data: { data: [] } } } as never);
    const { result } = renderHook(
      () => useAssignedEvaluationsList({}, "u1", true),
      { wrapper }
    );
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(getRequest).toHaveBeenCalledWith(
      expect.objectContaining({ url: expect.stringContaining("/evaluator/my-evaluations") })
    );
  });

  it("does not retry a 404", async () => {
    vi.mocked(getRequest).mockImplementation(async () => {
      throw notFound();
    });
    const { result } = renderHook(
      () => useAssignedEvaluationsList({}, "u1", true),
      { wrapper }
    );
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(getRequest).toHaveBeenCalledTimes(1);
  });

  it("retries 5xx/network errors but not 4xx", () => {
    expect(retryUnlessClientError(0, notFound())).toBe(false);
    expect(retryUnlessClientError(0, { response: { status: 403 } })).toBe(false);
    expect(retryUnlessClientError(0, { response: { status: 500 } })).toBe(true);
    expect(retryUnlessClientError(0, new Error("Network Error"))).toBe(true);
    expect(retryUnlessClientError(3, { response: { status: 500 } })).toBe(false);
  });

  it("the evaluation page enables each query only for roles that see its tab", () => {
    const src = readFileSync(path.resolve(__dirname, "../../index.tsx"), "utf-8");
    const assigned = src.slice(src.indexOf("useAssignedEvaluationsList("));
    expect(assigned.slice(0, assigned.indexOf(");"))).toContain(
      "!!userRole && !isCompanyAdmin"
    );
    const mine = src.slice(src.indexOf("useMyEvaluationsList("));
    expect(mine.slice(0, mine.indexOf(");"))).toContain("isProcurement");
  });
});
