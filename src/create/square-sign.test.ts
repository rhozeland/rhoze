import { describe, expect, it } from "vitest";
import { squareEnvironment, squareHost, squareLocationId, squareSignature, squareWebhookUrl, timingSafeEqual } from "../../supabase/functions/_shared/square.ts";

describe("square webhook signature", () => {
  it("matches hmac of the notification url plus the raw body", async () => {
    const body = "{\"event_id\":\"evt\"}";
    const url = "https://example.com/functions/v1/square-webhook";
    const sig = await squareSignature("test-key", url, body);
    expect(timingSafeEqual(sig, await squareSignature("test-key", url, body))).toBe(true);
    expect(timingSafeEqual(sig, await squareSignature("test-key", url, body + " "))).toBe(false);
    expect(sig).not.toContain("test-key");
  });

  it("defaults location, production host, and this project's webhook URL", () => {
    expect(squareLocationId(undefined)).toBe("DDWDTXBFW3T4R");
    expect(squareEnvironment(undefined)).toBe("production");
    expect(squareHost(undefined)).toBe("https://connect.squareup.com");
    expect(squareHost("sandbox")).toBe("https://connect.squareupsandbox.com");
    expect(squareWebhookUrl("", "https://hdlpvcsxyxirywjkhsui.supabase.co")).toBe("https://hdlpvcsxyxirywjkhsui.supabase.co/functions/v1/square-webhook");
  });
});
