import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Heart, Search } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { colorsQuery } from "@/lib/data";
import { filterColors } from "@/components/ColorPicker";
import { isHex, normHex } from "@/lib/paint";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/colors")({
  head: () => ({
    meta: [
      { title: "Paint colour catalog — Wallwise" },
      { name: "description", content: "Search paint colours by name, brand, category or hex code and try them in your room." },
      { property: "og:title", content: "Paint colour catalog — Wallwise" },
      { property: "og:description", content: "Search paint colours by name, brand or code." },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(colorsQuery),
  errorComponent: ({ error }) => <p className="p-10 text-destructive">{(error as Error).message}</p>,
  notFoundComponent: () => <p className="p-10">Not found</p>,
  component: Colors,
});

function Colors() {
  const { data: colors } = useSuspenseQuery(colorsQuery);
  const { user } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("All");
  const [hex, setHex] = useState("");
  const cats = useMemo(() => ["All", ...Array.from(new Set(colors.map((c) => c.category)))], [colors]);
  const list = filterColors(colors, q, cat);

  const { data: favs = [] } = useQuery({
    queryKey: ["favs", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("favourite_colors").eq("id", user!.id).maybeSingle();
      return data?.favourite_colors ?? [];
    },
  });

  const toggleFav = async (id: string) => {
    if (!user) return toast.info("Log in to save favourites");
    const next = favs.includes(id) ? favs.filter((f) => f !== id) : [...favs, id];
    const { error } = await supabase.from("profiles").update({ favourite_colors: next }).eq("id", user.id);
    if (error) return toast.error(error.message);
    qc.setQueryData(["favs", user.id], next);
  };

  const tryIt = (h: string) => navigate({ to: "/studio", search: { color: h } });

  return (
    <main className="mx-auto max-w-7xl px-4 py-12">
      <h1 className="text-4xl font-semibold">Colour catalog</h1>
      <p className="mt-2 text-muted-foreground">{colors.length} shades. Search by name, brand or code, or try any hex.</p>
      <div className="mt-8 flex flex-wrap items-center gap-3">
        <div className="relative w-full max-w-sm">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input className="pl-8" placeholder="e.g. Sage, Earthline, #c06a4a" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {cats.map((c) => (
            <Button key={c} size="sm" variant={c === cat ? "default" : "outline"} onClick={() => setCat(c)}>{c}</Button>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-2">
          <span className="h-9 w-9 rounded border" style={{ background: isHex(hex) ? normHex(hex) : "transparent" }} />
          <Input className="w-32" placeholder="Custom hex" value={hex} onChange={(e) => setHex(e.target.value)} />
          <Button disabled={!isHex(hex)} onClick={() => tryIt(normHex(hex))}>Try it</Button>
        </div>
      </div>
      <div className="mt-8 grid gap-5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
        {list.map((c) => (
          <div key={c.id} className="overflow-hidden rounded-lg border bg-card">
            <div className="h-36" style={{ background: c.hex }} />
            <div className="p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-semibold">{c.name}</h2>
                  <p className="text-sm text-muted-foreground">{c.brand}</p>
                </div>
                <button onClick={() => toggleFav(c.id)} aria-label="Favourite">
                  <Heart className={cn("h-5 w-5", favs.includes(c.id) ? "fill-primary text-primary" : "text-muted-foreground")} />
                </button>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
                <span className="rounded bg-muted px-2 py-0.5 font-mono uppercase">{c.hex}</span>
                <span className="rounded bg-muted px-2 py-0.5 capitalize">{c.finish}</span>
                <span className="rounded bg-muted px-2 py-0.5">{c.category}</span>
              </div>
              <Button size="sm" variant="outline" className="mt-4 w-full" onClick={() => tryIt(c.hex)}>Try in my room</Button>
            </div>
          </div>
        ))}
      </div>
      {!list.length && <p className="mt-10 text-muted-foreground">No colours match your search. <Link to="/colors" className="text-primary" onClick={() => { setQ(""); setCat("All"); }}>Clear filters</Link></p>}
    </main>
  );
}
