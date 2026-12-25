import { PortalRecovery } from "./portal-recovery";
import { portalAudience } from "../lib/portal-recovery";
import { Component, type ErrorInfo, type ReactNode } from "react";
import { isAssetLoadFailure, recoverFromAssetLoadFailure } from "../lib/frontend-asset-recovery";
import { RecoveryScreen } from "./offline-screen";

interface AppErrorBoundaryState {
  error: Error | null;
}

interface AppErrorBoundaryProps {
  children: ReactNode;
  resetKey: string;
  contained?: boolean;
}

export class AppErrorBoundary extends Component<AppErrorBoundaryProps, AppErrorBoundaryState> {
  state: AppErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): AppErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("The ERP workspace could not be rendered", error, info);
    recoverFromAssetLoadFailure(error);
  }

  componentDidUpdate(previousProps: AppErrorBoundaryProps) {
    if (previousProps.resetKey !== this.props.resetKey && this.state.error) {
      this.setState({ error: null });
    }
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;

    const assetFailure = isAssetLoadFailure(error);
    const audience = portalAudience(this.props.resetKey);
    if (audience)
      return (
        <PortalRecovery
          contained={!!this.props.contained}
          audience={audience}
          issue={assetFailure ? "update" : "load"}
          onRetry={() => (assetFailure ? window.location.reload() : this.setState({ error: null }))}
        />
      );

    return (
      <RecoveryScreen
        contained={!!this.props.contained}
        kind={assetFailure ? "update" : "load"}
        title={assetFailure ? "This page needs a refresh" : "This page could not be opened"}
        message={
          assetFailure
            ? "Reload to get the latest version of this page."
            : "Try opening this page again. If the problem continues, refresh your browser."
        }
        retryLabel={assetFailure ? "Reload page" : "Retry page"}
        onRetry={() => (assetFailure ? window.location.reload() : this.setState({ error: null }))}
        secondary={
          assetFailure
            ? { label: "Back to home", href: "/" }
            : { label: "Refresh", href: window.location.href }
        }
      />
    );
  }
}
