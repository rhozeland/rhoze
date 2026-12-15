import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { COVERS } from "./covers";

describe("cover manifest", () => {
  it("matches the file the homepage reads", () => {
    const pub = JSON.parse(readFileSync("public/covers.json", "utf8"));
    expect(pub).toEqual(COVERS);
  });
  it("keeps product photography fully inside the frame", () => {
    expect(COVERS["toronto-wholesale-meats"].fit).toBe("contain");
    expect(COVERS["toronto-wholesale-meats"].poster).toBeTruthy();
  });
});
