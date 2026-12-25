import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../../../store/AuthContext";
import { useNavigate, Link } from "react-router-dom";
import { usersApi } from "../../../api/users.api";
import AuthForm, { AuthField, AuthNotice } from "../components/AuthForm";
import AuthSplitLayout from "../components/AuthSplitLayout";
import {
  validateDisplayName,
  validateUsername,
  validateEmail,
  validatePassword,
  validateGender,
} from "../validators";

const SUCCESS = {
  displayName: "Looks good",
  email: "Email looks valid",
  password: "Strong enough",
  gender: "Selected",
};

const DIRTY_DEFAULTS = {
  displayName: false,
  username: false,
  email: false,
  password: false,
  gender: false,
};

export default function Register() {
  const nav = useNavigate();
  const { register } = useAuth();

  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [gender, setGender] = useState("");

  const [dirty, setDirty] = useState(DIRTY_DEFAULTS);
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [usernameStatus, setUsernameStatus] = useState("idle");
  const [err, setErr] = useState("");

  const normalizedDisplayName = displayName.trim();
  const normalizedUsername = username.trim().toLowerCase();
  const normalizedEmail = email.trim().toLowerCase();

  const displayNameError = validateDisplayName(displayName);
  const usernameError = validateUsername(normalizedUsername);
  const emailError = validateEmail(email);
  const passwordError = validatePassword(password);
  const genderError = validateGender(gender);

  useEffect(() => {
    if (usernameError || !normalizedUsername) {
      setUsernameStatus("idle");
      return;
    }

    setUsernameStatus("checking");
    let cancelled = false;
    const handle = setTimeout(() => {
      usersApi
        .checkUsername(normalizedUsername)
        .then((data) => {
          if (cancelled) return;
          setUsernameStatus(data?.available ? "available" : "taken");
        })
        .catch(() => {
          if (!cancelled) setUsernameStatus("error");
        });
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(handle);
    };
  }, [normalizedUsername, usernameError]);

  const canSubmit = useMemo(
    () =>
      !displayNameError &&
      !usernameError &&
      usernameStatus === "available" &&
      !emailError &&
      !passwordError &&
      !genderError,
    [displayNameError, usernameError, usernameStatus, emailError, passwordError, genderError]
  );

  function markDirty(field) {
    setDirty((prev) => ({ ...prev, [field]: true }));
    setErr("");
  }

  function shouldShow(field) {
    return submitAttempted || dirty[field];
  }

  function getFieldState(field) {
    if (!shouldShow(field)) return null;

    if (field === "username") {
      if (usernameError) return { type: "error", text: usernameError };
      if (usernameStatus === "taken" || usernameStatus === "error") {
        return { type: "error", text: "Username is taken" };
      }
      if (usernameStatus === "available") {
        return { type: "success", text: "Username is available" };
      }
      return null;
    }

    const fieldErrors = {
      displayName: displayNameError,
      email: emailError,
      password: passwordError,
      gender: genderError,
    };

    if (fieldErrors[field]) return { type: "error", text: fieldErrors[field] };
    return { type: "success", text: SUCCESS[field] };
  }

  async function onSubmit(e) {
    e.preventDefault();
    setErr("");
    setSubmitAttempted(true);
    setDirty({
      displayName: true,
      username: true,
      email: true,
      password: true,
      gender: true,
    });

    if (!canSubmit) return;

    try {
      await register(
        normalizedDisplayName,
        normalizedUsername,
        normalizedEmail,
        password,
        gender
      );
      nav("/app");
    } catch (e) {
      setErr(e.message);
    }
  }

  const displayNameState = getFieldState("displayName");
  const usernameState = getFieldState("username");
  const emailState = getFieldState("email");
  const passwordState = getFieldState("password");
  const genderState = getFieldState("gender");

  return (
    <AuthSplitLayout
      side="right"
      title="Register"
      subtitle="Create your account to get started."
      panelHeading="Join Linqly"
      panelText="Create your profile and start discovering chats, friends, and hangouts."
      footer={
        <>
          Already have an account?{" "}
          <Link
            className="link-body-emphasis fw-semibold text-decoration-underline"
            to="/login"
            state={{ fromAuth: true, direction: "right" }}
          >
            Login
          </Link>
        </>
      }
    >
      {err && <AuthNotice error>{err}</AuthNotice>}
      <AuthForm onSubmit={onSubmit} submitLabel="Create account" disabled={!canSubmit}>
        <AuthField
          id="displayName"
          label="Display Name"
          autoComplete="name"
          required
          feedback={displayNameState}
          value={displayName}
          onChange={(e) => {
            setDisplayName(e.target.value);
            markDirty("displayName");
          }}
        />
        <AuthField
          id="username"
          label="Username"
          autoComplete="username"
          autoCapitalize="none"
          required
          feedback={usernameStatus === "checking" && !usernameError
            ? { text: "Checking availability..." }
            : usernameState}
          value={username}
          onChange={(e) => {
            setUsername(String(e.target.value || "").toLowerCase());
            markDirty("username");
          }}
        />
        <AuthField
          id="email"
          label="Email"
          inputMode="email"
          autoComplete="email"
          required
          feedback={emailState}
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            markDirty("email");
          }}
        />
        <AuthField
          id="password"
          label="Password"
          type="password"
          autoComplete="new-password"
          required
          feedback={passwordState}
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            markDirty("password");
          }}
        />
        <AuthField
          id="gender"
          label="Gender"
          required
          feedback={genderState}
          value={gender}
          onChange={(e) => {
            setGender(e.target.value);
            markDirty("gender");
          }}
        >
          <option value="" disabled>Select gender</option>
          <option value="Male">Male</option>
          <option value="Female">Female</option>
        </AuthField>
      </AuthForm>
    </AuthSplitLayout>
  );
}
