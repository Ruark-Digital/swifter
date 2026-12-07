import type { A2uiClientAction } from "@/components/layouts/AIChatWidget/a2ui/buildClientAction";

// Confirm-card actions that go to the server as a userAction (05-06). Every other
// action name is a normal chat turn (per D-10).
export const WRITE_CONFIRM_ACTIONS = ["confirm_write", "cancel_write"] as const;

export interface UserActionRequestBody {
  userToken: string | null;
  stream: true;
  messages: [];
  userAction: {
    version: "1.0";
    action: Pick<
      A2uiClientAction,
      "name" | "surfaceId" | "sourceComponentId" | "timestamp" | "context"
    >;
  };
}

export const isWriteConfirmAction = (name: string): boolean =>
  (WRITE_CONFIRM_ACTIONS as readonly string[]).includes(name);

// Request body for a confirm-card click. Only the server-issued fingerprint
// travels in context; the client never sends a tool name or arguments (per D-09).
export const buildUserActionRequestBody = (
  userToken: string | null,
  action: A2uiClientAction
): UserActionRequestBody => {
  const { fingerprint } = action.context;
  return {
    userToken,
    stream: true,
    messages: [],
    userAction: {
      version: "1.0",
      action: {
        name: action.name,
        surfaceId: action.surfaceId,
        sourceComponentId: action.sourceComponentId,
        timestamp: action.timestamp,
        context: typeof fingerprint === "string" ? { fingerprint } : {},
      },
    },
  };
};
