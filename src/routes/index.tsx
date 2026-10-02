import { createFileRoute, Link } from "@tanstack/react-router";
import { Upload, MousePointer2, Palette, Download, Layers, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import hero from "@/assets/hero-room.jpg";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Wallwise — Preview wall paint on your own room photos" },
      { name: "description", content: "Upload a room photo, select walls and try paint colours and designs before you buy a single tin." },
      { property: "og:title", content: "Wallwise — Smart Wall Paint Visualizer" },
      { property: "og:description", content: "Try paint colours and wall designs on photos of your real rooms." },
    ],
  }),
  component: Index,
});

const features = [
  [Upload, "Upload your room", "JPG or PNG photos of the rooms you actually live in."],
  [MousePointer2, "Select walls by hand", "Polygon and brush tools for precise, editable selections."],
  [Palette, "Colours and designs", "Searchable catalog, custom hex codes, stripes, dots and dual-tone walls."],
  [Layers, "Compare trials", "Save named projects and compare multiple designs side by side."],
  [Download, "Download previews", "Export before, after or a side-by-side image."],
  [ShieldCheck, "Private by default", "Your photos and projects are visible only to you."],
] as const;

function Index() {
  const { user } = useAuth();
  return (
    <main>
      <section className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-14 lg:grid-cols-[1fr_1.2fr] lg:py-20">
        <div>
          <p className="text-sm font-semibold uppercase tracking-widest text-primary">Smart wall paint visualizer</p>
          <h1 className="mt-4 text-5xl font-semibold leading-[1.05] md:text-6xl">
            Paint the wall <em className="text-primary">before</em> you paint the wall.
          </h1>
          <p className="mt-6 max-w-lg text-lg text-muted-foreground">
            Shade cards can't show your light, your floors or your sofa. Upload a photo of your room and see the colour where it will actually live.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg">
              {user ? <Link to="/studio">Open the Studio</Link> : <Link to="/auth" search={{ mode: "register" }}>Start for free</Link>}
            </Button>
            <Button asChild size="lg" variant="outline"><Link to="/colors">Browse colours</Link></Button>
          </div>
        </div>
        <div className="relative">
          <img src={hero} alt="Living room with a terracotta and cream two-tone wall" width={1600} height={1072} className="aspect-[3/2] w-full rounded-lg object-cover shadow-xl" />
          <div className="absolute -bottom-5 left-5 flex gap-1.5 rounded-md bg-card p-2 shadow-lg">
            {["#c06a4a", "#e9dfcf", "#9caf88", "#24344d"].map((c) => (
              <span key={c} className="h-8 w-8 rounded-sm" style={{ background: c }} />
            ))}
          </div>
        </div>
      </section>

      <section className="border-y bg-card">
        <div className="mx-auto grid max-w-7xl gap-px px-4 py-14 sm:grid-cols-2 lg:grid-cols-3">
          {features.map(([Icon, t, d]) => (
            <div key={t} className="p-6">
              <Icon className="h-6 w-6 text-primary" />
              <h2 className="mt-4 text-xl font-semibold">{t}</h2>
              <p className="mt-2 text-muted-foreground">{d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 text-center">
        <h2 className="text-3xl font-semibold">Four steps, one confident decision</h2>
        <div className="mt-10 grid gap-6 md:grid-cols-4">
          {["Upload a photo", "Outline the wall", "Apply a colour", "Save & download"].map((s, i) => (
            <div key={s} className="rounded-lg border p-6">
              <div className="font-display text-4xl text-primary">{i + 1}</div>
              <p className="mt-2 font-medium">{s}</p>
            </div>
          ))}
        </div>
        <p className="mt-10 text-sm text-muted-foreground">Final results may vary due to lighting, screen calibration and wall texture.</p>
      </section>
    </main>
  );
}
