import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { colorsQuery, patternsQuery, settingsQuery } from "@/lib/data";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { isHex, normHex } from "@/lib/paint";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [
      { title: "Admin dashboard — Wallwise" },
      { name: "description", content: "Manage colours, designs, users and settings." },
      { property: "og:title", content: "Admin dashboard — Wallwise" },
      { property: "og:description", content: "Manage colours, designs, users and settings." },
    ],
  }),
  component: Admin,
});

function Admin() {
  const { isAdmin, loading } = useAuth();
  if (loading) return <p className="p-10 text-muted-foreground">Loading…</p>;
  if (!isAdmin)
    return (
      <main className="mx-auto max-w-md p-16 text-center">
        <h1 className="text-3xl font-semibold">Admins only</h1>
        <p className="mt-2 text-muted-foreground">Your account doesn't have admin access.</p>
        <Button asChild className="mt-6"><Link to="/">Go home</Link></Button>
      </main>
    );
  return (
    <main className="mx-auto max-w-7xl px-4 py-12">
      <h1 className="text-4xl font-semibold">Admin dashboard</h1>
      <Tabs defaultValue="overview" className="mt-8">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="colors">Colours</TabsTrigger>
          <TabsTrigger value="patterns">Designs</TabsTrigger>
          <TabsTrigger value="users">Users & activity</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
        </TabsList>
        <TabsContent value="overview"><Overview /></TabsContent>
        <TabsContent value="colors"><ColorsAdmin /></TabsContent>
        <TabsContent value="patterns"><PatternsAdmin /></TabsContent>
        <TabsContent value="users"><UsersAdmin /></TabsContent>
        <TabsContent value="settings"><SettingsAdmin /></TabsContent>
      </Tabs>
    </main>
  );
}

function useAdminData() {
  return useQuery({
    queryKey: ["admin-data"],
    queryFn: async () => {
      const [profiles, projects] = await Promise.all([
        supabase.from("profiles").select("id,display_name,email,created_at"),
        supabase.from("projects").select("id,user_id,name,created_at,updated_at,result_image"),
      ]);
      if (profiles.error) throw profiles.error;
      if (projects.error) throw projects.error;
      return { profiles: profiles.data, projects: projects.data };
    },
  });
}

function Overview() {
  const { data } = useAdminData();
  const { data: colors = [] } = useQuery(colorsQuery);
  const weekAgo = Date.now() - 7 * 864e5;
  const stats = [
    ["Registered users", data?.profiles.length ?? "–"],
    ["Room images uploaded", data?.projects.length ?? "–"],
    ["Designs saved this week", data?.projects.filter((p) => new Date(p.created_at).getTime() > weekAgo).length ?? "–"],
    ["Colours in catalog", colors.length],
  ];
  return (
    <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {stats.map(([l, v]) => (
        <div key={l} className="rounded-lg border bg-card p-5">
          <p className="text-sm text-muted-foreground">{l}</p>
          <p className="mt-2 font-display text-4xl font-semibold">{v}</p>
        </div>
      ))}
    </div>
  );
}

function ColorsAdmin() {
  const qc = useQueryClient();
  const { data: colors = [] } = useQuery(colorsQuery);
  const [f, setF] = useState({ name: "", hex: "", brand: "House Palette", finish: "matte", category: "Living Room" });
  const add = async () => {
    if (!f.name.trim() || !isHex(f.hex)) return toast.error("Enter a name and valid hex code");
    const { error } = await supabase.from("colors").insert({ ...f, name: f.name.trim(), hex: normHex(f.hex) });
    if (error) return toast.error(error.message);
    setF({ ...f, name: "", hex: "" });
    qc.invalidateQueries({ queryKey: ["colors"] });
  };
  const update = async (id: string, patch: Record<string, string>) => {
    const { error } = await supabase.from("colors").update(patch as never).eq("id", id);
    if (error) return toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["colors"] });
  };
  const del = async (id: string) => {
    const { error } = await supabase.from("colors").delete().eq("id", id);
    if (error) return toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["colors"] });
  };
  return (
    <div className="mt-6 space-y-4">
      <div className="grid gap-2 rounded-lg border bg-card p-4 md:grid-cols-6">
        <Input placeholder="Name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        <Input placeholder="#hex" value={f.hex} onChange={(e) => setF({ ...f, hex: e.target.value })} />
        <Input placeholder="Brand" value={f.brand} onChange={(e) => setF({ ...f, brand: e.target.value })} />
        <Input placeholder="Finish" value={f.finish} onChange={(e) => setF({ ...f, finish: e.target.value })} />
        <Input placeholder="Category" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} />
        <Button onClick={add}>Add colour</Button>
      </div>
      <Table>
        <TableHeader><TableRow><TableHead /><TableHead>Name</TableHead><TableHead>Hex</TableHead><TableHead>Brand</TableHead><TableHead>Finish</TableHead><TableHead>Category</TableHead><TableHead /></TableRow></TableHeader>
        <TableBody>
          {colors.map((c) => (
            <TableRow key={c.id}>
              <TableCell><span className="block h-6 w-6 rounded" style={{ background: c.hex }} /></TableCell>
              {(["name", "hex", "brand", "finish", "category"] as const).map((k) => (
                <TableCell key={k}>
                  <Input defaultValue={c[k]} className="h-8" onBlur={(e) => e.target.value !== c[k] && update(c.id, { [k]: k === "hex" ? normHex(e.target.value) : e.target.value })} />
                </TableCell>
              ))}
              <TableCell><Button size="icon" variant="ghost" onClick={() => del(c.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button></TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

const KINDS = ["stripes", "checks", "dots", "diamond", "dualtone"];

function PatternsAdmin() {
  const qc = useQueryClient();
  const { data: patterns = [] } = useQuery(patternsQuery);
  const [f, setF] = useState({ name: "", style: "Geometric", kind: "stripes", color_a: "#ece3d2", color_b: "#8a6f4e", scale: 40, description: "" });
  const add = async () => {
    if (!f.name.trim()) return toast.error("Enter a name");
    const { error } = await supabase.from("patterns").insert({ ...f, name: f.name.trim() });
    if (error) return toast.error(error.message);
    setF({ ...f, name: "", description: "" });
    qc.invalidateQueries({ queryKey: ["patterns"] });
  };
  const del = async (id: string) => {
    const { error } = await supabase.from("patterns").delete().eq("id", id);
    if (error) return toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["patterns"] });
  };
  const update = async (id: string, patch: Record<string, string | number>) => {
    const { error } = await supabase.from("patterns").update(patch as never).eq("id", id);
    if (error) return toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["patterns"] });
  };
  return (
    <div className="mt-6 space-y-4">
      <div className="grid items-center gap-2 rounded-lg border bg-card p-4 md:grid-cols-8">
        <Input placeholder="Name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} className="md:col-span-2" />
        <Input placeholder="Style" value={f.style} onChange={(e) => setF({ ...f, style: e.target.value })} />
        <select className="h-9 rounded-md border bg-background px-2 text-sm" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}>
          {KINDS.map((k) => <option key={k}>{k}</option>)}
        </select>
        <input type="color" value={f.color_a} onChange={(e) => setF({ ...f, color_a: e.target.value })} className="h-9 w-full" aria-label="Colour A" />
        <input type="color" value={f.color_b} onChange={(e) => setF({ ...f, color_b: e.target.value })} className="h-9 w-full" aria-label="Colour B" />
        <Input type="number" value={f.scale} onChange={(e) => setF({ ...f, scale: +e.target.value })} aria-label="Scale" />
        <Button onClick={add}>Add design</Button>
      </div>
      <Table>
        <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Style</TableHead><TableHead>Type</TableHead><TableHead>Colours</TableHead><TableHead>Scale</TableHead><TableHead /></TableRow></TableHeader>
        <TableBody>
          {patterns.map((p) => (
            <TableRow key={p.id}>
              <TableCell><Input defaultValue={p.name} className="h-8" onBlur={(e) => e.target.value !== p.name && update(p.id, { name: e.target.value })} /></TableCell>
              <TableCell>{p.style}</TableCell>
              <TableCell>{p.kind}</TableCell>
              <TableCell className="flex gap-1">
                <input type="color" defaultValue={p.color_a} onBlur={(e) => update(p.id, { color_a: e.target.value })} className="h-7 w-8" aria-label="Colour A" />
                <input type="color" defaultValue={p.color_b} onBlur={(e) => update(p.id, { color_b: e.target.value })} className="h-7 w-8" aria-label="Colour B" />
              </TableCell>
              <TableCell>{p.scale}</TableCell>
              <TableCell><Button size="icon" variant="ghost" onClick={() => del(p.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button></TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function UsersAdmin() {
  const { data } = useAdminData();
  if (!data) return <p className="mt-6 text-muted-foreground">Loading…</p>;
  return (
    <div className="mt-6 space-y-8">
      <Table>
        <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Email</TableHead><TableHead>Joined</TableHead><TableHead>Saved designs</TableHead><TableHead>Last activity</TableHead></TableRow></TableHeader>
        <TableBody>
          {data.profiles.map((u) => {
            const mine = data.projects.filter((p) => p.user_id === u.id);
            const last = mine.map((p) => p.updated_at).sort().pop();
            return (
              <TableRow key={u.id}>
                <TableCell>{u.display_name}</TableCell>
                <TableCell>{u.email}</TableCell>
                <TableCell>{new Date(u.created_at).toLocaleDateString()}</TableCell>
                <TableCell>{mine.length}</TableCell>
                <TableCell>{last ? new Date(last).toLocaleString() : "—"}</TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      <div>
        <h2 className="text-xl font-semibold">Recent saved designs</h2>
        <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-5">
          {data.projects.slice(0, 10).map((p) => (
            <figure key={p.id} className="text-xs">
              {p.result_image && <img src={p.result_image} alt={p.name} className="aspect-[4/3] w-full rounded object-cover" />}
              <figcaption className="mt-1 truncate">{p.name}</figcaption>
            </figure>
          ))}
        </div>
      </div>
    </div>
  );
}

function SettingsAdmin() {
  const qc = useQueryClient();
  const { data } = useQuery(settingsQuery);
  const [vals, setVals] = useState<Record<string, string>>({});
  useEffect(() => { if (data) setVals(data); }, [data]);
  const save = async () => {
    const rows = Object.entries(vals).map(([key, value]) => ({ key, value }));
    const { error } = await supabase.from("settings").upsert(rows);
    if (error) return toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["settings"] });
    toast.success("Settings saved");
  };
  return (
    <div className="mt-6 max-w-xl space-y-4 rounded-lg border bg-card p-5">
      <label className="block text-sm">Max upload size (MB)
        <Input className="mt-1" value={vals.max_upload_mb ?? ""} onChange={(e) => setVals({ ...vals, max_upload_mb: e.target.value })} />
      </label>
      <label className="block text-sm">Preview disclaimer
        <Input className="mt-1" value={vals.disclaimer ?? ""} onChange={(e) => setVals({ ...vals, disclaimer: e.target.value })} />
      </label>
      <Button onClick={save}>Save settings</Button>
    </div>
  );
}
