import { GraduationCap, LogOut } from "lucide-react";
import { Link } from "react-router-dom";
import { useSession } from "../../features/session/model/session-provider";

export function PortalStarterPage({ audience }: { audience: "Student" | "Parent" }) {
  const { session } = useSession();
  return (
    <main className="grid min-h-screen place-items-center bg-slate-50 p-6">
      <section className="w-full max-w-xl rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
          <GraduationCap />
        </div>
        <p className="mt-6 text-xs font-bold uppercase tracking-widest text-brand-700">
          {audience} portal
        </p>
        <h1 className="mt-2 text-2xl font-extrabold text-slate-950">Account access is ready</h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">
          Signed in as {session?.user.email ?? "an institution login ID"}. This route is ready for
          the portal design and data widgets.
        </p>
        <Link
          to="/logout"
          className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-brand-700"
        >
          <LogOut size={16} /> Sign out
        </Link>
      </section>
    </main>
  );
}
