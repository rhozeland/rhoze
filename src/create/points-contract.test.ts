import { describe, expect, it } from "vitest";
import { signHandoff, verifyRhozeosSignIn } from "./handoff-contract";
import { redeemBlock, serviceMessage, serviceSignatureOk, signServiceCall } from "./points-contract";

describe("RhozeOS points contract", () => {
  it("lets half a pledge through and stops a larger spend", () => {
    expect(redeemBlock(500, 1000)).toBeNull();
    expect(redeemBlock(501, 1000)).toBe("over_half");
    expect(redeemBlock(10, 0)).toBe("pledge_cents_required");
  });

  it("accepts the signed service call and rejects a different email", async () => {
    const ts = String(Math.floor(Date.now() / 1000));
    const message = serviceMessage(ts, "GET", "points-balance", "ada@example.com");
    const signature = await signServiceCall("secret", message);
    expect(await serviceSignatureOk("secret", ts, signature, message)).toBe(true);
    expect(await serviceSignatureOk("secret", ts, signature, serviceMessage(ts, "GET", "points-balance", "other@example.com"))).toBe(false);
  });

  it("opens a session only for a RhozeOS-signed token", async () => {
    const exp = Math.floor(Date.now() / 1000) + 60;
    const inbound = await signHandoff("secret", { iss: "rhozeos", aud: "rhozeland.com", email: "ada@example.com", email_verified: true, exp } as never);
    expect((await verifyRhozeosSignIn("secret", inbound))?.email).toBe("ada@example.com");
    const outbound = await signHandoff("secret", {
      iss: "rhozeland.com", aud: "rhozeos", sub: "u", email: "ada@example.com", email_verified: true,
      handoff_id: "h", snapshot_hash: "abc", schema_version: 1, exp, jti: "h",
    });
    expect(await verifyRhozeosSignIn("secret", outbound)).toBeNull();
  });
});
