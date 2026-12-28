import { useEffect, useMemo, useState } from "react";
import { Boxes } from "lucide-react";
import { listTenants } from "../../features/platform-tenants/api/tenants.api";
import type { TenantRecord } from "../../features/platform-tenants/model/tenant.types";
import {
  listTenantCapabilityCatalog,
  listPlatformEntitlements,
  setPlatformEntitlement,
} from "../../features/platform-entitlements/api/platform-entitlements.api";
import type {
  PlatformEntitlement,
  TenantCapability,
} from "../../features/platform-entitlements/model/platform-entitlement.types";
import { ErrorState, LoadingState } from "../../shared/ui/page-state";
import { Card, CardContent } from "../../shared/ui/card";
import { Badge } from "../../shared/ui/badge";
import { Label } from "../../shared/ui/label";
import { cn } from "../../shared/ui/utils";
import {
  buildVisibleTenantCapabilities,
  getNextTenantCapabilityStatus,
} from "./entitlements-page.model";

export function PlatformEntitlementsPage() {
  const [tenants, setTenants] = useState<TenantRecord[]>([]);
  const [capabilities, setCapabilities] = useState<TenantCapability[]>([]);
  const [items, setItems] = useState<PlatformEntitlement[]>([]);
  const [selected, setSelected] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");

  const load = () => {
    setLoading(true);
    setError(null);
    void Promise.all([listTenants(), listTenantCapabilityCatalog(), listPlatformEntitlements()])
      .then(([t, catalog, e]) => {
        const active = t.filter((x) => !x.deletedAt);
        setTenants(active);
        setCapabilities(catalog);
        setItems(e);
        setSelected((current) =>
          active.some((row) => row.id === current) ? current : active[0]?.id || "",
        );
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Unable to load entitlements"))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const visible = useMemo(() => {
    return buildVisibleTenantCapabilities(capabilities, items, selected);
  }, [capabilities, items, selected]);

  async function toggle(featureCode: string, current?: PlatformEntitlement) {
    setError(null);
    setBusy(featureCode);
    try {
      const updated = await setPlatformEntitlement({
        tenantId: selected,
        featureCode,
        status: getNextTenantCapabilityStatus(current, featureCode),
      });
      setItems((values) => [...values.filter((x) => x.id !== updated.id), updated]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to update entitlement");
    } finally {
      setBusy("");
    }
  }

  if (loading) return <LoadingState label="Loading tenant entitlements" />;
  if (error && !tenants.length) return <ErrorState message={error} retry={load} />;

  return (
    <section className="space-y-6">
      {/* Header */}
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Tenant capabilities</h2>
          <p className="mt-1 text-sm text-slate-500">
            Select a tenant to manage access. WhatsApp starts off. Grant access here, then the
            tenant administrator can enable it in Notifications.
          </p>
        </div>
      </header>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {/* Toolbar / Selector */}
      <div className="flex flex-wrap items-end justify-between gap-4 p-4 rounded-lg border border-slate-200 bg-slate-50/50">
        <div className="w-72 space-y-1.5">
          <Label htmlFor="tenant-select">Tenant</Label>
          <select
            id="tenant-select"
            disabled={!!busy}
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
            className="flex h-9 w-full rounded-md border border-slate-200 bg-white px-3 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-accent-600"
          >
            {tenants.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>
        <span className="text-xs font-semibold text-slate-500 bg-slate-100 px-3 py-1.5 rounded-full leading-none">
          {visible.filter((x) => x.isEnabled).length} enabled
        </span>
      </div>

      {/* Feature Grid List */}
      <div className="space-y-3">
        {visible.map(({ capability, entitlement, isEnabled, statusLabel, blockedReason }) => {
          return (
            <Card key={capability.code}>
              <CardContent className="p-4 flex flex-wrap items-start justify-between gap-4">
                <div className="flex gap-3.5 min-w-0 flex-1">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
                    <Boxes size={17} />
                  </span>
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <strong className="text-sm font-bold text-slate-800">
                        {capability.name}
                      </strong>
                      <Badge variant={isEnabled ? "success" : "secondary"}>{statusLabel}</Badge>
                    </div>
                    <p className="text-xs text-slate-500 leading-normal">
                      {capability.description}
                    </p>
                    {capability.dependencies.length > 0 && (
                      <p className="text-xs text-slate-500">
                        Requires{" "}
                        {capability.dependencies
                          .map(
                            (code) => capabilities.find((item) => item.code === code)?.name ?? code,
                          )
                          .join(", ")}
                      </p>
                    )}
                    {blockedReason && (
                      <p className="text-[10px] font-semibold text-rose-500 mt-1">
                        {blockedReason}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center self-center shrink-0">
                  {/* Inline Toggle Switch */}
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      aria-label={capability.name}
                      disabled={!selected || !!busy || Boolean(blockedReason)}
                      checked={isEnabled}
                      onChange={() => void toggle(capability.code, entitlement)}
                      className="sr-only peer"
                    />
                    <div
                      className={cn(
                        "w-9 h-5 bg-slate-200 peer-focus-visible:ring-2 peer-focus-visible:ring-blue-500 peer-focus-visible:ring-offset-2 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-accent-600",
                        (busy === capability.code || Boolean(blockedReason)) &&
                          "opacity-50 cursor-not-allowed",
                      )}
                    ></div>
                  </label>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </section>
  );
}
