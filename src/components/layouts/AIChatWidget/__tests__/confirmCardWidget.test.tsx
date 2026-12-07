import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import confirmFrameRaw from "./fixtures/confirm-card.golden.sse?raw";
import AIChatWidget from "..";
import { parseMcpStream } from "@/lib/parseMcpStream";
import type { A2uiClientAction } from "../a2ui/buildClientAction";

vi.mock("@/hooks/useUserRole", () => ({
  useUserRole: () => ({
    userRole: "contract_manager",
    isVendor: false,
    isProjectManager: false,
  }),
}));

vi.mock("@/store/authSlice", () => ({
  useUser: () => ({ name: "Test", isAi: true }),
}));

// core.autocrlf may check the fixture out with CRLF.
const confirmFrame = confirmFrameRaw.replace(/\r\n/g, "\n");
const SURFACE_ID = "confirm-1b2c3d4e-0000-4000-8000-000000000002";
const FINGERPRINT = "0123456789abcdef0123456789abcdef";
const ACTION_ERROR = "Sorry, I couldn't complete that action. Please try again.";

const frame = (event: string, data: unknown) =>
  `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;

// The server's userAction reply (05-06 contract): a2ui status, content, done.
const userActionReply = (
  name: string,
  status: string,
  statusLabel: string,
  inert: boolean,
  reply: string,
  surfaceId = SURFACE_ID
) =>
  frame("a2ui", {
    tool: "userAction",
    tool_call_id: null,
    messages: [
      ["/status", status],
      ["/statusLabel", statusLabel],
      ["/inert", inert],
    ].map(([path, value]) => ({
      version: "1.0",
      updateDataModel: { surfaceId, path, value },
    })),
  }) +
  frame("content", { content: reply }) +
  frame("done", {
    finished: true,
    toolsUsed: [],
    totalToolCalls: 0,
    agentTurns: 0,
    userAction: { name, status },
  });

type OnUserAction = (
  action: A2uiClientAction,
  onDelta: (partial: string) => void,
  onSurface: (payload: { messages: unknown[] }) => void
) => Promise<void>;

// The fake server feeds `reply` through the real parser.
const replyingWith =
  (reply: string): OnUserAction =>
  (_action, onDelta, onSurface) =>
    parseMcpStream(new Response(reply), onDelta, undefined, undefined, onSurface);

const renderAndAsk = (
  streamText: string,
  onUserAction?: OnUserAction
) => {
  const onStreamMessage = vi.fn(
    (
      _message: string,
      _attachments: unknown,
      onDelta: (partial: string) => void,
      onTool?: (phase: "start" | "end", tool: string) => void,
      onSurface?: (payload: { messages: unknown[] }) => void
    ) =>
      parseMcpStream(new Response(streamText), onDelta, onTool, undefined, onSurface)
  );
  const userAction = onUserAction ? vi.fn(onUserAction) : undefined;
  render(
    <AIChatWidget onStreamMessage={onStreamMessage} onUserAction={userAction} />
  );
  fireEvent.click(screen.getByRole("button", { name: "Open SwiftPro Assistant" }));
  const input = screen.getByPlaceholderText("Type your message...");
  fireEvent.change(input, { target: { value: "approve the invoice" } });
  fireEvent.keyDown(input, { key: "Enter" });
  return { onStreamMessage, userAction };
};

const askForCard = (onUserAction?: OnUserAction) =>
  renderAndAsk(
    frame("content", { content: "Please confirm this action." }) + confirmFrame,
    onUserAction
  );

const waitForIdle = () =>
  waitFor(() =>
    expect(screen.getByPlaceholderText("Type your message...")).not.toBeDisabled()
  );

// The chat bubble holding `node`.
const bubbleOf = (node: HTMLElement) => node.closest("[data-chat-message]") as HTMLElement;

beforeAll(() => {
  // jsdom lacks scrollIntoView; the widget auto-scrolls on new messages.
  Element.prototype.scrollIntoView = vi.fn();
});

beforeEach(() => {
  // Only Date is faked: the card stays live, and RTL's async helpers keep real timers.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-07T10:00:00Z"));
});

afterEach(() => {
  vi.useRealTimers();
});

describe("AIChatWidget confirm card userAction", () => {
  it("Confirm posts a fingerprint-only action, streams the reply and marks the card Confirmed", async () => {
    const { userAction } = askForCard(
      replyingWith(
        userActionReply(
          "confirm_write",
          "confirmed",
          "Confirmed",
          true,
          "Done: Contracts invoice approve."
        )
      )
    );
    expect(await screen.findByText("Awaiting confirmation")).toBeInTheDocument();
    await waitForIdle();

    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));

    const reply = await screen.findByText("Done: Contracts invoice approve.");
    expect(userAction).toHaveBeenCalledTimes(1);
    const action = userAction!.mock.calls[0][0];
    expect(action.name).toBe("confirm_write");
    expect(action.surfaceId).toBe(SURFACE_ID);
    expect(JSON.stringify(action.context)).toBe(JSON.stringify({ fingerprint: FINGERPRINT }));

    expect(await screen.findByText("Confirmed")).toBeInTheDocument();
    expect(screen.queryByText("Awaiting confirmation")).toBeNull();
    expect(screen.getByRole("button", { name: "Confirm" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();

    // The reply is a new assistant message; the card stays in the earlier one.
    const cardBubble = bubbleOf(screen.getByTestId("a2ui-surfaces"));
    expect(cardBubble).not.toBe(bubbleOf(reply));
    expect(cardBubble.textContent).toContain("Please confirm this action.");
    expect(cardBubble.textContent).not.toContain("Done:");
  });

  it("Cancel shows the cancelled reply and badge", async () => {
    const { userAction } = askForCard(
      replyingWith(
        userActionReply(
          "cancel_write",
          "cancelled",
          "Cancelled",
          true,
          "Cancelled. Nothing was changed."
        )
      )
    );
    await screen.findByText("Awaiting confirmation");
    await waitForIdle();

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(await screen.findByText("Cancelled. Nothing was changed.")).toBeInTheDocument();
    expect(await screen.findByText("Cancelled")).toBeInTheDocument();
    expect(userAction!.mock.calls[0][0].name).toBe("cancel_write");
    expect(screen.getByRole("button", { name: "Confirm" })).toBeDisabled();
  });

  it("a failed request shows an error reply and re-enables the card", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { userAction } = askForCard(() => Promise.reject(new Error("Failed to send action")));
    await screen.findByText("Awaiting confirmation");
    await waitForIdle();

    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));

    expect(await screen.findByText(ACTION_ERROR)).toBeInTheDocument();
    expect(userAction).toHaveBeenCalledTimes(1);
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Confirm" })).toBeEnabled()
    );
    expect(screen.getByRole("button", { name: "Cancel" })).toBeEnabled();
    expect(screen.getByText("Awaiting confirmation")).toBeInTheDocument();
  });

  it("rejects a second userAction click while a reply is still streaming", async () => {
    const otherSurfaceId = "confirm-1b2c3d4e-0000-4000-8000-000000000003";
    const { userAction } = renderAndAsk(
      confirmFrame + confirmFrame.replace(SURFACE_ID, otherSurfaceId),
      () => new Promise<void>(() => {})
    );
    await waitFor(() =>
      expect(screen.getAllByRole("button", { name: "Confirm" })).toHaveLength(2)
    );
    await waitForIdle();

    const [first, second] = screen.getAllByRole("button", { name: "Confirm" });
    fireEvent.click(first);
    fireEvent.click(second);

    expect(userAction).toHaveBeenCalledTimes(1);
    expect(first).toBeDisabled();
    await waitFor(() => expect(second).toBeEnabled());
    expect(userAction).toHaveBeenCalledTimes(1);
  });
});

describe("AIChatWidget non-write surface actions (D-10)", () => {
  const actionSurface = (event: Record<string, unknown>) =>
    frame("a2ui", {
      tool: "listContracts",
      tool_call_id: "call_1",
      messages: [
        {
          version: "1.0",
          createSurface: {
            surfaceId: "contracts-actions-1",
            catalogId: "swiftpro.tech:chat/v1",
            components: [
              { id: "root", component: "Row", children: ["go"] },
              { id: "go", component: "Button", child: "goT", action: { event } },
              { id: "goT", component: "Text", text: "Open" },
            ],
            dataModel: {},
          },
        },
      ],
    });

  it("sends the userMessage as a normal chat turn and never calls onUserAction", async () => {
    const { onStreamMessage, userAction } = renderAndAsk(
      actionSurface({ name: "open_contract", userMessage: "Open contract AIGCON003" }),
      vi.fn(() => Promise.resolve())
    );
    await screen.findByRole("button", { name: "Open" });
    await waitForIdle();

    fireEvent.click(screen.getByRole("button", { name: "Open" }));

    await waitFor(() => expect(onStreamMessage).toHaveBeenCalledTimes(2));
    expect(onStreamMessage.mock.calls[1][0]).toBe("Open contract AIGCON003");
    expect(await screen.findByText("Open contract AIGCON003")).toBeInTheDocument();
    expect(userAction).not.toHaveBeenCalled();
  });

  it("a non-write button without userMessage only warns", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { onStreamMessage, userAction } = renderAndAsk(
      actionSurface({ name: "open_contract" }),
      vi.fn(() => Promise.resolve())
    );
    await screen.findByRole("button", { name: "Open" });
    await waitForIdle();

    fireEvent.click(screen.getByRole("button", { name: "Open" }));

    await waitFor(() =>
      expect(warn).toHaveBeenCalledWith("[a2ui] action has no userMessage", "open_contract")
    );
    expect(onStreamMessage).toHaveBeenCalledTimes(1);
    expect(userAction).not.toHaveBeenCalled();
  });

  it("sends only the action text and leaves the composer's attachments waiting", async () => {
    const createObjectURL = vi.fn(() => "blob:notes");
    const revokeObjectURL = vi.fn();
    Object.assign(URL, { createObjectURL, revokeObjectURL });
    const { onStreamMessage } = renderAndAsk(
      actionSurface({ name: "open_contract", userMessage: "Open contract AIGCON003" }),
      vi.fn(() => Promise.resolve())
    );
    await screen.findByRole("button", { name: "Open" });
    await waitForIdle();

    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    const file = new File(["draft"], "notes.txt", { type: "text/plain" });
    fireEvent.change(fileInput, { target: { files: [file] } });
    expect(await screen.findByText("notes.txt")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Open" }));

    await waitFor(() => expect(onStreamMessage).toHaveBeenCalledTimes(2));
    expect(onStreamMessage.mock.calls[1][0]).toBe("Open contract AIGCON003");
    expect(onStreamMessage.mock.calls[1][1]).toBeUndefined();
    await waitForIdle();
    expect(screen.getByText("notes.txt")).toBeInTheDocument();
  });
});
