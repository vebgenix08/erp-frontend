import { describe, expect, it } from "vitest";
import { urlBase64ToUint8Array } from "./push-notifications";

describe("push notification helpers", () => {
  it("converts an unpadded VAPID base64url key into bytes", () => {
    expect([...urlBase64ToUint8Array("AQID-v8")]).toEqual([1, 2, 3, 250, 255]);
  });
});
