import { describe, expect, it } from "vitest";
import { squareSignature, timingSafeEqual } from "../../supabase/functions/_shared/square.ts";

describe("square webhook signature", () => {
  it("matches hmac of the notification url plus the raw body", async () => {
    const body = "{\"event_id\":\"evt\"}";
    const url = "https://example.com/functions/v1/square-webhook";
    const sig = await squareSignature("test-key", url, body);
    expect(timingSafeEqual(sig, await squareSignature("test-key", url, body))).toBe(true);
    expect(timingSafeEqual(sig, await squareSignature("test-key", url, body + " "))).toBe(false);
    expect(sig).not.toContain("test-key");
  });
});
