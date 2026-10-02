import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Paintbrush, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";

const linkCls = "text-sm text-muted-foreground hover:text-foreground transition-colors";
const active = { className: "text-sm text-foreground font-semibold" };

export function SiteHeader() {
  const { user, isAdmin } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const signOut = async () => {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  };

  return (
    <header className="sticky top-0 z-40 border-b bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-4">
        <Link to="/" className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Paintbrush className="h-4 w-4" />
          </span>
          <span className="font-display text-lg font-semibold">Wallwise</span>
        </Link>
        <nav className="hidden items-center gap-5 md:flex">
          <Link to="/colors" className={linkCls} activeProps={active}>Color catalog</Link>
          <Link to="/guide" className={linkCls} activeProps={active}>How to use</Link>
          {user && <Link to="/studio" className={linkCls} activeProps={active}>Studio</Link>}
          {user && <Link to="/projects" className={linkCls} activeProps={active}>My projects</Link>}
          {isAdmin && <Link to="/admin" className={linkCls} activeProps={active}>Admin</Link>}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          {user ? (
            <>
              <span className="hidden text-sm text-muted-foreground sm:inline">{user.email}</span>
              <Button variant="ghost" size="sm" onClick={signOut}>
                <LogOut className="mr-1 h-4 w-4" /> Sign out
              </Button>
            </>
          ) : (
            <>
              <Button asChild variant="ghost" size="sm"><Link to="/auth" search={{ mode: "login" }}>Log in</Link></Button>
              <Button asChild size="sm"><Link to="/auth" search={{ mode: "register" }}>Register</Link></Button>
            </>
          )}
        </div>
      </div>
      <nav className="flex gap-4 overflow-x-auto border-t px-4 py-2 md:hidden">
        <Link to="/colors" className={linkCls}>Colors</Link>
        <Link to="/guide" className={linkCls}>Guide</Link>
        {user && <Link to="/studio" className={linkCls}>Studio</Link>}
        {user && <Link to="/projects" className={linkCls}>Projects</Link>}
        {isAdmin && <Link to="/admin" className={linkCls}>Admin</Link>}
      </nav>
    </header>
  );
}
