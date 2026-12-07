"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, LockKeyhole, Mail, MailCheck, UserRound } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { usernameContentProblem } from "@/lib/account/username-moderation";
import { readSignInNotice } from "@/lib/account/auth-link-feedback";
import {
  authError,
  validEmail,
  validUsername,
  passwordProblem,
  confirmationMessage,
  registrationNextStep,
} from "@/lib/account/validation";
export function SignInForm() {
  const router = useRouter();
  const [mode, setMode] = useState<
    "sign-in" | "create" | "recover" | "resend" | "check-email"
  >("sign-in");
  const [email, setEmail] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [loading, setLoading] = useState(false);
  const verificationHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (mode === "check-email") verificationHeading.current?.focus();
  }, [mode]);
  useEffect(() => {
    const notice = readSignInNotice(new URLSearchParams(window.location.search));
    if (notice) {
      setMode(notice.mode);
      setMessage(notice.message);
      setIsError(notice.isError);
    }
  }, []);
  function switchMode(next: typeof mode) {
    setMode(next);
    setMessage("");
    setIsError(false);
    setShowPassword(false);
  }
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading || mode === "check-email") return;
    const form = new FormData(event.currentTarget);
    const address = email.trim();
    const password = String(form.get("password") ?? "");
    const username = String(form.get("username") ?? "").trim();
    setMessage("");
    setIsError(false);
    setLoading(true);
    try {
      const client = getSupabaseBrowserClient();
      if (!client) {
        setMessage("Accounts are temporarily unavailable.");
        setIsError(true);
        return;
      }
      if (!validEmail(address)) {
        setMessage("Enter a valid email address.");
        setIsError(true);
        return;
      }
      const callback = window.location.origin + "/auth/callback";
      if (mode === "recover" || mode === "resend") {
        const response =
          mode === "recover"
            ? await client.auth.resetPasswordForEmail(address, {
                redirectTo: window.location.origin + "/reset-password",
              })
            : await client.auth.resend({
                type: "signup",
                email: address,
                options: { emailRedirectTo: callback + "?kind=signup" },
              });
        // Do not expose whether an email address has a registered account.
        if (
          response.error &&
          ["over_email_send_rate_limit", "over_request_rate_limit"].includes(
            response.error.code ?? "",
          )
        ) {
          setMessage(authError(response.error));
          setIsError(true);
        } else if (response.error && (response.error.status ?? 0) >= 500) {
          setMessage("Email delivery is temporarily unavailable. Try again later.");
          setIsError(true);
        } else
          setMessage(
            mode === "recover"
              ? confirmationMessage("recovery")
              : "If confirmation is needed, a new email will be sent. Check your inbox and spam folder.",
          );
        return;
      }
      if (mode === "create") {
        const problem = !validUsername(username)
          ? "Use 3–20 letters, numbers or underscores for your username."
          : (usernameContentProblem(username) ??
            passwordProblem(password, String(form.get("confirm") ?? "")));
        if (problem) {
          setMessage(problem);
          setIsError(true);
          return;
        }
        const { data, error } = await client.auth.signUp({
          email: address,
          password,
          options: { data: { username }, emailRedirectTo: callback + "?kind=signup" },
        });
        const next = registrationNextStep(Boolean(data.session), error);
        if (next === "error") {
          setMessage(authError(error));
          setIsError(true);
          return;
        }
        if (next === "check-email") {
          // Do not distinguish an existing address from a pending confirmation.
          // Keep the entered address in component state, not in a URL or storage.
          setEmail(address);
          switchMode("check-email");
          return;
        }
      } else {
        const { error } = await client.auth.signInWithPassword({
          email: address,
          password,
        });
        if (error) {
          setMessage(authError(error));
          setIsError(true);
          return;
        }
      }
      router.push("/profile");
      router.refresh();
    } catch {
      setMessage("Could not connect. Check your connection and try again.");
      setIsError(true);
    } finally {
      setLoading(false);
    }
  }
  if (mode === "check-email") {
    return (
      <section
        className="auth-card auth-verification"
        aria-labelledby="verification-heading"
      >
        <div className="auth-card-content">
          <span className="auth-verification-icon" aria-hidden="true">
            <MailCheck size={30} />
          </span>
          <p className="eyebrow">ONE MORE STEP</p>
          <h1 id="verification-heading" ref={verificationHeading} tabIndex={-1}>
            Check your email.
          </h1>
          <p className="auth-intro">{confirmationMessage("signup")}</p>
          <p className="auth-verification-address">{email}</p>
          <ol className="auth-verification-steps">
            <li>Open the verification link in your inbox or spam folder.</li>
            <li>Use the same browser where you registered, if possible.</li>
            <li>
              After verification, continue to your profile. If needed, sign in again.
            </li>
          </ol>
          <div className="auth-verification-actions">
            <button
              className="auth-submit"
              type="button"
              disabled={loading}
              onClick={() => switchMode("resend")}
            >
              Request another verification email
            </button>
            <button
              className="text-button"
              type="button"
              disabled={loading}
              onClick={() => switchMode("sign-in")}
            >
              Back to sign in
            </button>
            <button
              className="text-button"
              type="button"
              disabled={loading}
              onClick={() => switchMode("create")}
            >
              Use a different email address
            </button>
          </div>
          <p className="auth-footnote">Email verification helps protect your account.</p>
        </div>
      </section>
    );
  }
  const emailOnly = mode === "recover" || mode === "resend";
  return (
    <section className="auth-card" aria-labelledby="auth-heading">
      <div className="auth-tabs" aria-label="Account options">
        <button
          type="button"
          className={mode === "sign-in" ? "auth-tab active" : "auth-tab"}
          disabled={loading}
          onClick={() => switchMode("sign-in")}
        >
          Sign In
        </button>
        <button
          type="button"
          className={mode === "create" ? "auth-tab active" : "auth-tab"}
          disabled={loading}
          onClick={() => switchMode("create")}
        >
          Create Account
        </button>
      </div>
      <div className="auth-card-content">
        <p className="eyebrow">YOUR ACCOUNT</p>
        <h1 id="auth-heading">
          {mode === "recover"
            ? "Reset your password."
            : mode === "resend"
              ? "Verify your email."
              : mode === "create"
                ? "Start improving."
                : "Welcome back."}
        </h1>
        <p className="auth-intro">
          {emailOnly
            ? "Enter your email to request a secure link."
            : "Sign in to keep your Practice history, Ranked results and coaching preferences with your account."}
        </p>
        <form key={mode} className="auth-form" onSubmit={handleSubmit}>
          {mode === "create" && (
            <label className="field-group">
              <span>Username</span>
              <span className="input-shell">
                <UserRound size={18} aria-hidden="true" />
                <input
                  name="username"
                  autoComplete="username"
                  minLength={3}
                  maxLength={20}
                  pattern="[A-Za-z0-9_]{3,20}"
                  required
                />
              </span>
              <small>
                Choose a name without profanity, slurs or hateful language. Your name is
                reserved when your email is confirmed. If it is taken, you receive a
                unique temporary username that you can change in Account settings.
              </small>
            </label>
          )}
          <label className="field-group">
            <span>Email</span>
            <span className="input-shell">
              <Mail size={18} aria-hidden="true" />
              <input
                name="email"
                type="email"
                autoComplete="email"
                required
                maxLength={254}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </span>
          </label>
          {!emailOnly && (
            <label className="field-group">
              <span>Password</span>
              <span className="input-shell password-shell">
                <LockKeyhole size={18} aria-hidden="true" />
                <input
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete={mode === "sign-in" ? "current-password" : "new-password"}
                  minLength={mode === "create" ? 8 : undefined}
                  required
                />
                <button
                  className="password-toggle"
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </span>
            </label>
          )}
          {mode === "create" && (
            <label className="field-group">
              <span>Confirm password</span>
              <span className="input-shell">
                <input
                  name="confirm"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  minLength={8}
                  required
                />
              </span>
              <small>At least 8 characters.</small>
            </label>
          )}
          <button className="auth-submit" type="submit" disabled={loading}>
            {loading
              ? "Please wait…"
              : mode === "recover"
                ? "Send reset link"
                : mode === "resend"
                  ? "Resend verification"
                  : mode === "create"
                    ? "Create Account"
                    : "Sign In"}
          </button>
        </form>
        <div className="account-auth-links">
          {mode !== "recover" && (
            <button
              type="button"
              disabled={loading}
              onClick={() => switchMode("recover")}
            >
              Forgot password?
            </button>
          )}
          {mode !== "resend" && (
            <button type="button" disabled={loading} onClick={() => switchMode("resend")}>
              Resend verification email
            </button>
          )}
          {emailOnly && (
            <button
              type="button"
              disabled={loading}
              onClick={() => switchMode("sign-in")}
            >
              Back to sign in
            </button>
          )}
        </div>
        {message && (
          <p
            className={`auth-message${isError ? " error" : ""}`}
            role={isError ? "alert" : "status"}
          >
            {message}
          </p>
        )}
        <p className="auth-footnote">
          Your account is securely handled through Supabase authentication.
        </p>
      </div>
    </section>
  );
}
