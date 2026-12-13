DROP POLICY IF EXISTS "Public market data is readable by everyone" ON public.rhoze_onchain_trades;
REVOKE SELECT ON TABLE public.rhoze_onchain_trades FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.rhoze_onchain_trades TO service_role;