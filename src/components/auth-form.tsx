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
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const isSignup = mode === "sign-up";

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const requested = new URLSearchParams(window.location.search).get("callbackURL");
      const safeNext = requested && requested.startsWith("/") && !requested.startsWith("//") ? requested : null;
      const destination = admin ? "/admin" : safeNext || "/account";
      const result = isSignup
        ? await authClient.signUp.email({ name: name.trim(), email: email.trim(), password, callbackURL: "/account" })
        : await authClient.signIn.email({ email: email.trim(), password, callbackURL: destination });
      if (result.error) {
        setError(result.error.message || "Authentication failed. Please try again.");
      } else {
        router.replace(isSignup ? "/account" : destination);
        router.refresh();
      }
    } catch {
      setError("Unable to connect. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-shell">
      <section className="auth-card">
        <p className="eyebrow">GURNOOR / {admin ? "ADMIN ACCESS" : "YOUR ACCOUNT"}</p>
        <h1 className="serif">{isSignup ? "Create your account." : admin ? "Admin sign in." : "Welcome back."}</h1>
        <p className="muted">{isSignup ? "Create an account to manage your orders and details." : "Sign in securely to continue."}</p>
        <form onSubmit={submit} className="auth-form">
          {isSignup && <label>Name<input className="field" autoComplete="name" value={name} onChange={e => setName(e.target.value)} required minLength={2} maxLength={80} /></label>}
          <label>Email address<input className="field" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} required maxLength={254} /></label>
          <label>Password<input className="field" type="password" autoComplete={isSignup ? "new-password" : "current-password"} value={password} onChange={e => setPassword(e.target.value)} required minLength={isSignup ? 12 : 1} maxLength={128} /></label>
          {isSignup && <small className="muted">Use at least 12 characters.</small>}
          {error && <p className="auth-error" role="alert">{error}</p>}
          <button className="btn" type="submit" disabled={busy}>{busy ? "Please wait…" : isSignup ? "Create account" : "Sign in"}</button>
        </form>
        {!admin && <p className="auth-switch">{isSignup ? "Already have an account?" : "New to GURNOOR?"} <Link href={isSignup ? "/sign-in" : "/sign-up"}>{isSignup ? "Sign in" : "Create account"}</Link></p>}
        {admin && <p className="auth-switch"><Link href="/">Back to store</Link></p>}
      </section>
    </main>
  );
}
