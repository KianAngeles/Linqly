import { useState } from "react";
import { authApi } from "../api/auth.api";
import AuthForm, { AuthField, AuthNotice } from "../components/AuthForm";
import AuthCardLayout from "../components/AuthCardLayout";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [done, setDone] = useState(false);
  const [err, setErr] = useState("");

  async function onSubmit(e) {
    e.preventDefault();
    setErr("");
    try {
      await authApi.forgotPassword({ email });
      setDone(true);
    } catch (e) {
      setErr(e.message);
    }
  }

  return (
    <AuthCardLayout
      title="Forgot password"
      subtitle="Enter your email and we'll send you a reset link."
    >
      {err && <AuthNotice error>{err}</AuthNotice>}
      {done ? (
        <AuthNotice>If that email exists, a reset link was sent.</AuthNotice>
      ) : (
        <AuthForm onSubmit={onSubmit} submitLabel="Send reset link">
          <AuthField
            id="email"
            label="Email"
            inputMode="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </AuthForm>
      )}
    </AuthCardLayout>
  );
}
