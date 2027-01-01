import { describe, expect, it } from "vitest";
import { ApiError, friendlyApiMessage } from "./api-error";

describe("friendlyApiMessage", () => {
  it("replaces function timeouts without showing request IDs or internal details", () => {
    expect(friendlyApiMessage("RequestId: abc-123 Error: Task timed out after 25.00 seconds")).toBe(
      "The service took too long to respond. Please try again.",
    );
  });
  it("hides raw AWS throttling diagnostics", () => {
    const error = new Error(
      "software.amazon.awssdk.services.lambda.model.TooManyRequestsException: Rate Exceeded. (Service: Lambda, Status Code: 429, Request ID: abc-123)",
    );

    expect(friendlyApiMessage(error)).toBe(
      "The system is temporarily busy. Please try again in a moment.",
    );
  });

  it("keeps an already normalized busy message", () => {
    expect(
      friendlyApiMessage(
        new ApiError({
          code: "SERVICE_BUSY",
          message: "The service is temporarily busy.",
          retryable: true,
        }),
      ),
    ).toBe("This view is temporarily busy. Your data is safe. Please wait a moment and try again.");
  });

  it("preserves useful user-facing errors", () => {
    expect(friendlyApiMessage(new Error("Select a campus before continuing."))).toBe(
      "Select a campus before continuing.",
    );
  });

  it("replaces low-level abort diagnostics with a retryable message", () => {
    expect(friendlyApiMessage(new Error("signal is aborted without reason"))).toBe(
      "This view was interrupted while loading. Please try again.",
    );
    expect(friendlyApiMessage(new DOMException("Aborted", "AbortError"))).toBe(
      "This view was interrupted while loading. Please try again.",
    );
  });
});
