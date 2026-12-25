import { Suspense, type ReactNode } from "react";
import { LoadingScreen } from "./offline-screen";
import { AppErrorBoundary } from "./app-error-boundary";

interface RouteContentBoundaryProps {
  children: ReactNode;
  resetKey: string;
}

export function RouteContentBoundary({ children, resetKey }: RouteContentBoundaryProps) {
  return (
    <AppErrorBoundary resetKey={resetKey} contained>
      <Suspense fallback={<LoadingScreen contained label="Loading page…" />}>{children}</Suspense>
    </AppErrorBoundary>
  );
}
