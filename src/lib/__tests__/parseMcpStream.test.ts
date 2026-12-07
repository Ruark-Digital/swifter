import { afterEach, describe, expect, it, vi } from "vitest";
// Namespace import so a missing export fails by assertion, not module load.
import * as streamModule from "../parseMcpStream";

const { parseMcpStream } = streamModule;

const streamResponse = (chunks: string[]) =>
  new Response(
    new ReadableStream({
      start(c) {
        chunks.forEach((s) => c.enqueue(new TextEncoder().encode(s)));
        c.close();
      },
    })
  );

const frame = (event: string, data: unknown) =>
  `event: ${event}\ndata: ${typeof data === "string" ? data : JSON.stringify(data)}\n\n`;

const surfacePayload = {
  tool: "getContracts",
  tool_call_id: "call_1",
  messages: [{ version: "1.0", deleteSurface: { surfaceId: "contracts-x" } }],
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe("parseMcpStream", () => {
  it("delivers content frames in order", async () => {
    const onContent = vi.fn();
    await parseMcpStream(
      streamResponse([frame("content", { content: "Hello" }), frame("content", { content: " world" })]),
      onContent
    );
    expect(onContent.mock.calls).toEqual([["Hello"], [" world"]]);
  });

  it("maps tool_start/tool_cached to start and tool_result/tool_error to end", async () => {
    const onTool = vi.fn();
    await parseMcpStream(
      streamResponse([
        frame("tool_start", { tool: "a" }),
        frame("tool_cached", { tool: "b" }),
        frame("tool_result", { tool: "a" }),
        frame("tool_error", { tool: "b" }),
      ]),
      vi.fn(),
      onTool
    );
    expect(onTool.mock.calls).toEqual([
      ["start", "a"],
      ["start", "b"],
      ["end", "a"],
      ["end", "b"],
    ]);
  });

  it("hands document_ready payloads to onDocument", async () => {
    const onDocument = vi.fn();
    await parseMcpStream(
      streamResponse([
        frame("document_ready", {
          filename: "report.pdf",
          contentType: "application/pdf",
          contentBase64: "QUJD",
          size: 3,
        }),
      ]),
      vi.fn(),
      undefined,
      onDocument
    );
    expect(onDocument).toHaveBeenCalledWith({
      filename: "report.pdf",
      contentType: "application/pdf",
      contentBase64: "QUJD",
      size: 3,
    });
  });

  it("reassembles an a2ui frame split across three chunks", async () => {
    const onSurface = vi.fn();
    const text = frame("a2ui", surfacePayload);
    const dataStart = text.indexOf("data:");
    const a = dataStart + 20;
    const b = dataStart + 60;
    await parseMcpStream(
      streamResponse([text.slice(0, a), text.slice(a, b), text.slice(b)]),
      vi.fn(),
      undefined,
      undefined,
      onSurface
    );
    expect(onSurface).toHaveBeenCalledTimes(1);
    expect(onSurface).toHaveBeenCalledWith(surfacePayload);
  });

  it("skips a data line that is not JSON and keeps parsing", async () => {
    const onContent = vi.fn();
    await parseMcpStream(
      streamResponse([frame("content", "{not json"), frame("content", { content: "after" })]),
      onContent
    );
    expect(onContent.mock.calls).toEqual([["after"]]);
  });

  it("never calls onSurface when messages is missing or not an array", async () => {
    const onSurface = vi.fn();
    await parseMcpStream(
      streamResponse([
        frame("a2ui", {}),
        frame("a2ui", { messages: "x" }),
        frame("a2ui", { messages: { 0: "a" } }),
        frame("a2ui", "null"),
      ]),
      vi.fn(),
      undefined,
      undefined,
      onSurface
    );
    expect(onSurface).not.toHaveBeenCalled();
  });

  it("exports the a2ui size cap of 262144 UTF-16 code units", () => {
    expect(streamModule.MAX_A2UI_EVENT_CHARS).toBe(262144);
  });

  it("drops an oversize a2ui data line with a warning and still delivers the next content", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const onSurface = vi.fn();
    const onContent = vi.fn();
    const oversize = {
      ...surfacePayload,
      messages: [{ version: "1.0", pad: "x".repeat(262144) }],
    };
    await parseMcpStream(
      streamResponse([frame("a2ui", oversize), frame("content", { content: "kept" })]),
      onContent,
      undefined,
      undefined,
      onSurface
    );
    // Count assertion keeps the failure message on one line (TAP-friendly).
    expect(onSurface.mock.calls.length).toBe(0);
    expect(warn).toHaveBeenCalledWith(
      "[a2ui] dropped oversize event",
      expect.any(Number)
    );
    expect(onContent.mock.calls).toEqual([["kept"]]);
  });

  it("ignores data: [DONE]", async () => {
    const onContent = vi.fn();
    await parseMcpStream(
      streamResponse([frame("content", { content: "x" }), "data: [DONE]\n\n"]),
      onContent
    );
    expect(onContent.mock.calls).toEqual([["x"]]);
  });

  it("falls back to choices[0].message.content when the response has no body", async () => {
    const onContent = vi.fn();
    const response = {
      body: null,
      json: async () => ({ choices: [{ message: { content: "hi" } }] }),
    } as unknown as Response;
    await parseMcpStream(response, onContent);
    expect(onContent).toHaveBeenCalledWith("hi");
  });
});
