import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  activateTenant,
  confirmTenantDeletion,
  deactivateTenant,
  getTenant,
  requestTenantDeletion,
  suspendTenant,
  updateTenant,
} from "../../features/platform-tenants/api/tenants.api";
import type { TenantRecord } from "../../features/platform-tenants/model/tenant.types";
import { TenantCampusPanel } from "../../features/platform-tenants/ui/tenant-campus-panel";
import { TenantForm } from "../../features/platform-tenants/ui/tenant-form";
import { Badge } from "../../shared/ui/badge";
import { Button } from "../../shared/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../../shared/ui/card";
import { ErrorState, LoadingState } from "../../shared/ui/page-state";

export function PlatformTenantDetailPage() {
  const { tenantId = "" } = useParams();
  const [tenant, setTenant] = useState<TenantRecord | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const load = () => {
    setError("");
    void getTenant(tenantId)
      .then(setTenant)
      .catch((value) => setError(value instanceof Error ? value.message : "Unable to load tenant"));
  };
  useEffect(load, [tenantId]);
  const mutate = async (operation: () => Promise<TenantRecord>) => {
    setBusy(true);
    setError("");
    try {
      setTenant(await operation());
    } catch (value) {
      setError(value instanceof Error ? value.message : "Tenant update failed");
    } finally {
      setBusy(false);
    }
  };
  if (error && !tenant) return <ErrorState message={error} retry={load} />;
  if (!tenant) return <LoadingState label="Loading tenant" />;
  return (
    <section className="space-y-5">
      {error ? <ErrorState message={error} /> : null}
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-slate-900">{tenant.name}</h2>
            <Badge
              variant={
                tenant.deletedAt
                  ? "destructive"
                  : tenant.status === "ACTIVE"
                    ? "success"
                    : tenant.status === "SUSPENDED"
                      ? "destructive"
                      : "secondary"
              }
            >
              {tenant.deletedAt ? "DELETED" : tenant.status.replaceAll("_", " ")}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-slate-500">{tenant.slug}</p>
        </div>
        <Button asChild variant="outline">
          <Link to={`/platform/tenants/${tenant.id}/onboarding`}>Administrator onboarding</Link>
        </Button>
      </header>
      <TenantCampusPanel tenantId={tenant.id} />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <Card>
          <CardHeader>
            <CardTitle>Institution record</CardTitle>
          </CardHeader>
          <CardContent>
            <TenantForm
              initialValue={tenant}
              submitLabel="Save tenant"
              onSubmit={async (input) => setTenant(await updateTenant(tenant.id, input))}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Lifecycle controls</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {tenant.deletedAt ? (
              <div className="space-y-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
                <p className="font-semibold">Deletion confirmed</p>
                <p className="text-xs">
                  This tenant is inactive and hidden from the default tenant list. Its data is
                  retained; no automatic purge is configured.
                </p>
                {tenant.purgeEligibleAt ? (
                  <p className="text-xs">
                    Retention review date: {new Date(tenant.purgeEligibleAt).toLocaleDateString()}
                  </p>
                ) : null}
              </div>
            ) : (
              <>
                <Button
                  className="w-full"
                  disabled={busy || tenant.status === "ACTIVE"}
                  onClick={() => void mutate(() => activateTenant(tenant.id))}
                >
                  Activate tenant
                </Button>
                <Button
                  className="w-full"
                  variant="outline"
                  disabled={busy || tenant.status === "SUSPENDED"}
                  onClick={() => void mutate(() => suspendTenant(tenant.id))}
                >
                  Suspend tenant
                </Button>
                <Button
                  className="w-full"
                  variant="outline"
                  disabled={busy || tenant.status === "INACTIVE"}
                  onClick={() => void mutate(() => deactivateTenant(tenant.id))}
                >
                  Deactivate tenant
                </Button>
                {!tenant.deletionRequestedAt ? (
                  <Button
                    className="w-full"
                    variant="destructive"
                    disabled={busy}
                    onClick={() => {
                      const reason = window.prompt("Record the tenant deletion reason");
                      if (reason?.trim())
                        void mutate(() => requestTenantDeletion(tenant.id, reason.trim()));
                    }}
                  >
                    Request deletion
                  </Button>
                ) : (
                  <>
                    <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                      Deletion requested. Confirming makes this tenant inactive and removes it from
                      the standard tenant list. Its data is retained for review.
                    </div>
                    <Button
                      className="w-full"
                      variant="destructive"
                      disabled={busy}
                      onClick={() => {
                        if (
                          window.confirm(
                            `Confirm deletion of ${tenant.name}? It will be hidden from the tenant list, while its data remains retained.`,
                          )
                        ) {
                          void mutate(() => confirmTenantDeletion(tenant.id));
                        }
                      }}
                    >
                      Confirm deletion
                    </Button>
                  </>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
