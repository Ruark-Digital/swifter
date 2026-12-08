import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import confirmFrameRaw from "../../__tests__/fixtures/confirm-card.golden.sse?raw";
import { A2uiSurface } from "../A2uiSurface";
import { buildClientAction } from "../buildClientAction";
import {
  initialSurfaceStore,
  surfaceStoreReducer,
  SWIFTPRO_CATALOG_ID,
  type SurfaceState,
  type SurfaceStoreState,
} from "../surfaceStore";

const SURFACE_ID = "confirm-1b2c3d4e-0000-4000-8000-000000000002";
const FINGERPRINT = "0123456789abcdef0123456789abcdef";

const goldenState = (): SurfaceStoreState => {
  const dataLine = confirmFrameRaw
    .replace(/\r\n/g, "\n")
    .split("\n")
    .find((line) => line.startsWith("data: "));
  const payload = JSON.parse((dataLine ?? "").slice("data: ".length));
  return surfaceStoreReducer(initialSurfaceStore, {
    type: "apply",
    messageId: "m1",
    messages: payload.messages,
  });
};

// The server's status update after a click (05-06 contract).
const statusUpdate = (status: string, statusLabel: string, inert: boolean) =>
  [
    ["/status", status],
    ["/statusLabel", statusLabel],
    ["/inert", inert],
  ].map(([path, value]) => ({
    version: "1.0",
    updateDataModel: { surfaceId: SURFACE_ID, path, value },
  }));

const applyStatus = (
  state: SurfaceStoreState,
  status: string,
  statusLabel: string,
  inert: boolean
): SurfaceState =>
  surfaceStoreReducer(state, {
    type: "apply",
    messageId: "m2",
    messages: statusUpdate(status, statusLabel, inert),
  }).surfaces[SURFACE_ID];

const confirmButton = () => screen.getByRole("button", { name: "Confirm" });
const cancelButton = () => screen.getByRole("button", { name: "Cancel" });

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-07T10:00:00Z"));
});

afterEach(() => {
  vi.useRealTimers();
});

describe("confirm card", () => {
  it("renders the golden card with values, the pending badge and enabled buttons", () => {
    render(<A2uiSurface surface={goldenState().surfaces[SURFACE_ID]} onAction={vi.fn()} />);

    expect(screen.getByText("Confirm: Contracts invoice approve")).toBeInTheDocument();
    for (const cell of ["action", "approved", "comment", "Matches PO 1182"]) {
      expect(screen.getByRole("cell", { name: cell })).toBeInTheDocument();
    }
    expect(screen.getByText("Awaiting confirmation")).toBeInTheDocument();
    expect(confirmButton()).toBeEnabled();
    expect(cancelButton()).toBeEnabled();
  });

  it("clicking Confirm sends one fingerprint-only v1.0 action", () => {
    const onAction = vi.fn();
    render(<A2uiSurface surface={goldenState().surfaces[SURFACE_ID]} onAction={onAction} />);

    fireEvent.click(confirmButton());

    expect(onAction).toHaveBeenCalledTimes(1);
    const action = onAction.mock.calls[0][0];
    expect(Object.keys(action)).toEqual([
      "name",
      "surfaceId",
      "sourceComponentId",
      "timestamp",
      "context",
    ]);
    expect(action.name).toBe("confirm_write");
    expect(action.surfaceId).toBe(SURFACE_ID);
    expect(action.sourceComponentId).toBe("ok");
    expect(new Date(action.timestamp).toISOString()).toBe(action.timestamp);
    expect(action.context).toEqual({ fingerprint: FINGERPRINT });
  });

  it("locks both buttons right after a click", () => {
    const onAction = vi.fn(() => new Promise<void>(() => {}));
    render(<A2uiSurface surface={goldenState().surfaces[SURFACE_ID]} onAction={onAction} />);

    fireEvent.click(confirmButton());

    // Scalar checks keep the failure report on one line.
    expect((confirmButton() as HTMLButtonElement).disabled).toBe(true);
    expect((cancelButton() as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(confirmButton());
    fireEvent.click(cancelButton());
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it("shows Confirmed and stays disabled after the confirmed status update", () => {
    const state = goldenState();
    const onAction = vi.fn(() => new Promise<void>(() => {}));
    const { rerender } = render(
      <A2uiSurface surface={state.surfaces[SURFACE_ID]} onAction={onAction} />
    );
    fireEvent.click(confirmButton());

    rerender(
      <A2uiSurface
        surface={applyStatus(state, "confirmed", "Confirmed", true)}
        onAction={onAction}
      />
    );

    expect(screen.getByText("Confirmed")).toBeInTheDocument();
    expect(confirmButton()).toBeDisabled();
    expect(cancelButton()).toBeDisabled();
  });

  it("a failed status update re-enables both buttons", () => {
    const state = goldenState();
    const onAction = vi.fn(() => new Promise<void>(() => {}));
    const { rerender } = render(
      <A2uiSurface surface={state.surfaces[SURFACE_ID]} onAction={onAction} />
    );
    fireEvent.click(confirmButton());
    expect(confirmButton()).toBeDisabled();

    rerender(
      <A2uiSurface
        surface={applyStatus(
          state,
          "failed",
          "Failed. Nothing was changed. You can try again.",
          false
        )}
        onAction={onAction}
      />
    );

    expect(
      screen.getByText("Failed. Nothing was changed. You can try again.")
    ).toBeInTheDocument();
    expect(confirmButton()).toBeEnabled();
    expect(cancelButton()).toBeEnabled();
  });

  it("re-enables both buttons when onAction rejects", async () => {
    const onAction = vi.fn(() => Promise.reject(new Error("network")));
    render(<A2uiSurface surface={goldenState().surfaces[SURFACE_ID]} onAction={onAction} />);

    fireEvent.click(cancelButton());
    expect(cancelButton()).toBeDisabled();
    await act(async () => {});

    expect(onAction).toHaveBeenCalledTimes(1);
    expect(confirmButton()).toBeEnabled();
    expect(cancelButton()).toBeEnabled();
  });

  it("disables the buttons once the card is past expiresAt", () => {
    vi.setSystemTime(new Date("2026-12-07T10:05:01Z"));
    render(<A2uiSurface surface={goldenState().surfaces[SURFACE_ID]} onAction={vi.fn()} />);

    expect(confirmButton()).toBeDisabled();
    expect(cancelButton()).toBeDisabled();
  });

  it("the 30-second tick disables the buttons when the card expires", () => {
    vi.setSystemTime(new Date("2026-12-07T10:04:50Z"));
    const onAction = vi.fn();
    render(<A2uiSurface surface={goldenState().surfaces[SURFACE_ID]} onAction={onAction} />);
    expect(confirmButton()).toBeEnabled();

    act(() => {
      vi.advanceTimersByTime(31_000);
    });

    expect(confirmButton()).toBeDisabled();
    expect(cancelButton()).toBeDisabled();
    fireEvent.click(confirmButton());
    expect(onAction).not.toHaveBeenCalled();
  });

  it("re-checks expiry on click", () => {
    vi.setSystemTime(new Date("2026-12-07T10:04:59Z"));
    const onAction = vi.fn();
    render(<A2uiSurface surface={goldenState().surfaces[SURFACE_ID]} onAction={onAction} />);
    expect(confirmButton()).toBeEnabled();

    // Clock passes expiresAt without the tick running.
    vi.setSystemTime(new Date("2026-12-07T10:05:02Z"));
    fireEvent.click(confirmButton());

    expect(onAction).not.toHaveBeenCalled();
    expect(confirmButton()).toBeDisabled();
  });

  it("disables the buttons without an onAction prop", () => {
    render(<A2uiSurface surface={goldenState().surfaces[SURFACE_ID]} />);

    expect(confirmButton()).toBeDisabled();
    expect(cancelButton()).toBeDisabled();
  });

  it("mount and updates never send an action", () => {
    const state = goldenState();
    const onAction = vi.fn();
    const { rerender, unmount } = render(
      <A2uiSurface surface={state.surfaces[SURFACE_ID]} onAction={onAction} />
    );
    rerender(
      <A2uiSurface
        surface={applyStatus(state, "confirmed", "Confirmed", true)}
        onAction={onAction}
      />
    );
    act(() => {
      vi.advanceTimersByTime(10 * 60_000);
    });
    unmount();

    expect(onAction).not.toHaveBeenCalled();
  });
});

describe("buildClientAction", () => {
  const surfaceWith = (action: unknown): SurfaceState =>
    surfaceStoreReducer(initialSurfaceStore, {
      type: "apply",
      messageId: "m1",
      messages: [
        {
          version: "1.0",
          createSurface: {
            surfaceId: "s1",
            catalogId: SWIFTPRO_CATALOG_ID,
            components: [
              { id: "root", component: "Button", child: "t", action },
              { id: "t", component: "Text", text: "Go" },
            ],
            dataModel: { id: "AIGCON003", count: 3, open: true, nested: { a: 1 }, empty: "" },
          },
        },
      ],
    }).surfaces.s1;

  const build = (action: unknown) => {
    const surface = surfaceWith(action);
    return buildClientAction(
      surface,
      surface.components.root,
      new Date("2026-12-07T10:00:00.000Z")
    );
  };

  it("resolves @path context values to primitives and keeps literals", () => {
    const action = build({
      event: {
        name: "open_contract",
        context: {
          id: { "@path": "/id" },
          count: { "@path": "/count" },
          open: { "@path": "/open" },
          literal: "x",
          n: 2,
        },
      },
    });

    expect(action).toEqual({
      name: "open_contract",
      surfaceId: "s1",
      sourceComponentId: "root",
      timestamp: "2026-12-07T10:00:00.000Z",
      context: { id: "AIGCON003", count: 3, open: true, literal: "x", n: 2 },
    });
  });

  it("drops object values, @path to an object, missing paths and @call values", () => {
    const action = build({
      event: {
        name: "open_contract",
        context: {
          obj: { a: 1 },
          nested: { "@path": "/nested" },
          missing: { "@path": "/nope" },
          call: { "@call": "now" },
          keep: "k",
        },
      },
    });

    expect(action?.context).toEqual({ keep: "k" });
  });

  it("includes userMessage only when it resolves to a non-empty string", () => {
    expect(
      build({ event: { name: "open_contract", userMessage: "Open contract AIGCON003" } })
        ?.userMessage
    ).toBe("Open contract AIGCON003");
    expect(
      build({ event: { name: "open_contract", userMessage: { "@path": "/id" } } })
        ?.userMessage
    ).toBe("AIGCON003");
    for (const userMessage of ["", { "@path": "/empty" }, { "@path": "/count" }, 5]) {
      const action = build({ event: { name: "open_contract", userMessage } });
      expect(action).not.toBeNull();
      expect(action && "userMessage" in action).toBe(false);
    }
  });

  it("returns null without a non-empty event name", () => {
    expect(build(undefined)).toBeNull();
    expect(build({ event: { name: "" } })).toBeNull();
    expect(build({ event: { context: {} } })).toBeNull();
    expect(build({ name: "confirm_write" })).toBeNull();
  });
});
