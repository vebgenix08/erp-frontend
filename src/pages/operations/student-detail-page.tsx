import { ArrowLeft, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";

export function RoleWorkspaceStudentDetailPage() {
  return (
    <section className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <span className="grid h-11 w-11 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
        <ShieldCheck size={22} />
      </span>
      <h1 className="mt-4 text-xl font-bold text-slate-900">Detailed student profile restricted</h1>
      <p className="mt-2 text-sm leading-6 text-slate-600">
        This role can look up a student’s name, class, and section. Contact, guardian, finance,
        attendance, and academic records require separate authorization.
      </p>
      <Link
        to="/operations/students"
        className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-brand-700 hover:underline"
      >
        <ArrowLeft size={16} /> Return to student lookup
      </Link>
    </section>
  );
}
