import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { patchRequest, postRequest } from "@/lib/axiosInstance";
import * as fileComments from "../../collab/useFileComments";
import { buildCommentThreads } from "../../collab/commentThreads";

vi.mock("@/lib/axiosInstance", () => ({
  getRequest: vi.fn(),
  postRequest: vi.fn(),
  patchRequest: vi.fn(),
}));

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
);

describe("comment edit uses PATCH /file-comment/{fileId}/{commentId}", () => {
  it("patches the stored comment in place and keeps the edited marker", async () => {
    vi.mocked(patchRequest).mockResolvedValue({ data: {} } as never);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { useEditFileComment } = fileComments as any;
    expect(typeof useEditFileComment).toBe("function");
    const { result } = renderHook(() => useEditFileComment("file1"), { wrapper });
    const comment = {
      id: "srv1",
      clientId: "client-uuid",
      author: "Ada Obi",
      createdAt: "2026-11-26T10:00:00.000Z",
      content: "Old text",
      redlineId: "r1",
    };
    await act(async () => {
      await result.current.mutateAsync({ comment, text: "New text" });
    });

    expect(postRequest).not.toHaveBeenCalled();
    expect(patchRequest).toHaveBeenCalledTimes(1);
    const call = vi.mocked(patchRequest).mock.calls[0][0] as {
      url: string;
      payload: { text: string };
    };
    expect(call.url).toBe("/contract/file-comment/file1/srv1");
    expect(Object.keys(call.payload)).toEqual(["text"]);

    // What the server stores reads back as the edited comment, same thread ids.
    const back = fileComments.decodeWireToRich(
      { _id: "srv1", author: "Ada Obi", date: comment.createdAt, text: call.payload.text },
      0,
    );
    expect(back).toMatchObject({
      id: "srv1",
      clientId: "client-uuid",
      content: "New text",
      redlineId: "r1",
      edited: true,
    });

    // A legacy edit marker from before PATCH does not override the stored edit,
    // and the thread still shows the "edited" state.
    const marker = {
      id: "m1",
      author: "Ada Obi",
      createdAt: "2026-11-26T10:05:00.000Z",
      content: "Marker text",
      action: "edit" as const,
      target: "srv1",
    };
    const [thread] = buildCommentThreads([back, marker]);
    expect(thread.root.content).toBe("New text");
    expect(thread.root.edited).toBe(true);
  });
});
