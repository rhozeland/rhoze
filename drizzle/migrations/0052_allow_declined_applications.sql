CREATE OR REPLACE FUNCTION public.release_set_application_status(p_token text, p_app_id uuid, p_status text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF p_status NOT IN ('applied','hired','declined') THEN RAISE EXCEPTION 'bad status'; END IF;
  UPDATE release_applications a SET status = p_status, updated_at = now() FROM releases r
  WHERE a.id = p_app_id AND r.id = a.release_id AND auth.uid() IS NOT NULL AND r.user_id = auth.uid();
  IF NOT FOUND THEN RAISE EXCEPTION 'not found'; END IF;
END $function$;