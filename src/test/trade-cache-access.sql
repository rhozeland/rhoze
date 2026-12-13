-- Read-only regression check: every result must be true.
SELECT
  NOT has_table_privilege('anon', 'public.rhoze_onchain_trades', 'SELECT')
    AS visitors_cannot_read_trade_cache,
  NOT has_table_privilege('authenticated', 'public.rhoze_onchain_trades', 'SELECT')
    AS signed_in_accounts_cannot_read_trade_cache,
  has_table_privilege('service_role', 'public.rhoze_onchain_trades', 'SELECT')
    AS public_feed_service_can_read_trade_cache,
  EXISTS (
    SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relname = 'rhoze_onchain_trades'
      AND c.relrowsecurity
  ) AS trade_cache_row_protection_enabled,
  NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'rhoze_onchain_trades'
      AND cmd IN ('SELECT', 'ALL')
      AND roles && ARRAY['anon', 'authenticated', 'public']::name[]
  ) AS no_direct_public_trade_read_policy;