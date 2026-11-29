import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { getRequest } from "@/lib/axiosInstance";
import { useDashboardData } from "../useDashboardData";

vi.mock("@/lib/axiosInstance", () => ({
  getRequest: vi.fn(),
}));

vi.mock("@/hooks/useUserQueryKey", () => ({
  useUserQueryKey: (key: unknown[]) => key,
}));

const mockedGetRequest = vi.mocked(getRequest);

const createWrapper = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });

  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
};

describe("useDashboardData", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedGetRequest.mockResolvedValue({ data: { data: [] } } as any);
  });

  test("does not call contract dashboard endpoints for procurement (403 since BE 9a6af119)", async () => {
    renderHook(() => useDashboardData("procurement"), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(mockedGetRequest).toHaveBeenCalledWith(
        expect.objectContaining({ url: "/procurement/solicitations/dashboard" }),
      );
    });
    const urls = mockedGetRequest.mock.calls.map(([arg]) => String((arg as { url?: string })?.url));
    expect(urls.filter((u) => u.startsWith("/contract/"))).toEqual([]);
  });

  test("requests AI insights for contract managers from the manager dashboard endpoint", async () => {
    renderHook(() => useDashboardData("contract_manager"), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(mockedGetRequest).toHaveBeenCalledWith(
        expect.objectContaining({
          url: "/contract/manager/contracts/dashboard/ai-insights",
        }),
      );
    });
  });

  test("requests AI insights for approver from the approver dashboard endpoint", async () => {
    renderHook(() => useDashboardData("approver"), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(mockedGetRequest).toHaveBeenCalledWith(
        expect.objectContaining({
          url: "/contract/approver/contracts/dashboard/ai-insights",
          config: expect.objectContaining({
            params: expect.objectContaining({
              type: "Contract",
            }),
          }),
        }),
      );
    });
  });

  test("requests AI insights for company_admin from the contract manager dashboard endpoint", async () => {
    renderHook(() => useDashboardData("company_admin"), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(mockedGetRequest).toHaveBeenCalledWith(
        expect.objectContaining({
          url: "/contract/manager/contracts/dashboard/ai-insights",
          config: expect.objectContaining({
            params: expect.objectContaining({
              type: "Contract",
            }),
          }),
        }),
      );
    });
  });
});
