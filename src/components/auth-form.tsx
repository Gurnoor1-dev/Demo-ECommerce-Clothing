"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";

type Props = { mode: "sign-in" | "sign-up"; admin?: boolean };

export function AuthForm({ mode, admin = false }: Props) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [step, setStep] = useState<"credentials" | "verify">("credentials");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const isSignup = mode === "sign-up";
  const isVerifying = isSignup && step === "verify";

  function getDestination() {
    const requested = new URLSearchParams(window.location.search).get("callbackURL");
    const safeNext = requested && requested.startsWith("/") && !requested.startsWith("//") ? requested : null;
    return admin ? "/admin" : safeNext || "/account";
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);

    try {
      if (isVerifying) {
        const verification = await authClient.emailOtp.verifyEmail({
          email: email.trim(),
          otp: otp.trim(),
        });

        if (verification.error) {
          setError(verification.error.message || "That code is invalid or expired. Request a new one and try again.");
          return;
        }

        const signIn = await authClient.signIn.email({
          email: email.trim(),
          password,
          callbackURL: getDestination(),
        });

        if (signIn.error) {
          setError("Your email is verified. Please sign in with your email and password to continue.");
          return;
        }

        router.replace(getDestination());
        router.refresh();
        return;
      }

      if (isSignup) {
        const result = await authClient.signUp.email({
          name: name.trim(),
          email: email.trim(),
          password,
          callbackURL: "/account",
        });

        if (result.error) {
          setError(result.error.message || "Unable to create your account. Please try again.");
        } else {
          setStep("verify");
          setNotice("We've sent a six-digit verification code to your email. It is valid for five minutes.");
        }
        return;
      }

      const result = await authClient.signIn.email({
        email: email.trim(),
        password,
        callbackURL: getDestination(),
      });

      if (result.error) {
        setError(result.error.message || "Authentication failed. Please try again.");
      } else {
        router.replace(getDestination());
        router.refresh();
      }
    } catch {
      setError("Unable to connect. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function resendCode() {
    setError("");
    setNotice("");
    setResending(true);
    try {
      const result = await authClient.emailOtp.sendVerificationOtp({
        email: email.trim(),
        type: "email-verification",
      });
      if (result.error) {
        setError(result.error.message || "Unable to resend the code. Please try again shortly.");
      } else {
        setNotice("A new verification code has been sent. The previous code is no longer valid.");
      }
    } catch {
      setError("Unable to send a new code. Please try again.");
    } finally {
      setResending(false);
    }
  }

  return (
    <main className="auth-shell">
      <section className="auth-card">
        <p className="eyebrow">GURNOOR / {admin ? "ADMIN ACCESS" : "YOUR ACCOUNT"}</p>
        <h1 className="serif">
          {isVerifying ? "Verify your email." : isSignup ? "Create your account." : admin ? "Admin sign in." : "Welcome back."}
        </h1>
        <p className="muted">
          {isVerifying
            ? `Enter the six-digit code sent to ${email.trim()}.`
            : isSignup
              ? "Create an account to manage your orders and details."
              : "Sign in securely with your email and password."}
        </p>

        <form onSubmit={submit} className="auth-form">
          {isSignup && !isVerifying && (
            <label>Name<input className="field" autoComplete="name" value={name} onChange={e => setName(e.target.value)} required minLength={2} maxLength={80} /></label>
          )}
          {!isVerifying && (
            <label>Email address<input className="field" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} required maxLength={254} /></label>
          )}
          {!isVerifying && (
            <label>Password<input className="field" type="password" autoComplete={isSignup ? "new-password" : "current-password"} value={password} onChange={e => setPassword(e.target.value)} required minLength={isSignup ? 12 : 1} maxLength={128} /></label>
          )}
          {isSignup && !isVerifying && <small className="muted">Use at least 12 characters.</small>}
          {isVerifying && (
            <label>Six-digit verification code
              <input
                className="field"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                maxLength={6}
                value={otp}
                onChange={e => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                required
                aria-label="Six-digit verification code"
              />
            </label>
          )}
          {error && <p className="auth-error" role="alert">{error}</p>}
          {notice && <p className="muted" role="status">{notice}</p>}
          <button className="btn" type="submit" disabled={busy || (isVerifying && otp.length !== 6)}>
            {busy ? "Please wait…" : isVerifying ? "Verify email" : isSignup ? "Create account" : "Sign in"}
          </button>
        </form>

        {isVerifying && (
          <p className="auth-switch">
            Didn't receive the code?{" "}
            <button type="button" className="text-button" onClick={resendCode} disabled={resending}>
              {resending ? "Sending…" : "Resend code"}
            </button>
          </p>
        )}
        {!admin && !isVerifying && (
          <p className="auth-switch">
            {isSignup ? "Already have an account?" : "New to GURNOOR?"}{" "}
            <Link href={isSignup ? "/sign-in" : "/sign-up"}>{isSignup ? "Sign in" : "Create account"}</Link>
          </p>
        )}
        {admin && <p className="auth-switch"><Link href="/">Back to store</Link></p>}
      </section>
    </main>
  );
}
