import { FormEvent, useEffect, useState } from "react";
import "../components/portal-shell.css";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { useAuth } from "../lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/hooks/use-toast";
import { z } from "zod";
import { portalDestination, type PortalIntent } from "../lib/portalRouting";
import { PortalFallback } from "../components/PortalFallback";

/**
 * Unified portal — one page handles client + team, sign-in + sign-up,
 * optional project code redemption and optional team referral code.
 * After auth resolves we route by role:
 *   admin/employee → /  (team dashboard)
 *   client w/ pending code → /portal/:id
 *   client → /client/home
 */

const emailSchema = z.string().trim().email().max(255);

export default function Portal() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { session, loading, roles, isTeam, refreshRoles } = useAuth();

  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [audience, setAudience] = useState<"client" | "team">(
    params.get("as") === "team" ? "team" : "client",
  );
  // What the user explicitly picked at sign-in time. This wins over the
  // automatic role-based routing so a team member signing in via the Team
  // tab never gets dumped into the client portal (and vice versa).
  const [intent, setIntent] = useState<PortalIntent | null>(() => {
    const requested = params.get("as");
    if (requested === "team" || requested === "client") return requested;
    const stored = localStorage.getItem("portal_intent");
    localStorage.removeItem("portal_intent");
    return stored === "team" || stored === "client" ? stored : null;
  });
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [code, setCode] = useState(params.get("code") ?? "");
  const [referral, setReferral] = useState(params.get("ref") ?? "");
  const [busy, setBusy] = useState(false);
  const [redeeming, setRedeeming] = useState(false);

  const showCode = audience === "client";
  const showReferral = audience === "team";

  // Smart router: once we know the session + roles, send the user where they belong.
  useEffect(() => {
    if (loading || !session) return;
    let cancelled = false;
    (async () => {
      // Pending project code (from URL or stored at signup) → redeem then route.
      const pendingCode =
        code.trim() || localStorage.getItem("pending_project_code") || "";
      if (pendingCode && intent !== "team") {
        setRedeeming(true);
        const { data: projectId, error } = await supabase.rpc("redeem_project_code", {
          _code: pendingCode.trim(),
        });
        if (cancelled) return;
        if (!error && projectId) {
          localStorage.removeItem("pending_project_code");
          await refreshRoles();
          toast({ title: "Project linked" });
          navigate(`/portal/${projectId}`, { replace: true });
          return;
        }
        if (error) {
          toast({
            title: "Couldn't redeem code",
            description: error.message,
            variant: "destructive",
          });
        }
        setRedeeming(false);
      }
      // Route by explicit intent first (what they picked on the form),
      // then fall back to roles.
      localStorage.removeItem("portal_intent");
      const destination = portalDestination(roles, intent);
      // Client home lives on the main site, not inside the old team hash portal.
      if (destination === "/dashboard") { location.replace("/dashboard"); return; }
      if (destination) navigate(destination, { replace: true });
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, session, isTeam, roles.join(","), intent]);

  async function onGoogle() {
    setBusy(true);
    try {
      localStorage.setItem("portal_intent", audience);
      setIntent(audience);
      if (code.trim()) localStorage.setItem("pending_project_code", code.trim());
      if (referral.trim()) localStorage.setItem("pending_referral_code", referral.trim());
      const result = await lovable.auth.signInWithOAuth("google", {
        redirect_uri: `${window.location.origin}/team.html`,
      });
      if (result.error) {
        toast({
          title: "Google sign-in failed",
          description: result.error.message ?? "Please try again.",
          variant: "destructive",
        });
        return;
      }
      if (result.redirected) return;
    } catch (err: any) {
      toast({
        title: "Google sign-in failed",
        description: err?.message,
        variant: "destructive",
      });
    } finally {
      setBusy(false);
    }
  }

  async function onForgotPassword() {
    const okEmail = emailSchema.safeParse(email);
    if (!okEmail.success) {
      toast({
        title: "Enter your email first",
        description: "Type the email you signed up with, then tap “Forgot password?” again.",
        variant: "destructive",
      });
      return;
    }
    setBusy(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(okEmail.data, {
        // Always the live site — preview URLs require a Lovable account and
        // would show an access-denied page instead of the reset form.
        redirectTo: `https://www.rhozeland.com/team.html#/reset-password`,
      });
      if (error) throw error;
      toast({
        title: "Reset email sent",
        description: "Check your inbox for a link to set a new password.",
      });
    } catch (err: any) {
      toast({
        title: "Couldn't send reset email",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      setBusy(false);
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const okEmail = emailSchema.safeParse(email);
    if (!okEmail.success || password.length < 6) {
      toast({
        title: "Check your input",
        description: "Valid email and 6+ character password required.",
        variant: "destructive",
      });
      return;
    }
    setBusy(true);
    try {
      if (audience === "client" && code.trim()) localStorage.setItem("pending_project_code", code.trim());
      if (audience === "team" && referral.trim()) localStorage.setItem("pending_referral_code", referral.trim());
      if (mode === "signin") {
        // Stash intent BEFORE auth so the post-auth effect (which may run
        // in a different tab after email confirmation) can read it.
        localStorage.setItem("portal_intent", audience);
        setIntent(audience);
        const { error } = await supabase.auth.signInWithPassword({ email: okEmail.data, password });
        if (error) throw error;
        // Stash codes so the post-auth effect picks them up.
        toast({ title: "Welcome back" });
      } else {
        localStorage.setItem("portal_intent", audience);
        setIntent(audience);
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/team.html#/portal${
              code ? `?code=${encodeURIComponent(code)}` : ""
            }`,
            data: fullName.trim()
              ? { display_name: fullName.trim() }
              : undefined,
          },
        });
        if (error) throw error;
        if (!data.session) {
          toast({
            title: "Check your email",
            description: "Confirm your email, then return here to finish signing in.",
          });
        }
      }
    } catch (err: any) {
      toast({
        title: mode === "signin" ? "Sign-in failed" : "Sign-up failed",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      setBusy(false);
    }
  }

  if (loading || redeeming) {
    return <PortalFallback quiet title={redeeming ? "Linking your project" : "Opening the team portal"} detail={redeeming ? "Connecting the project to this account." : "Checking your sign-in. This usually takes a moment."} />;
  }

  // Signed-in: show interstitial / chooser. Users with both roles pick.
  if (session) {
    const hasClient = roles.includes("client");
    const showChooser = isTeam && hasClient;
    const deniedTeam = intent === "team" && !isTeam;
    return (
      <div className="portal-auth min-h-screen flex items-center justify-center bg-background px-6">
        <div className="portal-auth-card w-full max-w-sm space-y-5 text-center">
          <a
            href="/"
            className="inline-block text-xs text-muted-foreground hover:text-foreground"
          >
            ← Back to Rhozeland
          </a>
          <div className="text-xs uppercase tracking-widest text-muted-foreground">
            Rhozeland
          </div>
          <h1 className="text-2xl font-semibold">
            {deniedTeam ? "Team access not assigned" : showChooser ? "Where are you going?" : "Signing you in…"}
          </h1>
          {deniedTeam ? (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">Your account is signed in. Ask an admin to check your team role for this email; you don't need a second account.</p>
              <Button variant="outline" className="w-full" onClick={() => setIntent("client")}>Continue to client portal</Button>
              <Button variant="ghost" className="w-full" onClick={() => { localStorage.removeItem("portal_intent"); void supabase.auth.signOut(); }}>Use another account</Button>
            </div>
          ) : showChooser ? (
            <div className="space-y-2">
              <Button className="w-full" onClick={() => navigate("/", { replace: true })}>
                Team dashboard
              </Button>
              <Button
                variant="outline"
                className="w-full"
                onClick={() => location.replace("/dashboard")}
              >
                Client portal
              </Button>
              <p className="text-[11px] text-muted-foreground pt-2">
                Signed in as {session.user.email}
              </p>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              If this takes more than a moment, you can{" "}
              <button
                type="button"
                className="underline"
                onClick={() => supabase.auth.signOut()}
              >
                sign out
              </button>{" "}
              and try again.
            </p>
          )}
          {showChooser && (
            <button
              type="button"
              className="text-xs text-muted-foreground hover:text-foreground underline"
              onClick={() => supabase.auth.signOut()}
            >
              sign out
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="portal-auth min-h-screen flex items-center justify-center bg-background px-6 py-12">
      <div className="portal-auth-card w-full max-w-sm space-y-6">
        <a
          href="/"
          className="inline-block text-xs text-muted-foreground hover:text-foreground"
        >
          ← Back to Rhozeland
        </a>
        <div className="space-y-1">
          <div className="text-xs uppercase tracking-widest text-muted-foreground">
            Rhozeland
          </div>
          <h1 className="text-3xl font-semibold tracking-tight">
            {mode === "signin" ? "Sign in" : "Create account"}
          </h1>
          <p className="text-sm text-muted-foreground">
            {audience === "client"
              ? "Access your project, balance, and requests."
              : "Staff and contractor access. You'll need a referral code to create a team account."}
          </p>
        </div>

        {/* Audience toggle */}
        <div className="grid grid-cols-2 rounded-md border border-border p-1 text-xs">
          <button
            type="button"
            onClick={() => setAudience("client")}
            className={`py-1.5 rounded-sm transition-colors ${
              audience === "client"
                ? "bg-foreground text-background"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Client
          </button>
          <button
            type="button"
            onClick={() => setAudience("team")}
            className={`py-1.5 rounded-sm transition-colors ${
              audience === "team"
                ? "bg-foreground text-background"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Team
          </button>
        </div>

        <Button
          type="button"
          variant="outline"
          className="w-full gap-2"
          onClick={onGoogle}
          disabled={busy}
        >
          <svg viewBox="0 0 48 48" className="h-4 w-4" aria-hidden="true">
            <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.6l6.7-6.7C35.6 2.6 30.2 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.8 6.1C12.3 13.2 17.7 9.5 24 9.5z" />
            <path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.2-.4-4.7H24v9h12.4c-.5 2.9-2.1 5.4-4.5 7l7.1 5.5c4.2-3.9 6.6-9.6 6.6-16.8z" />
            <path fill="#FBBC05" d="M10.4 28.7c-.5-1.5-.8-3-.8-4.7s.3-3.2.8-4.7l-7.8-6.1C.9 16.4 0 20.1 0 24s.9 7.6 2.6 10.8l7.8-6.1z" />
            <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.1-5.5c-2 1.4-4.6 2.2-8.8 2.2-6.3 0-11.7-3.7-13.6-9.2l-7.8 6.1C6.5 42.6 14.6 48 24 48z" />
          </svg>
          Continue with Google
        </Button>

        <div className="flex items-center gap-3 text-[11px] uppercase tracking-widest text-muted-foreground">
          <span className="h-px flex-1 bg-border" />
          or
          <span className="h-px flex-1 bg-border" />
        </div>

        <form onSubmit={onSubmit} className="space-y-3">
          {mode === "signup" && (
            <div className="space-y-1.5">
              <Label htmlFor="fullName">
                Full name <span className="text-muted-foreground font-normal">(optional)</span>
              </Label>
              <Input
                id="fullName"
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="password">Password</Label>
              {mode === "signin" && (
                <button
                  type="button"
                  className="text-[11px] text-muted-foreground hover:text-foreground underline"
                  onClick={onForgotPassword}
                  disabled={busy}
                >
                  Forgot password?
                </button>
              )}
            </div>
            <Input
              id="password"
              type="password"
              autoComplete={mode === "signin" ? "current-password" : "new-password"}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          {showCode ? (
            <div className="space-y-1.5">
              <Label htmlFor="code">
                Project code <span className="text-muted-foreground font-normal">(optional)</span>
              </Label>
              <Input
                id="code"
                placeholder="RHZ-XXXX-XXXX"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
              />
              <p className="text-[11px] text-muted-foreground">
                From your payment confirmation. Links the project to your account.
              </p>
            </div>
          ) : null}

          {showReferral ? (
            <div className="space-y-1.5">
              <Label htmlFor="ref">
                Referral code{" "}
                <span className="text-muted-foreground font-normal">
                  {mode === "signup" ? "(required for new team accounts)" : "(optional)"}
                </span>
              </Label>
              <Input
                id="ref"
                autoComplete="off"
                value={referral}
                onChange={(e) => setReferral(e.target.value)}
              />
              <p className="text-[11px] text-muted-foreground">
                Ask an admin if you don't have one.
              </p>
            </div>
          ) : null}

          <Button type="submit" className="w-full" disabled={busy}>
            {busy
              ? "Working…"
              : mode === "signin"
              ? "Sign in"
              : "Create account"}
          </Button>
        </form>

        <div className="text-center">
          <button
            type="button"
            className="text-xs text-muted-foreground hover:text-foreground"
            onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
          >
            {mode === "signin"
              ? "Need an account? Create one"
              : "Already have an account? Sign in"}
          </button>
        </div>

        <p className="text-[11px] text-center text-muted-foreground">
          By continuing you agree to Rhozeland's terms. Issues signing in?{" "}
          <a href="/contact.html" className="underline">
            Contact us
          </a>
          .
        </p>
      </div>
    </div>
  );
}