import { useSearchParams } from "react-router-dom";

/**
 * Remember a tab in the address bar.
 * Coming back to the browser tab reloads the app, and this puts you on the same view.
 */
export function useSearchParam(key: string, fallback: string, allowed?: readonly string[]) {
  const [params, setParams] = useSearchParams();
  const raw = params.get(key);
  const value = raw && (!allowed || allowed.includes(raw)) ? raw : fallback;
  const setValue = (next: string | null) => {
    const copy = new URLSearchParams(params);
    if (next == null || next === "" || next === fallback) copy.delete(key);
    else copy.set(key, next);
    setParams(copy, { replace: true });
  };
  return [value, setValue] as const;
}
