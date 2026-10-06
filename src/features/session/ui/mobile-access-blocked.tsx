import { Laptop, LogOut, Smartphone } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "../../../shared/ui/button";

export function MobileAccessBlocked() {
  return (
    <main className="grid min-h-screen place-items-center bg-slate-950 px-5 py-10 text-slate-100">
      <section className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl sm:p-8">
        <div className="flex items-center gap-3">
          <span className="grid size-12 place-items-center rounded-xl bg-blue-500/15 text-blue-300">
            <Laptop aria-hidden="true" size={24} />
          </span>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-300">
              Desktop access required
            </p>
            <h1 className="mt-1 text-xl font-bold text-white">Open this workspace on a computer</h1>
          </div>
        </div>

        <p className="mt-5 text-sm leading-6 text-slate-300">
          Administrative operations are available on laptop and desktop devices. Mobile access is
          provided to teachers, students, parents, and staff members with an active teaching
          assignment.
        </p>

        <div className="mt-5 flex items-start gap-3 rounded-xl border border-slate-800 bg-slate-950/70 p-4">
          <Smartphone aria-hidden="true" className="mt-0.5 shrink-0 text-slate-500" size={18} />
          <p className="text-xs leading-5 text-slate-400">
            No active class or subject assignment was found for this account. Sign in on a computer
            to continue, or ask the institution administrator to verify the teaching allocation.
          </p>
        </div>

        <Button
          asChild
          variant="outline"
          className="mt-6 w-full border-slate-700 bg-slate-900 text-slate-100 hover:bg-slate-800 hover:text-white"
        >
          <Link to="/logout">
            <LogOut aria-hidden="true" />
            Sign out
          </Link>
        </Button>
      </section>
    </main>
  );
}
