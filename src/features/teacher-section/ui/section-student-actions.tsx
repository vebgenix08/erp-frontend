import { useEffect, useState } from "react";
import { KeyRound, UserRoundPlus, ArrowRightLeft } from "lucide-react";
import { Button } from "../../../shared/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogBody,
  DialogFooter,
} from "../../../shared/ui/dialog";
import { ChoiceSelect } from "../../../shared/ui/choice-select";
import { appDateInput } from "../../../shared/lib/date-format";
import {
  getStudentPortalAccess,
  provisionPortalAccount,
  resetPortalPassword,
  type PortalAccount,
} from "../../students/api/students.api";
import { assignSectionMentor } from "../api/teacher-section.api";
import type { SectionStudent, TeacherSectionWorkspaceResult } from "../model/teacher-section.types";

interface Props {
  student: SectionStudent;
  section: TeacherSectionWorkspaceResult;
  academicYearId: string;
  refresh: () => Promise<void>;
}
type Action = "login" | "mentor";

export function SectionStudentActions(props: Props) {
  const { section, student } = props;
  const reassign = !!student.mentorAssignmentId;
  const [action, setAction] = useState<Action | null>(null);
  return (
    <>
      {section.canAssignMentor && (
        <Button size="sm" variant="outline" onClick={() => setAction("mentor")}>
          {reassign ? <ArrowRightLeft aria-hidden /> : <UserRoundPlus aria-hidden />}
          {reassign ? "Change mentor" : "Assign mentor"}
        </Button>
      )}
      {section.canManageStudentLogin && (
        <Button size="sm" variant="outline" onClick={() => setAction("login")}>
          <KeyRound aria-hidden />
          Student login
        </Button>
      )}
      {action && <StudentDialog {...props} action={action} onClose={() => setAction(null)} />}
    </>
  );
}

function StudentDialog({
  student,
  section,
  academicYearId,
  refresh,
  action,
  onClose,
}: Props & { action: Action; onClose: () => void }) {
  const isLogin = action === "login";
  const [account, setAccount] = useState<PortalAccount | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(isLogin);
  const [loaded, setLoaded] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [temporary, setTemporary] = useState("");
  const [mentor, setMentor] = useState("");
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const reassign = !!student.mentorAssignmentId;
  const mentors = (section.mentorOptions ?? []).filter(
    (item) => item.employeeId !== student.mentorEmployeeId,
  );
  const selectedMentor = mentors.find((item) => item.employeeId === mentor);
  const mentorAction = reassign ? "Change mentor" : "Assign mentor";
  useEffect(() => {
    if (!isLogin) return;
    let active = true;
    void getStudentPortalAccess(student.studentId)
      .then((result) => {
        if (!active) return;
        setAccount(result.studentAccount ?? null);
        setLoaded(true);
      })
      .catch(() => {
        if (active) setError("Could not load the student login. Check your access and try again.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isLogin, student.studentId, retry]);

  async function save() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      if (!isLogin) {
        await assignSectionMentor({
          studentId: student.studentId,
          ...(student.mentorAssignmentId
            ? { expectedAssignmentId: student.mentorAssignmentId }
            : {}),
          mentorEmployeeId: mentor,
          academicYearId,
          effectiveFrom: appDateInput(),
        });
        await refresh();
        onClose();
        return;
      }
      if (!loaded || account?.status === "DISABLED") return;
      if (account && !confirm) {
        setConfirm(true);
        return;
      }
      const res = account
        ? await resetPortalPassword(account.id)
        : await provisionPortalAccount({ accountType: "STUDENT", studentId: student.studentId });
      setAccount(res.account);
      setTemporary(res.temporaryPassword ?? "");
      setConfirm(false);
    } catch (err) {
      setError(
        err instanceof Error &&
          /^(the mentor has changed|student already has an active mentor assignment|choose an active mentor|this student is outside|confirm both class)/i.test(
            err.message,
          )
          ? err.message
          : isLogin
            ? "Could not update the login. Reopen the student record to check its status."
            : "Could not save the mentor. Refresh the class list and try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  const blocked = account?.status === "DISABLED";
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <DialogContent showClose={!busy} className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{isLogin ? "Student login" : mentorAction}</DialogTitle>
          <DialogDescription>
            {student.studentName} · {section.section.className} · {section.section.name}
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="text-sm text-slate-700">
          {!isLogin && reassign && (
            <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
              <p className="text-xs font-medium text-slate-500">Current mentor</p>
              <p className="mt-1 break-words font-semibold text-slate-950">{student.mentorName}</p>
            </div>
          )}
          {isLogin ? (
            <>
              {loading && <p role="status">Loading student login…</p>}
              {loaded &&
                (account ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                    <div>
                      <div className="text-xs text-slate-500">Login ID</div>
                      <strong className="select-all text-base text-slate-950">
                        {account.loginId}
                      </strong>
                    </div>
                    <span className="text-xs font-semibold">
                      {account.status === "ACTIVE"
                        ? "Active"
                        : blocked
                          ? "Disabled"
                          : "Password setup pending"}
                    </span>
                  </div>
                ) : (
                  <p>
                    This student has no login. Creating one will generate a login ID and a temporary
                    password.
                  </p>
                ))}
              {temporary ? (
                <div role="status" className="space-y-2">
                  <p className="text-xs text-slate-500">Temporary password</p>
                  <code className="block select-all break-all rounded-lg border border-slate-200 bg-slate-50 p-3 font-semibold text-slate-950">
                    {temporary}
                  </code>
                  <p>
                    Share this privately with the student. It is shown only once and must be changed
                    at sign-in.
                  </p>
                </div>
              ) : blocked ? (
                <p>Contact your administrator to reactivate this login.</p>
              ) : confirm ? (
                <p role="alert">
                  Reset this student’s password? The current password will stop working. Give the
                  new temporary password directly to the student.
                </p>
              ) : null}
            </>
          ) : mentors.length ? (
            <div className="space-y-2">
              <label htmlFor="section-mentor" className="block font-semibold">
                {reassign ? "New mentor" : "Mentor"}
              </label>
              <ChoiceSelect
                id="section-mentor"
                aria-label={reassign ? "New mentor" : "Mentor"}
                required
                value={mentor}
                onValueChange={setMentor}
                disabled={busy}
                options={mentors.map((item) => ({ value: item.employeeId, label: item.name }))}
                placeholder="Choose a mentor"
              />
              <p className="text-xs leading-5 text-slate-600">
                {reassign
                  ? "The current mentor will lose mentoring access immediately. Previous notes and follow-ups stay with the original assignment."
                  : "Only active mentors for this class and academic year are listed."}
              </p>
            </div>
          ) : (
            <p>
              {reassign
                ? "No other mentor is available for this class. Ask the administrator to add another mentor."
                : "No mentor is available for this class. Ask the administrator to add a mentor."}
            </p>
          )}
          {error && (
            <p role="alert" className="text-rose-700">
              {error}
            </p>
          )}
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" disabled={busy} onClick={onClose}>
            {temporary ? "Done" : confirm || (!isLogin && mentors.length) ? "Cancel" : "Close"}
          </Button>
          {isLogin && error && !loaded && !loading && (
            <Button
              onClick={() => {
                setError("");
                setLoading(true);
                setRetry((x) => x + 1);
              }}
            >
              Try again
            </Button>
          )}
          {((isLogin && loaded && !blocked && !temporary) || (!isLogin && mentors.length > 0)) && (
            <Button
              disabled={busy || (!isLogin && !selectedMentor)}
              variant={confirm ? "destructive" : "default"}
              onClick={() => void save()}
            >
              {busy
                ? "Saving…"
                : !isLogin
                  ? reassign
                    ? "Confirm change"
                    : mentorAction
                  : !account
                    ? "Create login"
                    : confirm
                      ? "Confirm reset"
                      : "Reset password"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
