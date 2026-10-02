import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import type { PaintColor } from "@/lib/data";
import { isHex, normHex } from "@/lib/paint";
import { cn } from "@/lib/utils";

export function filterColors(colors: PaintColor[], q: string, category = "All") {
  const s = q.trim().toLowerCase().replace(/^#/, "");
  return colors.filter(
    (c) =>
      (category === "All" || c.category === category) &&
      (!s || c.name.toLowerCase().includes(s) || c.brand.toLowerCase().includes(s) || c.hex.toLowerCase().includes(s)),
  );
}

export function ColorPicker({
  colors,
  value,
  onPick,
}: {
  colors: PaintColor[];
  value: string;
  onPick: (hex: string, name?: string) => void;
}) {
  const [q, setQ] = useState("");
  const [custom, setCustom] = useState("");
  const list = useMemo(() => filterColors(colors, q), [colors, q]);

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input className="pl-8" placeholder="Search name, brand or code" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="grid max-h-56 grid-cols-6 gap-1.5 overflow-y-auto pr-1">
        {list.map((c) => (
          <button
            key={c.id}
            title={`${c.name} · ${c.brand} · ${c.hex}`}
            onClick={() => onPick(c.hex, c.name)}
            className={cn("aspect-square rounded-sm border-2 border-transparent", value.toLowerCase() === c.hex.toLowerCase() && "border-foreground")}
            style={{ background: c.hex }}
          />
        ))}
        {!list.length && <p className="col-span-6 text-xs text-muted-foreground">No colours match.</p>}
      </div>
      <div className="flex gap-2">
        <input type="color" value={value} onChange={(e) => onPick(e.target.value, "Custom")} className="h-9 w-10 cursor-pointer rounded border bg-transparent" aria-label="Colour wheel" />
        <Input placeholder="#a1b2c3" value={custom} onChange={(e) => setCustom(e.target.value)} />
        <Button variant="secondary" disabled={!isHex(custom)} onClick={() => onPick(normHex(custom), "Custom")}>Use</Button>
      </div>
    </div>
  );
}
