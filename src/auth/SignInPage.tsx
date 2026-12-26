import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";

const PLATES = [
  "/home/plates/cozal-sefra-800.jpg",
  "/home/plates/runners-club-800.jpg",
  "/home/plates/jsal-rising-phoenix-800.jpg",
  "/home/plates/toronto-blockchain-week-800.jpg",
  "/home/plates/lucky-charm-carina-800.jpg",
  "/home/plates/semiah-after-the-night-ends-800.jpg",
  "/home/plates/ooak-800.jpg",
];

function safeRedirect(raw: string | null) {
  if (!raw) return "/";
  if (raw.startsWith("/") && !raw.startsWith("//")) return raw;
  try {
    const url = new URL(raw, location.origin);
    if (url.origin === location.origin) return url.pathname + url.search + url.hash;
  } catch { /* stay on this site */ }
  return "/";
}

export default function SignInPage() {
  const redirect = safeRedirect(new URLSearchParams(location.search).get("redirect"));
  const [signUp, setSignUp] = useState(false);
  const [emailOpen, setEmailOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [sent, setSent] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) location.replace(redirect);
    });
  }, [redirect]);

  const finish = () => location.replace(redirect);

  const google = async () => {
    setBusy(true); setErr("");
    try {
      const result = await lovable.auth.signInWithOAuth("google", { redirect_uri: location.origin + redirect });
      if (result.error) { setErr("Google sign-in didn't work. Please try again or use email."); return; }
      if (result.redirected) return;
      finish();
    } catch {
      setErr("Google sign-in didn't work. Please try again or use email.");
    } finally {
      setBusy(false);
    }
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const em = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(em)) return setErr("Enter a valid email.");
    if (password.length < (signUp ? 8 : 6)) return setErr(signUp ? "Use at least 8 characters for your password." : "Enter your password.");
    setBusy(true); setErr("");
    try {
      if (signUp) {
        const { data, error } = await supabase.auth.signUp({
          email: em,
          password,
          options: { data: { full_name: name.trim() }, emailRedirectTo: location.origin + redirect },
        });
        if (error) { setErr(error.message || "We couldn't create your account."); return; }
        if (!data.session && data.user && (data.user.identities?.length ?? 0) === 0) {
          setSignUp(false);
          setErr("You already have an account with this email. Sign in instead.");
          return;
        }
        if (data.session) finish();
        else setSent(true);
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: em, password });
        if (error) { setErr("That email and password don't match. Try again, or sign up."); return; }
        finish();
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="rz-signin">
      <div className="rz-signin-collage" aria-hidden="true">
        {Array.from({ length: 5 }, (_, column) => (
          <div className="rz-signin-track" key={column}>
            {[0, 1].map((copy) => (
              <div className="rz-signin-group" key={copy}>
                {PLATES.map((src, row) => (
                  <img key={`${src}-${row}-${copy}`} src={PLATES[(row + column) % PLATES.length]} alt="" />
                ))}
              </div>
            ))}
          </div>
        ))}
      </div>
      <header className="rz-signin-top">
        <a href="/"><img src="/images/logo-color.png" alt="" /><span>Rhozeland</span></a>
        <a className="rz-signin-explore" href="/discover">Explore first</a>
      </header>
      <section className="rz-signin-card">
        <img className="rz-signin-mark" src="/images/logo-color.png" alt="" />
        <p className="rz-signin-kicker">The work starts here</p>
        <h1>{signUp ? "Make room for your ideas." : "Welcome to Rhoze."}</h1>
        <p className="rz-signin-lead">{signUp ? "Create an account. Bring your next project to life." : "Real projects. Your next chapter."}</p>
        {sent ? (
          <p className="rz-signin-lead">Check your email to finish signing in. Your project draft is saved.</p>
        ) : (
          <>
            <button type="button" className="rz-signin-google" onClick={google} disabled={busy}>
              <svg aria-hidden="true" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>
              {signUp ? "Sign up with Google" : "Sign in with Google"}
            </button>
            {!emailOpen ? (
              <button type="button" className="rz-signin-email" onClick={() => setEmailOpen(true)}>Or use email instead</button>
            ) : (
              <form onSubmit={submit}>
                {signUp && <label>Full name<input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></label>}
                <label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required /></label>
                <label>Password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={signUp ? "new-password" : "current-password"} required /></label>
                <button type="submit" className="rz-signin-submit" disabled={busy}>{busy ? "One moment…" : signUp ? "Create account" : "Sign in"}</button>
              </form>
            )}
            {err && <p className="rz-signin-error" role="alert">{err}</p>}
            <button type="button" className="rz-signin-switch" onClick={() => { setSignUp(!signUp); setErr(""); }}>
              {signUp ? "Already have an account? Sign in" : "Don't have an account? Sign up"}
            </button>
          </>
        )}
      </section>
      <p className="rz-signin-foot">© 2026 Rhozeland · <a href="/">Back to home</a></p>
    </main>
  );
}
