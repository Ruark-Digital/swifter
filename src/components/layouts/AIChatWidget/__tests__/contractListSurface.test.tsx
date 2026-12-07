import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import goldenFrameRaw from "./fixtures/contract-list.golden.sse?raw";
import AIChatWidget from "..";
import { parseMcpStream } from "@/lib/parseMcpStream";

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
const goldenFrame = goldenFrameRaw.replace(/\r\n/g, "\n");
const GOLDEN_SURFACE_ID = "contracts-7f3c2a9e-0000-4000-8000-000000000001";
const RAW_RECORD_ID = "6aa979d2f9208cda9d727dc0";

const contentFrame = (text: string) =>
  `event: content\ndata: ${JSON.stringify({ content: text })}\n\n`;

const goldenVariant = (surfaceId: string, title: string) =>
  goldenFrame
    .replace(GOLDEN_SURFACE_ID, surfaceId)
    .replace('"title":"Contracts (1)"', `"title":${JSON.stringify(title)}`);

const renderAndAsk = (streamText: string) => {
  render(
    <AIChatWidget
      onStreamMessage={(_message, _attachments, onDelta, onTool, onSurface) =>
        parseMcpStream(
          new Response(streamText),
          onDelta,
          onTool,
          undefined,
          onSurface
        )
      }
    />
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Open SwiftPro Assistant" })
  );
  const input = screen.getByPlaceholderText("Type your message...");
  fireEvent.change(input, { target: { value: "show my contracts" } });
  fireEvent.keyDown(input, { key: "Enter" });
};

const precedes = (a: Node, b: Node) =>
  Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

beforeAll(() => {
  // jsdom lacks scrollIntoView; the widget auto-scrolls on new messages.
  Element.prototype.scrollIntoView = vi.fn();
});

describe("AIChatWidget A2UI contract-list surface", () => {
  it("golden a2ui frame renders the contract table under the markdown", async () => {
    renderAndAsk(contentFrame("Here are your contracts.") + goldenFrame);

    expect(await screen.findByText("Waterfall Rider")).toBeInTheDocument();
    for (const cell of [
      "AIGCON003",
      "publish",
      "Deel",
      "USD 10,150",
      "2026-08-17 – 2027-03-19",
    ]) {
      expect(screen.getByRole("cell", { name: cell })).toBeInTheDocument();
    }
    expect(screen.getByRole("columnheader", { name: "Contract" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Value" })).toBeInTheDocument();
    expect(screen.getByText("Page 1, 10 per page")).toBeInTheDocument();
    expect(screen.getByText("Contracts (1)")).toBeInTheDocument();

    const markdown = screen.getByText("Here are your contracts.");
    const surfaces = screen.getByTestId("a2ui-surfaces");
    expect(precedes(markdown, surfaces)).toBe(true);
    expect(document.body.textContent).not.toContain(RAW_RECORD_ID);
  });

  it("two surfaces render in arrival order", async () => {
    renderAndAsk(
      contentFrame("Two lists.") +
        goldenVariant("contracts-a", "First") +
        goldenVariant("contracts-b", "Second")
    );

    const first = await screen.findByText("First");
    const second = await screen.findByText("Second");
    expect(precedes(first, second)).toBe(true);
    expect(screen.getAllByText("Waterfall Rider")).toHaveLength(2);
  });

  it("surface shows when the answer has no markdown", async () => {
    renderAndAsk(goldenFrame);

    expect(await screen.findByText("Waterfall Rider")).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "AIGCON003" })).toBeInTheDocument();
    expect(screen.getByTestId("a2ui-surfaces")).toBeInTheDocument();
  });

  it("malformed a2ui payloads are ignored", async () => {
    renderAndAsk(
      "event: a2ui\ndata: {}\n\n" +
        'event: a2ui\ndata: {"messages":"x"}\n\n' +
        'event: a2ui\ndata: {"messages":[]}\n\n' +
        contentFrame("Still here.")
    );

    expect(await screen.findByText("Still here.")).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByPlaceholderText("Type your message...")).not.toBeDisabled()
    );
    expect(screen.queryByTestId("a2ui-surfaces")).toBeNull();
    expect(
      screen.queryByText(/couldn't process your request/i)
    ).toBeNull();
  });
});
