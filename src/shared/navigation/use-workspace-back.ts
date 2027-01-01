import { useLayoutEffect, useRef } from "react";
import { useLocation, useNavigate, useNavigationType } from "react-router-dom";

// Only follow entries observed while this workspace was mounted. The page before a
// direct link or refresh may belong to a different account, login, or another site.
export function useWorkspaceBack(home: string) {
  const { key, pathname } = useLocation();
  const action = useNavigationType();
  const navigate = useNavigate();
  const history = useRef<{ entries: { key: string; path: string }[]; index: number }>({
    entries: [],
    index: -1,
  });

  useLayoutEffect(() => {
    const trail = history.current;
    if (trail.entries[trail.index]?.key === key) return;

    if (action === "POP") {
      trail.index = trail.entries.findIndex((entry) => entry.key === key);
      if (trail.index !== -1) return;
      trail.entries = [];
    }
    if (action === "REPLACE" && trail.index >= 0) {
      trail.entries[trail.index] = { key, path: pathname };
    } else {
      trail.index += 1;
      trail.entries.splice(trail.index, trail.entries.length, { key, path: pathname });
    }
  }, [action, key, pathname]);

  return () => {
    const { entries, index } = history.current;
    let target = index - 1;
    while (target >= 0 && entries[target]?.path === pathname) target -= 1;
    if (target >= 0) void navigate(target - index);
    else void navigate(home, { replace: true });
  };
}
