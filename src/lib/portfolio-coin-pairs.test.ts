import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const migration = readFileSync("drizzle/migrations/0053_portfolio_coin_pairs.sql", "utf8");
const discoverPages = ["discover.html", "public/discover.html", "public/discover/index.html"];

describe("public portfolio coin pairs", () => {
  it("exposes only the three public coin fields through the scoped function", () => {
    const sql = migration.replace(/\s+/g, " ");
    expect(sql).toContain("RETURNS TABLE(slug text, coin_mint text, coin_ticker text)");
    expect(sql).toContain("SELECT d.slug, d.coin_mint, d.coin_ticker FROM public.portfolio_details d WHERE d.coin_mint <> ''");
    expect(sql).toContain("SECURITY DEFINER SET search_path = public");
  });

  it("allows anonymous and signed-in execution without reopening table reads", () => {
    expect(migration).toContain("REVOKE ALL ON FUNCTION public.portfolio_coin_pairs() FROM PUBLIC;");
    expect(migration).toContain("GRANT EXECUTE ON FUNCTION public.portfolio_coin_pairs() TO anon, authenticated;");
    expect(migration).not.toMatch(/GRANT\s+SELECT\s+ON\s+public\.portfolio_details\s+TO\s+anon/i);
    expect(migration).not.toMatch(/CREATE\s+POLICY/i);
  });

  it("uses the RPC with an empty JSON POST body on every Discover mirror", () => {
    for (const path of discoverPages) {
      const html = readFileSync(path, "utf8");
      expect(html).toContain("post('rpc/portfolio_coin_pairs')");
      expect(html).toContain("method: 'POST'");
      expect(html).toContain("'Content-Type': 'application/json'");
      expect(html).toContain("body: '{}'");
      expect(html).not.toContain("get('portfolio_details?select=slug,coin_mint,coin_ticker");
      expect(html).toContain("indexCoinPairs(rels.concat(archive))");
    }
  });
});
