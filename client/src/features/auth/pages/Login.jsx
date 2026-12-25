import { useState } from "react";
import { useAuth } from "../../../store/AuthContext";
import { useNavigate, Link } from "react-router-dom";
import AuthForm, { AuthField, AuthNotice } from "../components/AuthForm";
import AuthSplitLayout from "../components/AuthSplitLayout";

export default function Login() {
  const nav = useNavigate();
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");

  async function onSubmit(e) {
    e.preventDefault();
    setErr("");
    try {
      await login(email, password);
      nav("/app");
    } catch (e) {
      setErr(e.message);
    }
  }

  return (
    <AuthSplitLayout
      side="left"
      title="Login"
      subtitle="Access your account to continue."
      panelHeading="Welcome back"
      panelText="Sign in to continue messaging, planning hangouts, and checking updates."
      footer={
        <>
          No account?{" "}
          <Link
            className="link-body-emphasis fw-semibold text-decoration-underline"
            to="/register"
            state={{ fromAuth: true, direction: "left" }}
          >
            Register
          </Link>
        </>
      }
    >
      {err && <AuthNotice error>{err}</AuthNotice>}
      <AuthForm onSubmit={onSubmit} submitLabel="Sign in">
        <AuthField
          id="email"
          label="Email"
          inputMode="email"
          autoComplete="username"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <AuthField
          id="password"
          label="Password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </AuthForm>
      <div className="mt-3 text-center">
        <Link className="link-body-emphasis text-decoration-underline" to="/forgot-password">
          Forgot password?
        </Link>
      </div>
    </AuthSplitLayout>
  );
}
