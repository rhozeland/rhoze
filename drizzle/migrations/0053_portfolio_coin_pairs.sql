CREATE OR REPLACE FUNCTION public.portfolio_coin_pairs()
RETURNS TABLE(slug text, coin_mint text, coin_ticker text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT d.slug, d.coin_mint, d.coin_ticker
  FROM public.portfolio_details d
  WHERE d.coin_mint <> ''
$$;
REVOKE ALL ON FUNCTION public.portfolio_coin_pairs() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.portfolio_coin_pairs() TO anon, authenticated;