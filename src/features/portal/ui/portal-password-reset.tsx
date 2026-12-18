import { Eye, EyeOff, KeyRound } from "lucide-react";
import { useState, type FormEvent } from "react";
import { changeCognitoPassword } from "../../../shared/auth/cognito-client";
import { getCognitoAccessToken } from "../../../shared/auth/cognito-token";
import { validateNewPassword } from "../../../shared/auth/password-recovery";
import { Button } from "../../../shared/ui/button";
import { Input } from "../../../shared/ui/input";

export function PortalPasswordReset({ loginId }: { loginId: string }) {
  const [open, setOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const passwordError = validateNewPassword(password);
    if (passwordError) {
      setError(passwordError);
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
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-700">
            <KeyRound size={18} />
          </span>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-slate-950">Password and security</h3>
            <p className="mt-1 break-words text-xs leading-5 text-slate-600 [overflow-wrap:anywhere]">
              Change the password for <span className="font-medium">{loginId}</span>.
            </p>
          </div>
        </div>
        <Button
          type="button"
          variant={open ? "secondary" : "outline"}
          className="w-full min-h-11 shrink-0 sm:w-auto"
          aria-expanded={open}
          onClick={() => {
            setOpen((value) => !value);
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
          {error}
        </p>
      ) : null}

      {open ? (
        <form
          onSubmit={(event) => void submit(event)}
          className="mt-4 grid gap-3 [&_input]:min-h-11 [&_input]:text-base border-t border-slate-100 pt-4 sm:grid-cols-2"
        >
          <label className="grid min-w-0 gap-1.5 text-xs font-medium text-slate-700 sm:col-span-2">
            Current password
            <Input
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              required
            />
          </label>
          <label className="grid min-w-0 gap-1.5 text-xs font-medium text-slate-700">
            New password
            <span className="relative block min-w-0">
              <Input
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="pr-11"
                required
              />
              <button
                type="button"
                className="absolute inset-y-0 right-0 grid w-11 place-items-center text-slate-500 hover:text-slate-900"
                aria-label={showPassword ? "Hide passwords" : "Show passwords"}
                onClick={() => setShowPassword((value) => !value)}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </span>
          </label>
          <label className="grid min-w-0 gap-1.5 text-xs font-medium text-slate-700">
            Confirm new password
            <Input
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
              required
            />
          </label>
          <p className="text-xs leading-5 text-slate-500 sm:col-span-2">
            Use at least 12 characters with uppercase, lowercase, a number and a special character.
            If you forgot your current password, ask your institution administrator to reset it.
          </p>
          <div className="flex flex-col gap-2 sm:col-span-2 sm:flex-row sm:justify-end">
            <Button type="submit" disabled={busy} className="w-full min-h-11 sm:w-auto">
              {busy ? "Updating password…" : "Update password"}
            </Button>
          </div>
        </form>
      ) : null}
    </section>
  );
}
