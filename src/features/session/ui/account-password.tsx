import { friendlyApiMessage } from "../../../shared/api/api-error";
import { useOnline } from "../../../shared/ui/offline-screen";
import { Eye, EyeOff, KeyRound } from "lucide-react";
import { useId, useState, type FormEvent } from "react";
import { changeCognitoPassword } from "../../../shared/auth/cognito-client";
import { getCognitoAccessToken } from "../../../shared/auth/cognito-token";
import { validateNewPassword } from "../../../shared/auth/password-recovery";
import { Button } from "../../../shared/ui/button";
import { Input } from "../../../shared/ui/input";

export function AccountPassword({
  loginId,
  portal = false,
}: {
  loginId: string;
  portal?: boolean;
}) {
  const online = useOnline();
  const [open, setOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!online || busy) return;
    const passwordError = validateNewPassword(password);
    if (passwordError) {
      setError(passwordError);
      return;
    }
    if (currentPassword === password) {
      setError("Choose a password different from your current password.");
      return;
    }
    if (password !== confirmation) {
      setError("The passwords do not match.");
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const accessToken = await getCognitoAccessToken();
      if (!accessToken) {
        throw new Error("Your sign-in session needs refreshing. Sign out and sign in again.");
      }
      await changeCognitoPassword({ accessToken, currentPassword, newPassword: password });
      setCurrentPassword("");
      setPassword("");
      setConfirmation("");
      setOpen(false);
      setNotice("Password updated successfully.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update the password.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      data-account-security
      className={
        portal
          ? "border-t border-slate-100 bg-slate-50/75 p-4 sm:px-6"
          : "rounded-2xl border border-slate-200 bg-white p-4 sm:p-5"
      }
    >
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-start gap-3">
          <span
            className={
              "hidden h-10 w-10 shrink-0 place-items-center rounded-xl sm:grid " +
              (portal ? "bg-white text-emerald-800" : "bg-brand-50 text-brand-700")
            }
          >
            <KeyRound size={18} />
          </span>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-slate-950">Password and security</h3>
            <p className="mt-1 break-words text-xs leading-5 text-slate-600 [overflow-wrap:anywhere]">
              <span className="font-medium">{loginId}</span>
            </p>
          </div>
        </div>
        <Button
          type="button"
          variant={open ? "secondary" : "outline"}
          className={
            "min-h-11 shrink-0 max-[389px]:w-full " +
            (portal ? "text-emerald-800" : "text-brand-700")
          }
          disabled={busy}
          aria-expanded={open}
          onClick={() => {
            setOpen((value) => !value);
            setNotice(null);
            setCurrentPassword("");
            setPassword("");
            setConfirmation("");
            setError(null);
          }}
        >
          {open ? "Close" : "Update password"}
        </Button>
      </div>

      {notice ? (
        <p
          role="status"
          className="mt-4 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800"
        >
          {notice}
        </p>
      ) : null}
      {error ? (
        <p
          role="alert"
          className="mt-4 break-words rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800 [overflow-wrap:anywhere]"
        >
          {friendlyApiMessage(error)}
        </p>
      ) : null}

      {open ? (
        <form
          onSubmit={(event) => void submit(event)}
          className="mt-4 grid gap-3 [&_input]:min-h-11 border-t border-slate-100 pt-4 sm:grid-cols-2"
        >
          <PasswordField
            label="Current password"
            current
            value={currentPassword}
            onChange={setCurrentPassword}
          />
          <PasswordField label="New password" value={password} onChange={setPassword} />
          <PasswordField
            label="Confirm new password"
            visibilityLabel="password confirmation"
            value={confirmation}
            onChange={setConfirmation}
          />
          <p className="text-xs leading-5 text-slate-500 sm:col-span-2">
            Use at least 12 characters with uppercase, lowercase, a number and a special character.{" "}
            {loginId.includes("@") && !loginId.endsWith("@login.vebgenix.internal") ? (
              <a
                className="font-semibold text-brand-700 underline"
                href={"/forgot-password?username=" + encodeURIComponent(loginId)}
              >
                Forgot your password?
              </a>
            ) : (
              "If you forgot your current password, ask your institution administrator to reset it."
            )}
          </p>
          <div className="flex flex-col gap-2 sm:col-span-2 sm:flex-row sm:justify-end">
            <Button
              type="submit"
              disabled={!online || busy}
              className={
                "w-full min-h-11 sm:w-auto " + (portal ? "bg-emerald-700 hover:bg-emerald-800" : "")
              }
            >
              {busy ? "Updating password…" : "Update password"}
            </Button>
          </div>
        </form>
      ) : null}
    </section>
  );
}

export function PasswordField({
  label,
  visibilityLabel = label.toLowerCase(),
  current = false,
  value,
  onChange,
}: {
  label: string;
  visibilityLabel?: string;
  current?: boolean;
  value: string;
  onChange: (value: string) => void;
}) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  return (
    <div className={current ? "min-w-0 sm:col-span-2" : "min-w-0"}>
      <label htmlFor={id} className="block text-xs font-medium text-slate-700">
        {label}
      </label>
      <div className="relative mt-1.5">
        <Input
          id={id}
          type={visible ? "text" : "password"}
          autoComplete={current ? "current-password" : "new-password"}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="pr-11"
          required
        />
        <button
          type="button"
          className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-lg text-slate-500 hover:text-slate-900"
          aria-label={`${visible ? "Hide" : "Show"} ${visibilityLabel}`}
          aria-controls={id}
          onClick={() => setVisible((v) => !v)}
        >
          {visible ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
      </div>
    </div>
  );
}
