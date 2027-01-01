import { supabase } from "@/integrations/supabase/client";

type QueryResult = { data: unknown; error: { message: string } | null };

type Query = PromiseLike<QueryResult> & {
  select: (cols?: string) => Query;
  order: (col: string, opts?: { ascending?: boolean }) => Query;
  eq: (col: string, value: string | number) => Query;
  insert: (row: Record<string, unknown> | Record<string, unknown>[]) => Query;
  update: (patch: Record<string, unknown>) => Query;
  delete: () => Query;
  maybeSingle: () => Promise<QueryResult>;
};

type SessionClient = {
  from: (table: string) => Query;
  rpc: (fn: string, args?: Record<string, unknown>) => Promise<QueryResult>;
};

export const sessionDb = supabase as unknown as SessionClient;
