import { useOnline } from "../shared/ui/offline-screen";
import { createBrowserRouter, RouterProvider, useLocation } from "react-router-dom";
import { useState, type ReactNode } from "react";
import { AppProviders } from "./providers";
import { AppRoutes } from "./routes";
import { AppErrorBoundary } from "../shared/ui/app-error-boundary";
import { UnsavedChangesProvider } from "../shared/navigation/unsaved-changes";
import { PwaStatus } from "../shared/pwa/pwa-status";
import { PushNotificationPrompt } from "../shared/pwa/push-notification-prompt";

function RouteErrorBoundary({ children }: { children: ReactNode }) {
  const location = useLocation();
  return (
    <AppErrorBoundary resetKey={`${location.pathname}${location.search}`}>
      {children}
    </AppErrorBoundary>
  );
}

export function App() {
  const online = useOnline();
  const [applicationUpdateAvailable, setApplicationUpdateAvailable] = useState(false);

  return (
    <AppProviders>
      <PwaStatus onUpdateAvailabilityChange={setApplicationUpdateAvailable} />
      <RouterProvider router={router} />
      <PushNotificationPrompt suppressed={!online || applicationUpdateAvailable} />
    </AppProviders>
  );
}

const router = createBrowserRouter([
  {
    path: "*",
    element: (
      <UnsavedChangesProvider>
        <RouteErrorBoundary>
          <AppRoutes />
        </RouteErrorBoundary>
      </UnsavedChangesProvider>
    ),
  },
]);
