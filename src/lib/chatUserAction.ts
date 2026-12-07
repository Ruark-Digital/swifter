import type { A2uiClientAction } from "@/components/layouts/AIChatWidget/a2ui/buildClientAction";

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

// RED stubs: replaced in the GREEN commit.
export const isWriteConfirmAction = (_name: string): boolean => false;

export const buildUserActionRequestBody = (
  _userToken: string | null,
  _action: A2uiClientAction
): UserActionRequestBody => ({}) as UserActionRequestBody;
