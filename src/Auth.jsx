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

  return <div className="auth-page"><div className="auth-card"><div className="auth-crown">♛</div><h1>PESBW</h1><p className="auth-brand">FINANCIAL</p><h2>{mode === "login" ? "Welcome Back" : "Create Your Account"}</h2><p className="auth-subtitle">Your Credit. Your Money. Your Future.</p>
    <form onSubmit={handleSubmit}><label>Email Address</label><input type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="Enter your email" required /><label>Password</label><input type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 8 characters" minLength={8} required /><button type="submit" disabled={loading}>{loading ? "Please wait…" : mode === "login" ? "Sign In" : "Create Account"}</button></form>
    {message && <p className="auth-message" role="status">{message}</p>}<p className="auth-switch">{mode === "login" ? "Don't have an account?" : "Already have an account?"} <button type="button" onClick={() => {setMode(mode === "login" ? "signup" : "login");setMessage("");}}>{mode === "login" ? "Register" : "Sign In"}</button></p>
  </div></div>;
}
