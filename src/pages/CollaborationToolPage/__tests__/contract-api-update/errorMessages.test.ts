/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, expect, it } from "vitest";
import { friendlyAiError } from "../../collab/useAiRedlineSuggestions";

const axiosError = (status: number, message?: string) =>
  Object.assign(new Error(`Request failed with status code ${status}`), {
    response: { status, data: message ? { message } : {} },
  });

// Loaded dynamically so this file runs (and fails cleanly) before the helper existed.
const loadLib = async (): Promise<any> => {
  const path = "@/lib/apiErrorMessage";
  return import(/* @vite-ignore */ path).catch(() => ({}));
};

describe("server error messages reach the user", () => {
  it("AI failures show the BE taxonomy message, not a generic line", () => {
    expect(
      friendlyAiError(
        axiosError(503, "The AI provider is rate limiting requests. Please try again in a moment."),
      ),
    ).toBe("The AI provider is rate limiting requests. Please try again in a moment.");
    expect(
      friendlyAiError(
        axiosError(502, "The AI provider account is out of credits. Contact your administrator."),
      ),
    ).toBe("The AI provider account is out of credits. Contact your administrator.");
  });

  it("still hides raw axios text when the BE sends no message", () => {
    expect(friendlyAiError(axiosError(500))).toMatch(/unavailable/i);
  });

  it("422 validation errors show the readable field message", () => {
    expect(
      friendlyAiError(axiosError(422, 'Validation Error - "redlines[0].text" is required')),
    ).toBe('Validation Error - "redlines[0].text" is required');
  });

  it("a 409 approval says the contract is already decided", async () => {
    const lib = await loadLib();
    expect(typeof lib.alreadyDecidedMessage).toBe("function");
    expect(lib.alreadyDecidedMessage(axiosError(409, "Contract already approved"), "Contract")).toBe(
      "Contract already approved. The page now shows its current status.",
    );
    expect(lib.alreadyDecidedMessage(axiosError(409, "MSA contract already rejected"), "MSA")).toBe(
      "MSA contract already rejected. The page now shows its current status.",
    );
    expect(lib.alreadyDecidedMessage(axiosError(400, "Bad"), "Contract")).toBeNull();
  });

  it("download/restore errors never show 'Request failed with status code'", async () => {
    const lib = await loadLib();
    expect(typeof lib.apiErrorMessage).toBe("function");
    expect(lib.apiErrorMessage(axiosError(404), "Could not download the contract.")).toBe(
      "Could not download the contract.",
    );
    expect(
      lib.apiErrorMessage(
        axiosError(422, "The stored document could not be converted to DOCX. Please export from the editor."),
        "x",
      ),
    ).toBe("The stored document could not be converted to DOCX. Please export from the editor.");
  });
});
