import { useMemo, useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { authApi } from "../api/auth.api";
import AuthForm, { AuthField, AuthNotice } from "../components/AuthForm";
import AuthCardLayout from "../components/AuthCardLayout";

export default function ResetPassword() {
  const [params] = useSearchParams();
  const nav = useNavigate();

  const token = params.get("token") || "";
  const email = params.get("email") || "";

  const [newPassword, setNewPassword] = useState("");
  const [err, setErr] = useState("");
  const [done, setDone] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    setErr("");
    try {
      await authApi.resetPassword({ email, token, newPassword });
      setDone(true);
      setTimeout(() => nav("/login"), 800);
    } catch (e) {
      setErr(e.message);
    }
  }

  const missing = useMemo(() => !token || !email, [token, email]);

  return (
    <AuthCardLayout
      title="Reset password"
      subtitle="Create a new password to secure your account."
    >
      {missing && (
        <AuthNotice error>
          Missing reset token or email. Please request a new reset link.
        </AuthNotice>
      )}
      {err && <AuthNotice error>{err}</AuthNotice>}
      {done ? (
        <AuthNotice>Password updated! Redirecting to login...</AuthNotice>
      ) : (
        <AuthForm onSubmit={onSubmit} submitLabel="Update password" disabled={missing}>
          <AuthField id="email" label="Email" value={email} disabled readOnly />
          <AuthField
            id="newPassword"
            label="New password"
            type="password"
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            disabled={missing}
          />
        </AuthForm>
      )}
    </AuthCardLayout>
  );
}
