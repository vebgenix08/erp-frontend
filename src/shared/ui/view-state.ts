import { createContext, useContext, useState } from "react";

// Remember only view choices while the shell is mounted. No user data in local storage.
export const ViewState = createContext<Map<string, string> | null>(null);
export function useRememberedView<K extends string>(
  key: string,
  initial: K,
  available: readonly K[],
) {
  const cache = useContext(ViewState);
  const [choice, setChoice] = useState<{ key: string; value: K } | null>(null);
  const saved = choice?.key === key ? choice.value : cache?.get(key);
  const current = available.find((value) => value === saved) ?? initial;
  function select(next: K) {
    if (!available.includes(next)) return;
    cache?.set(key, next);
    setChoice({ key, value: next });
  }
  return [current, select] as const;
}
