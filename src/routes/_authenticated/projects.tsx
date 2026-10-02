import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Pencil, Trash2, Download, Plus, Columns2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { projectsQuery } from "@/lib/data";
import { download, sideBySide } from "@/lib/paint";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/projects")({
  head: () => ({
    meta: [
      { title: "My projects — Wallwise" },
      { name: "description", content: "Your saved room paint designs." },
      { property: "og:title", content: "My projects — Wallwise" },
      { property: "og:description", content: "Your saved room paint designs." },
    ],
  }),
  component: Projects,
});

function Projects() {
  const qc = useQueryClient();
  const { data: projects = [], isLoading } = useQuery(projectsQuery);
  const [editing, setEditing] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");
  const [picked, setPicked] = useState<string[]>([]);

  const rename = async (id: string) => {
    const n = draftName.trim().slice(0, 100);
    if (!n) return;
    const { error } = await supabase.from("projects").update({ name: n }).eq("id", id);
    if (error) return toast.error(error.message);
    setEditing(null);
    qc.invalidateQueries({ queryKey: ["projects"] });
  };
  const remove = async (id: string) => {
    if (!confirm("Delete this project?")) return;
    const { error } = await supabase.from("projects").delete().eq("id", id);
    if (error) return toast.error(error.message);
    setPicked((p) => p.filter((x) => x !== id));
    qc.invalidateQueries({ queryKey: ["projects"] });
  };
  const togglePick = (id: string) =>
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id].slice(-3)));

  const compared = projects.filter((p) => picked.includes(p.id));

  return (
    <main className="mx-auto max-w-7xl px-4 py-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-semibold">My projects</h1>
          <p className="mt-2 text-muted-foreground">Tick up to three designs to compare them side by side.</p>
        </div>
        <Button asChild><Link to="/studio"><Plus className="mr-1 h-4 w-4" />New room</Link></Button>
      </div>

      {compared.length >= 2 && (
        <section className="mt-8 rounded-lg border bg-card p-4">
          <div className="mb-3 flex items-center gap-2">
            <Columns2 className="h-5 w-5 text-primary" />
            <h2 className="text-xl font-semibold">Comparing {compared.length} designs</h2>
            <Button size="sm" variant="ghost" className="ml-auto" onClick={() => setPicked([])}>Clear</Button>
          </div>
          <div className={`grid gap-4 ${compared.length === 3 ? "md:grid-cols-3" : "md:grid-cols-2"}`}>
            {compared.map((p) => (
              <figure key={p.id}>
                <img src={p.result_image ?? p.original_image} alt={p.name} className="w-full rounded-md" />
                <figcaption className="mt-2 text-sm font-medium">{p.name}</figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}

      {isLoading && <p className="mt-10 text-muted-foreground">Loading…</p>}
      {!isLoading && !projects.length && (
        <div className="mt-10 rounded-lg border border-dashed p-12 text-center">
          <p className="text-muted-foreground">No saved projects yet.</p>
          <Button asChild className="mt-4"><Link to="/studio">Paint your first room</Link></Button>
        </div>
      )}

      <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {projects.map((p) => (
          <article key={p.id} className="overflow-hidden rounded-lg border bg-card">
            <Link to="/studio" search={{ project: p.id }}>
              <img src={p.result_image ?? p.original_image} alt={p.name} className="aspect-[4/3] w-full object-cover" loading="lazy" />
            </Link>
            <div className="space-y-3 p-4">
              {editing === p.id ? (
                <div className="flex gap-2">
                  <Input value={draftName} onChange={(e) => setDraftName(e.target.value)} autoFocus onKeyDown={(e) => e.key === "Enter" && rename(p.id)} />
                  <Button size="sm" onClick={() => rename(p.id)}>Save</Button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <h2 className="truncate font-display text-lg font-semibold">{p.name}</h2>
                  <button onClick={() => { setEditing(p.id); setDraftName(p.name); }} aria-label="Rename"><Pencil className="h-4 w-4 text-muted-foreground" /></button>
                </div>
              )}
              <p className="text-xs text-muted-foreground">
                {(p.regions as unknown[]).length} wall selections · updated {new Date(p.updated_at).toLocaleDateString()}
              </p>
              <div className="flex items-center gap-2">
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox checked={picked.includes(p.id)} onCheckedChange={() => togglePick(p.id)} /> Compare
                </label>
                <div className="ml-auto flex gap-1">
                  <Button size="icon" variant="ghost" aria-label="Download before and after" onClick={async () => p.result_image && download(await sideBySide(p.original_image, p.result_image), `${p.name}-before-after.jpg`)}>
                    <Download className="h-4 w-4" />
                  </Button>
                  <Button size="icon" variant="ghost" aria-label="Delete" onClick={() => remove(p.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                </div>
              </div>
              <Button asChild size="sm" variant="outline" className="w-full"><Link to="/studio" search={{ project: p.id }}>Open in Studio</Link></Button>
            </div>
          </article>
        ))}
      </div>
    </main>
  );
}
