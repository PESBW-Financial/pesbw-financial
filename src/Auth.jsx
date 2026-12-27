import React, { useState } from "react";
import { supabase } from "./lib/supabase";

export default function Auth() {
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  async function handleSubmit(event) {
    event.preventDefault(); setLoading(true); setMessage("");
    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: window.location.origin } });
        if (error) throw error;
        setMessage(data.session ? "Your account is ready. You can sign in." : "Registration received! Check your email for a confirmation link, then return here to sign in.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
        setMessage("Signed in successfully. Loading your dashboard…");
      }
    } catch (error) { setMessage(error.message || "Something went wrong. Please try again."); }
    finally { setLoading(false); }
  }

  return <main className="auth-page">
    <section className="auth-showcase">
      <div className="auth-showcase-top"><img className="auth-logo" src="/pesbw-financial-logo.svg" alt="PE$BW Financial — A PESBW LLC Co." /></div>
      <div className="showcase-copy">
        <p className="showcase-kicker">A NEW STANDARD IN FINANCIAL CONFIDENCE</p>
        <h1>Your future.<br/><em>On your terms.</em></h1>
        <p>Bring your credit journey into focus. Organize your information, follow your progress, and move forward with clarity.</p>
        <div className="showcase-rule"><span></span><small>YOUR CREDIT. YOUR MONEY. YOUR FUTURE.</small></div>
      </div>
      <div className="showcase-watermark">P</div>
      <div className="showcase-bottom"><span>PRIVATE CLIENT PORTAL</span><span>EST. 2022</span></div>
    </section>
    <section className="auth-panel">
      <div className="auth-panel-inner">
        <div className="mobile-brand"><img src="/pesbw-financial-logo.svg" alt="PE$BW Financial — A PESBW LLC Co." /></div>
        <div className="auth-intro"><span className="auth-overline">{mode === "login" ? "YOUR PRIVATE FINANCIAL SPACE" : "YOUR NEXT CHAPTER STARTS HERE"}</span><h2>{mode === "login" ? "Welcome back." : "Create your account."}</h2><p>{mode === "login" ? "Sign in to continue your journey." : "Set up your private client access."}</p></div>
        <form onSubmit={handleSubmit}>
          <label htmlFor="pesbw-email">Email address</label>
          <input id="pesbw-email" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" required />
          <label htmlFor="pesbw-password">Password</label>
          <input id="pesbw-password" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} value={password} onChange={e => setPassword(e.target.value)} placeholder="Enter your password" minLength={8} required />
          <button className="auth-submit" type="submit" disabled={loading}>{loading ? "Please wait…" : mode === "login" ? "Sign in to your account" : "Create secure account"}<span>→</span></button>
        </form>
        {message && <p className="auth-message" role="status">{message}</p>}
        <p className="auth-switch">{mode === "login" ? "New to PE$BW Financial?" : "Already have an account?"}<button type="button" onClick={() => {setMode(mode === "login" ? "signup" : "login");setMessage("");}}>{mode === "login" ? "Create an account" : "Sign in"}</button></p>
        <div className="auth-assurance"><span>✧</span><p>Your information is protected by your secure account access. Never share your password.</p></div>
        <div className="auth-legal">© {new Date().getFullYear()} PESBW LLC <span>•</span> PESBW FINANCIAL</div>
      </div>
    </section>
  </main>;
}
