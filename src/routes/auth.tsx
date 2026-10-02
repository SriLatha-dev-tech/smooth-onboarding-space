import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/auth")({
  validateSearch: z.object({ mode: z.enum(["login", "register"]).optional() }),
  head: () => ({
    meta: [
      { title: "Log in or register — Wallwise" },
      { name: "description", content: "Sign in to save and compare your room paint designs." },
      { property: "og:title", content: "Log in or register — Wallwise" },
      { property: "og:description", content: "Sign in to save and compare your room paint designs." },
    ],
  }),
  component: AuthPage,
});

const schema = z.object({
  email: z.string().trim().email("Enter a valid email").max(255),
  password: z.string().min(6, "Password must be at least 6 characters").max(72),
  name: z.string().trim().max(80).optional(),
});

function AuthPage() {
  const { mode = "login" } = Route.useSearch();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const isRegister = mode === "register";

  useEffect(() => {
    if (user) navigate({ to: "/projects" });
  }, [user, navigate]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = schema.safeParse(form);
    if (!parsed.success) return toast.error(parsed.error.issues[0].message);
    setBusy(true);
    if (isRegister) {
      const { data, error } = await supabase.auth.signUp({
        email: parsed.data.email,
        password: parsed.data.password,
        options: { emailRedirectTo: window.location.origin, data: { full_name: parsed.data.name } },
      });
      setBusy(false);
      if (error) return toast.error(error.message);
      if (!data.session) setSent(true);
    } else {
      const { error } = await supabase.auth.signInWithPassword({
        email: parsed.data.email,
        password: parsed.data.password,
      });
      setBusy(false);
      if (error) return toast.error(error.message);
      navigate({ to: "/projects" });
    }
  };

  const google = async () => {
    const result = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
    if (result.error) return toast.error("Google sign-in failed");
    if (result.redirected) return;
    navigate({ to: "/projects" });
  };

  return (
    <main className="grid min-h-[calc(100vh-4rem)] lg:grid-cols-2">
      <div className="hidden flex-col justify-end bg-ink p-12 text-ink-foreground lg:flex">
        <div className="mb-8 flex gap-2">
          {["#c06a4a", "#9caf88", "#6f9fb8", "#f1e2a8", "#24344d"].map((c) => (
            <span key={c} className="h-24 w-14 rounded-sm" style={{ background: c }} />
          ))}
        </div>
        <h2 className="text-4xl font-semibold leading-tight">See the colour on your wall before the first brushstroke.</h2>
        <p className="mt-4 max-w-md opacity-80">Save every room you try, compare options side by side and download the results.</p>
      </div>
      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          {sent ? (
            <div className="text-center">
              <h1 className="text-3xl font-semibold">Check your email</h1>
              <p className="mt-3 text-muted-foreground">We sent a confirmation link to {form.email}. Click it to finish creating your account.</p>
            </div>
          ) : (
            <>
              <h1 className="text-3xl font-semibold">{isRegister ? "Create your account" : "Welcome back"}</h1>
              <p className="mt-2 text-sm text-muted-foreground">
                {isRegister ? "Already have an account? " : "New here? "}
                <Link to="/auth" search={{ mode: isRegister ? "login" : "register" }} className="font-medium text-primary underline-offset-4 hover:underline">
                  {isRegister ? "Log in" : "Register"}
                </Link>
              </p>
              <Button variant="outline" className="mt-6 w-full" onClick={google} type="button">
                <svg className="mr-2 h-4 w-4" viewBox="0 0 24 24" aria-hidden><path fill="currentColor" d="M21.35 11.1H12v2.98h5.35c-.23 1.4-1.66 4.1-5.35 4.1a5.9 5.9 0 1 1 0-11.8c1.82 0 3.04.78 3.74 1.45l2.55-2.45C16.68 3.9 14.55 3 12 3a9 9 0 1 0 0 18c5.2 0 8.64-3.65 8.64-8.8 0-.6-.07-1.05-.15-1.5z"/></svg>
                Continue with Google
              </Button>
              <div className="my-6 flex items-center gap-3 text-xs text-muted-foreground">
                <span className="h-px flex-1 bg-border" /> or with email <span className="h-px flex-1 bg-border" />
              </div>
              <form onSubmit={submit} className="space-y-4">
                {isRegister && (
                  <div className="space-y-1.5">
                    <Label htmlFor="name">Name</Label>
                    <Input id="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                  </div>
                )}
                <div className="space-y-1.5">
                  <Label htmlFor="email">Email</Label>
                  <Input id="email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="password">Password</Label>
                  <Input id="password" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
                </div>
                <Button type="submit" className="w-full" disabled={busy}>
                  {busy ? "Please wait…" : isRegister ? "Create account" : "Log in"}
                </Button>
              </form>
            </>
          )}
        </div>
      </div>
    </main>
  );
}
