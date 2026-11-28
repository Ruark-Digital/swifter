import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getRequest } from "@/lib/axiosInstance";
import { useDownloadLatestCollab } from "../../collab/useFileVersionsApi";

vi.mock("@/lib/axiosInstance", () => ({
  getRequest: vi.fn(),
  postRequest: vi.fn(),
}));

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
);

afterEach(() => vi.restoreAllMocks());

const runDownload = async (headers: Record<string, string>) => {
  vi.mocked(getRequest).mockReset();
  vi.mocked(getRequest).mockResolvedValue({ data: new Blob(["PK"]), headers } as never);
  window.URL.createObjectURL = vi.fn(() => "blob:x");
  window.URL.revokeObjectURL = vi.fn();
  let downloaded = "";
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    downloaded = this.download;
  });
  const { result } = renderHook(() => useDownloadLatestCollab(), { wrapper });
  await act(async () => {
    await result.current.mutateAsync({ docName: "CON-001" });
  });
  return downloaded;
};

describe("editor Download saves the contract as .docx", () => {
  it("calls /contract/contract-export/{docName}/download and names the file .docx", async () => {
    const downloaded = await runDownload({});
    expect(vi.mocked(getRequest).mock.calls[0][0].url).toBe(
      "/contract/contract-export/CON-001/download",
    );
    expect(downloaded).toBe("CON-001.docx");
  });

  it("keeps the server's .docx filename", async () => {
    const downloaded = await runDownload({
      "content-disposition": 'attachment; filename="CON-001-v7.docx"',
    });
    expect(downloaded).toBe("CON-001-v7.docx");
  });

  it("reads the server message out of a blob error body", async () => {
    const body = new Blob([
      JSON.stringify({ message: "Document content is not available" }),
    ]);
    const error = Object.assign(new Error("Request failed with status code 404"), {
      response: { status: 404, data: body },
    });
    vi.mocked(getRequest).mockReset();
    vi.mocked(getRequest).mockRejectedValue(error);
    const { result } = renderHook(() => useDownloadLatestCollab(), { wrapper });
    let caught: unknown;
    await act(async () => {
      await result.current.mutateAsync({ docName: "CON-001" }).catch((e) => {
        caught = e;
      });
    });
    expect(
      (caught as { response: { data: { message?: string } } }).response.data.message,
    ).toBe("Document content is not available");
  });
});
