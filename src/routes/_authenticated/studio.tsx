import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import {
  Upload, Hexagon, Brush, MousePointer2, Undo2, Trash2, Save, Copy, Download, Columns2, Check, X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ColorPicker } from "@/components/ColorPicker";
import { colorsQuery, patternsQuery, settingsQuery } from "@/lib/data";
import {
  type Fill, type Pt, type Region, download, fileToDataUrl, loadImage, render, sideBySide, uid, makePatternTile,
} from "@/lib/paint";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/studio")({
  validateSearch: z.object({ project: z.string().optional(), color: z.string().optional() }),
  head: () => ({
    meta: [
      { title: "Studio — Wallwise" },
      { name: "description", content: "Upload a room photo, select walls and apply paint colours or designs." },
      { property: "og:title", content: "Studio — Wallwise" },
      { property: "og:description", content: "Paint your room virtually." },
    ],
  }),
  component: Studio,
});

type Tool = "polygon" | "brush" | "select";

function Studio() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data: colors = [] } = useQuery(colorsQuery);
  const { data: patterns = [] } = useQuery(patternsQuery);
  const { data: settings } = useQuery(settingsQuery);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [src, setSrc] = useState<string | null>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [regions, setRegions] = useState<Region[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tool, setTool] = useState<Tool>("polygon");
  const [draft, setDraft] = useState<Pt[]>([]);
  const [brushSize, setBrushSize] = useState(40);
  const [fill, setFill] = useState<Fill>({ mode: "color", hex: search.color ?? "#9caf88", opacity: 0.85 });
  const [projectId, setProjectId] = useState<string | null>(search.project ?? null);
  const [name, setName] = useState("My living room");
  const [compare, setCompare] = useState<string | null>(null);
  const [split, setSplit] = useState(50);
  const [saving, setSaving] = useState(false);
  const drawing = useRef<{ regionId: string; pts: Pt[] } | null>(null);

  // Load existing project
  useEffect(() => {
    if (!search.project) return;
    supabase.from("projects").select("*").eq("id", search.project).maybeSingle().then(({ data, error }) => {
      if (error || !data) return toast.error("Project not found");
      setProjectId(data.id);
      setName(data.name);
      setSrc(data.original_image);
      setRegions((data.regions as unknown as Region[]) ?? []);
    });
  }, [search.project]);

  useEffect(() => {
    if (search.color) setFill((f) => ({ ...f, mode: "color", hex: search.color! }));
  }, [search.color]);

  useEffect(() => {
    if (!src) return setImg(null);
    loadImage(src).then(setImg);
  }, [src]);

  const redraw = useCallback(() => {
    if (img && canvasRef.current) render(canvasRef.current, img, regions, { showOutlines: true, selectedId, draft });
  }, [img, regions, selectedId, draft]);
  useEffect(redraw, [redraw]);

  const selected = regions.find((r) => r.id === selectedId) ?? null;

  const applyFill = (next: Fill) => {
    setFill(next);
    if (selectedId) setRegions((rs) => rs.map((r) => (r.id === selectedId ? { ...r, fill: next } : r)));
  };

  const onUpload = async (file?: File) => {
    if (!file) return;
    if (!/image\/(jpeg|png)/.test(file.type)) return toast.error("Please upload a JPG or PNG image");
    const maxMb = Number(settings?.max_upload_mb ?? 10);
    if (file.size > maxMb * 1024 * 1024) return toast.error(`Images must be under ${maxMb} MB`);
    const data = await fileToDataUrl(file);
    setSrc(data);
    setRegions([]);
    setSelectedId(null);
    setProjectId(null);
    setCompare(null);
    navigate({ to: "/studio", search: {}, replace: true });
  };

  const toPt = (e: React.PointerEvent<HTMLCanvasElement>): Pt => {
    const c = canvasRef.current!;
    const r = c.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * c.width, y: ((e.clientY - r.top) / r.height) * c.height };
  };

  const closePolygon = () => {
    if (draft.length < 3) return toast.info("Add at least 3 corner points");
    const r: Region = { id: uid(), name: `Wall ${regions.length + 1}`, type: "polygon", points: draft, strokes: [], fill };
    setRegions((rs) => [...rs, r]);
    setSelectedId(r.id);
    setDraft([]);
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!img) return;
    const p = toPt(e);
    if (tool === "polygon") {
      const first = draft[0];
      const near = first && Math.hypot(first.x - p.x, first.y - p.y) < img.width / 60;
      if (near && draft.length >= 3) return closePolygon();
      setDraft((d) => [...d, p]);
    } else if (tool === "brush") {
      e.currentTarget.setPointerCapture(e.pointerId);
      let id = selected?.type === "brush" ? selected.id : null;
      if (!id) {
        id = uid();
        const r: Region = { id, name: `Brush area ${regions.length + 1}`, type: "brush", points: [], strokes: [], fill };
        setRegions((rs) => [...rs, r]);
        setSelectedId(id);
      }
      drawing.current = { regionId: id, pts: [p] };
    } else {
      const ctx = canvasRef.current!.getContext("2d")!;
      const hit = [...regions].reverse().find((r) => {
        if (r.type === "polygon") {
          const path = new Path2D();
          r.points.forEach((q, i) => (i ? path.lineTo(q.x, q.y) : path.moveTo(q.x, q.y)));
          path.closePath();
          return ctx.isPointInPath(path, p.x, p.y);
        }
        return r.strokes.some((s) => s.points.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < s.size / 2));
      });
      setSelectedId(hit?.id ?? null);
      if (hit) setFill(hit.fill);
    }
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (tool !== "brush" || !drawing.current) return;
    const p = toPt(e);
    const pts = drawing.current.pts;
    const last = pts[pts.length - 1];
    pts.push(p);
    const ctx = canvasRef.current!.getContext("2d")!;
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = fill.hex;
    ctx.lineWidth = brushSize;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(last.x, last.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ctx.restore();
  };

  const onPointerUp = () => {
    const d = drawing.current;
    if (!d) return;
    drawing.current = null;
    setRegions((rs) => rs.map((r) => (r.id === d.regionId ? { ...r, strokes: [...r.strokes, { size: brushSize, points: d.pts }] } : r)));
  };

  const undo = () => {
    if (draft.length) return setDraft((d) => d.slice(0, -1));
    if (selected?.type === "brush" && selected.strokes.length > 1)
      return setRegions((rs) => rs.map((r) => (r.id === selected.id ? { ...r, strokes: r.strokes.slice(0, -1) } : r)));
    setRegions((rs) => rs.slice(0, -1));
  };

  const removeSelected = () => {
    if (!selectedId) return;
    setRegions((rs) => rs.filter((r) => r.id !== selectedId));
    setSelectedId(null);
  };

  const afterImage = async () => {
    const c = document.createElement("canvas");
    render(c, img!, regions);
    return c.toDataURL("image/jpeg", 0.88);
  };

  const save = async (asNew = false) => {
    if (!src || !img) return;
    if (!name.trim()) return toast.error("Give your project a name");
    setSaving(true);
    const result_image = await afterImage();
    const payload = { name: name.trim().slice(0, 100), original_image: src, result_image, regions: regions as unknown as Json, updated_at: new Date().toISOString() };
    let res;
    if (projectId && !asNew) {
      res = await supabase.from("projects").update(payload).eq("id", projectId).select("id").single();
    } else {
      const n = asNew ? `${payload.name} (trial)` : payload.name;
      res = await supabase.from("projects").insert({ ...payload, name: n }).select("id").single();
      if (asNew) setName(n);
    }
    setSaving(false);
    if (res.error) return toast.error(res.error.message);
    setProjectId(res.data.id);
    qc.invalidateQueries({ queryKey: ["projects"] });
    navigate({ to: "/studio", search: { project: res.data.id }, replace: true });
    toast.success(asNew ? "Saved as a new design trial" : "Project saved");
  };

  const slug = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-") || "room";
  const exportImg = async (kind: "before" | "after" | "both") => {
    if (!src) return;
    const after = await afterImage();
    if (kind === "before") download(src, `${slug}-before.jpg`);
    if (kind === "after") download(after, `${slug}-after.jpg`);
    if (kind === "both") download(await sideBySide(src, after), `${slug}-before-after.jpg`);
  };

  const toggleCompare = async () => {
    if (compare) return setCompare(null);
    setCompare(await afterImage());
  };

  if (!src) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-16">
        <h1 className="text-4xl font-semibold">Start a new room</h1>
        <p className="mt-2 text-muted-foreground">Upload a clear photo of a room you own. JPG or PNG, up to {settings?.max_upload_mb ?? 10} MB.</p>
        <button
          onClick={() => fileRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => { e.preventDefault(); onUpload(e.dataTransfer.files[0]); }}
          className="mt-8 flex h-72 w-full flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed bg-card transition-colors hover:border-primary"
        >
          <Upload className="h-8 w-8 text-primary" />
          <span className="font-medium">Click or drop your room photo here</span>
          <span className="text-sm text-muted-foreground">Daylight photos give the most realistic results</span>
        </button>
        <input ref={fileRef} type="file" accept="image/png,image/jpeg" hidden onChange={(e) => onUpload(e.target.files?.[0])} />
      </main>
    );
  }

  return (
    <main className="mx-auto grid max-w-[1500px] gap-4 px-4 py-6 lg:grid-cols-[1fr_340px]">
      <section className="min-w-0">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <Input value={name} onChange={(e) => setName(e.target.value)} className="max-w-xs font-medium" aria-label="Project name" />
          <div className="flex rounded-md border p-0.5">
            {([["polygon", Hexagon, "Polygon"], ["brush", Brush, "Brush"], ["select", MousePointer2, "Select"]] as const).map(([t, Icon, label]) => (
              <Button key={t} size="sm" variant={tool === t ? "default" : "ghost"} onClick={() => { setTool(t); setDraft([]); }} disabled={!!compare}>
                <Icon className="mr-1 h-4 w-4" />{label}
              </Button>
            ))}
          </div>
          <Button size="sm" variant="outline" onClick={undo}><Undo2 className="mr-1 h-4 w-4" />Undo</Button>
          <Button size="sm" variant={compare ? "default" : "outline"} onClick={toggleCompare}><Columns2 className="mr-1 h-4 w-4" />Before / after</Button>
          <div className="ml-auto flex gap-2">
            <Button size="sm" variant="ghost" onClick={() => fileRef.current?.click()}><Upload className="mr-1 h-4 w-4" />New photo</Button>
            <input ref={fileRef} type="file" accept="image/png,image/jpeg" hidden onChange={(e) => onUpload(e.target.files?.[0])} />
          </div>
        </div>

        {tool === "polygon" && draft.length > 0 && !compare && (
          <div className="mb-2 flex items-center gap-2 rounded-md bg-muted px-3 py-2 text-sm">
            {draft.length} points — click the first point or
            <Button size="sm" onClick={closePolygon}><Check className="mr-1 h-4 w-4" />Close shape</Button>
            <Button size="sm" variant="ghost" onClick={() => setDraft([])}><X className="mr-1 h-4 w-4" />Cancel</Button>
          </div>
        )}

        <div className="checker-bg relative overflow-hidden rounded-lg border">
          {compare ? (
            <div className="relative select-none">
              <img src={compare} alt="After" className="block w-full" />
              <div className="absolute inset-0 overflow-hidden" style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}>
                <img src={src} alt="Before" className="block w-full" />
              </div>
              <div className="absolute inset-y-0 w-0.5 bg-card shadow" style={{ left: `${split}%` }} />
              <span className="absolute left-3 top-3 rounded bg-ink px-2 py-1 text-xs text-ink-foreground">Before</span>
              <span className="absolute right-3 top-3 rounded bg-primary px-2 py-1 text-xs text-primary-foreground">After</span>
              <input type="range" min={0} max={100} value={split} onChange={(e) => setSplit(+e.target.value)} className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0" aria-label="Compare slider" />
            </div>
          ) : (
            <canvas
              ref={canvasRef}
              className={cn("block h-auto w-full touch-none", tool === "select" ? "cursor-pointer" : "cursor-crosshair")}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
            />
          )}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">{settings?.disclaimer ?? "Final results may vary due to lighting, screen calibration and wall texture."}</p>
      </section>

      <aside className="space-y-5">
        <div className="rounded-lg border bg-card p-4">
          <h2 className="mb-3 text-lg font-semibold">{selected ? `Editing: ${selected.name}` : "Paint for new selections"}</h2>
          <Tabs value={fill.mode} onValueChange={(v) => applyFill({ ...fill, mode: v as Fill["mode"] })}>
            <TabsList className="w-full">
              <TabsTrigger value="color" className="flex-1">Colour</TabsTrigger>
              <TabsTrigger value="pattern" className="flex-1">Design</TabsTrigger>
            </TabsList>
            <TabsContent value="color" className="pt-3">
              <ColorPicker colors={colors} value={fill.hex} onPick={(hex, colorName) => applyFill({ ...fill, mode: "color", hex, colorName })} />
            </TabsContent>
            <TabsContent value="pattern" className="grid grid-cols-2 gap-2 pt-3">
              {patterns.map((p) => {
                const tile = typeof document !== "undefined" ? makePatternTile(p).toDataURL() : "";
                return (
                  <button
                    key={p.id}
                    onClick={() => applyFill({ ...fill, mode: "pattern", patternId: p.id, pattern: { kind: p.kind, color_a: p.color_a, color_b: p.color_b, scale: p.scale } })}
                    className={cn("overflow-hidden rounded-md border-2 text-left text-xs", fill.patternId === p.id && fill.mode === "pattern" ? "border-foreground" : "border-transparent")}
                  >
                    <div className="h-14" style={p.kind === "dualtone" ? { background: `linear-gradient(${p.color_a} 55%, ${p.color_b} 55%)` } : { backgroundImage: `url(${tile})` }} />
                    <div className="bg-muted px-2 py-1">{p.name}</div>
                  </button>
                );
              })}
            </TabsContent>
          </Tabs>
          <div className="mt-4 space-y-2">
            <div className="flex justify-between text-sm"><span>Opacity</span><span>{Math.round(fill.opacity * 100)}%</span></div>
            <Slider value={[fill.opacity * 100]} min={10} max={100} step={1} onValueChange={([v]) => applyFill({ ...fill, opacity: v / 100 })} />
          </div>
          {tool === "brush" && (
            <div className="mt-4 space-y-2">
              <div className="flex justify-between text-sm"><span>Brush size</span><span>{brushSize}px</span></div>
              <Slider value={[brushSize]} min={5} max={200} step={1} onValueChange={([v]) => setBrushSize(v)} />
            </div>
          )}
        </div>

        <div className="rounded-lg border bg-card p-4">
          <h2 className="mb-2 text-lg font-semibold">Wall selections</h2>
          {!regions.length && <p className="text-sm text-muted-foreground">Use Polygon or Brush on the photo to select a wall.</p>}
          <ul className="space-y-1">
            {regions.map((r) => (
              <li key={r.id}>
                <button
                  onClick={() => { setSelectedId(r.id === selectedId ? null : r.id); setFill(r.fill); }}
                  className={cn("flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm", r.id === selectedId ? "bg-secondary font-medium" : "hover:bg-muted")}
                >
                  <span className="h-4 w-4 rounded-sm border" style={{ background: r.fill.mode === "color" ? r.fill.hex : r.fill.pattern?.color_b }} />
                  {r.name}
                  <span className="ml-auto text-xs text-muted-foreground">{r.fill.mode === "color" ? r.fill.colorName ?? r.fill.hex : "Design"}</span>
                </button>
              </li>
            ))}
          </ul>
          {selected && (
            <Button size="sm" variant="ghost" className="mt-2 text-destructive" onClick={removeSelected}><Trash2 className="mr-1 h-4 w-4" />Remove selection</Button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <Button onClick={() => save(false)} disabled={saving}><Save className="mr-1 h-4 w-4" />{projectId ? "Save" : "Save project"}</Button>
          <Button variant="outline" onClick={() => save(true)} disabled={saving}><Copy className="mr-1 h-4 w-4" />Save as trial</Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="secondary" className="col-span-2"><Download className="mr-1 h-4 w-4" />Download</Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem onClick={() => exportImg("after")}>After image</DropdownMenuItem>
              <DropdownMenuItem onClick={() => exportImg("before")}>Before image</DropdownMenuItem>
              <DropdownMenuItem onClick={() => exportImg("both")}>Before & after side by side</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </aside>
    </main>
  );
}
