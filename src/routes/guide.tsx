import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/guide")({
  head: () => ({
    meta: [
      { title: "How to use the visualizer — Wallwise" },
      { name: "description", content: "Step-by-step guide to painting your room photos virtually." },
      { property: "og:title", content: "How to use the visualizer — Wallwise" },
      { property: "og:description", content: "Step-by-step guide to painting your room photos virtually." },
    ],
  }),
  component: Guide,
});

const steps = [
  ["Register or log in", "Create an account with email or continue with Google so your rooms are saved."],
  ["Upload a room photo", "Open the Studio and upload a clear JPG or PNG of your room that you own. Daylight photos work best."],
  ["Select a wall", "Use the Polygon tool to click around the corners of a wall, then press “Close shape”. Use the Brush to paint tricky areas by hand."],
  ["Pick a colour or design", "Search the catalog by name, brand or code, type your own hex code, or choose a pattern such as stripes or a dual-tone split."],
  ["Adjust opacity", "Slide opacity to blend the paint with the room's lighting for a more natural look."],
  ["Compare before and after", "Drag the comparison slider to see the original and painted versions."],
  ["Save, compare and download", "Name and save your project, save extra trials, compare projects side by side and download before, after or both images."],
];

function Guide() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-14">
      <h1 className="text-4xl font-semibold">How to use Wallwise</h1>
      <p className="mt-3 text-muted-foreground">Seven quick steps from photo to finished preview.</p>
      <ol className="mt-10 space-y-6">
        {steps.map(([t, d], i) => (
          <li key={t} className="flex gap-5 rounded-lg border bg-card p-5">
            <span className="font-display text-3xl text-primary">{String(i + 1).padStart(2, "0")}</span>
            <div>
              <h2 className="text-xl font-semibold">{t}</h2>
              <p className="mt-1 text-muted-foreground">{d}</p>
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-8 rounded-md bg-muted p-4 text-sm text-muted-foreground">
        Note: previews are a close guide, but final results may vary due to lighting, screen calibration and wall texture.
      </p>
      <Button asChild className="mt-8"><Link to="/studio">Open the Studio</Link></Button>
    </main>
  );
}
