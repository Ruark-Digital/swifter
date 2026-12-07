import { describe, expect, it } from "vitest";
import {
  assertEventStream,
  buildUserActionRequestBody,
  isWriteConfirmAction,
  WRITE_CONFIRM_ACTIONS,
} from "../chatUserAction";
import type { A2uiClientAction } from "@/components/layouts/AIChatWidget/a2ui/buildClientAction";

const FINGERPRINT = "0123456789abcdef0123456789abcdef";

const confirmAction: A2uiClientAction = {
  name: "confirm_write",
  surfaceId: "confirm-1b2c3d4e-0000-4000-8000-000000000002",
  sourceComponentId: "ok",
  timestamp: "2026-12-07T10:00:00.000Z",
  context: { fingerprint: FINGERPRINT },
};

describe("buildUserActionRequestBody", () => {
  it("has exactly the userToken, stream, messages and userAction keys", () => {
    const body = buildUserActionRequestBody("tok", confirmAction);

    expect(Object.keys(body).join(",")).toBe("userToken,stream,messages,userAction");
    expect(body.userToken).toBe("tok");
    expect(body.stream).toBe(true);
    expect(Array.isArray(body.messages) && body.messages.length).toBe(0);
    expect(Object.keys(body.userAction).join(",")).toBe("version,action");
    expect(body.userAction.version).toBe("1.0");
  });

  it("copies only name, surfaceId, sourceComponentId, timestamp and context", () => {
    const input = {
      ...confirmAction,
      userMessage: "approve it",
      toolName: "postContractsInvoiceApproveByContractIdInvoiceId",
      args: { contractId: "c1" },
      params: { invoiceId: "i1" },
    } as A2uiClientAction;

    const { action } = buildUserActionRequestBody("tok", input).userAction;

    expect(Object.keys(action).join(",")).toBe(
      "name,surfaceId,sourceComponentId,timestamp,context"
    );
    expect(action.name).toBe("confirm_write");
    expect(action.surfaceId).toBe(confirmAction.surfaceId);
    expect(action.sourceComponentId).toBe("ok");
    expect(action.timestamp).toBe("2026-12-07T10:00:00.000Z");
  });

  it("sends a context of exactly { fingerprint }", () => {
    const input: A2uiClientAction = {
      ...confirmAction,
      context: { fingerprint: FINGERPRINT, tool: "postApprove", amount: 5 },
    };

    const { context } = buildUserActionRequestBody("tok", input).userAction.action;

    expect(JSON.stringify(context)).toBe(JSON.stringify({ fingerprint: FINGERPRINT }));
  });

  it("serializes with no tool name, arguments or params", () => {
    const input = {
      ...confirmAction,
      toolName: "x",
      args: {},
      params: {},
    } as A2uiClientAction;

    const json = JSON.stringify(buildUserActionRequestBody("tok", input));

    for (const banned of ["toolName", "args", "params", "userMessage"]) {
      expect(json.includes(`"${banned}"`)).toBe(false);
    }
    expect(json).toBe(
      JSON.stringify({
        userToken: "tok",
        stream: true,
        messages: [],
        userAction: { version: "1.0", action: confirmAction },
      })
    );
  });
});

describe("isWriteConfirmAction", () => {
  it("is true only for confirm_write and cancel_write", () => {
    expect(WRITE_CONFIRM_ACTIONS).toEqual(["confirm_write", "cancel_write"]);
    expect(isWriteConfirmAction("confirm_write")).toBe(true);
    expect(isWriteConfirmAction("cancel_write")).toBe(true);
    expect(isWriteConfirmAction("open_contract")).toBe(false);
    expect(isWriteConfirmAction("")).toBe(false);
  });
});

describe("assertEventStream", () => {
  it("passes an SSE response through unchanged", async () => {
    const response = new Response('event: done\ndata: {"finished":true}\n\n', {
      status: 200,
      headers: { "Content-Type": "text/event-stream; charset=utf-8" },
    });

    await expect(assertEventStream(response)).resolves.toBe(response);
  });

  it("rejects a 200 JSON body and surfaces its code", async () => {
    const response = new Response(
      JSON.stringify({ error: "AI is not enabled for this user", code: "AI_UNAVAILABLE" }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );

    await expect(assertEventStream(response)).rejects.toThrow("API Error: 200 - AI_UNAVAILABLE");
  });

  it("rejects a non-SSE body that is not JSON", async () => {
    const response = new Response("<html></html>", {
      status: 200,
      headers: { "Content-Type": "text/html" },
    });

    await expect(assertEventStream(response)).rejects.toThrow("API Error: 200 - UNEXPECTED_RESPONSE");
  });
});
