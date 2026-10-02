// Canvas paint engine: regions are stored in image-pixel coordinates.
export type Pt = { x: number; y: number };
export type Fill = {
  mode: "color" | "pattern";
  hex: string;
  colorName?: string;
  patternId?: string;
  pattern?: { kind: string; color_a: string; color_b: string; scale: number };
  opacity: number; // 0..1
};
export type Region = {
  id: string;
  name: string;
  type: "polygon" | "brush";
  points: Pt[]; // polygon
  strokes: { size: number; points: Pt[] }[]; // brush
  fill: Fill;
};

export const uid = () => Math.random().toString(36).slice(2, 10);

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => res(img);
    img.onerror = rej;
    img.src = src;
  });
}

/** Resize an uploaded file to max 1600px and return a JPEG data URL. */
export async function fileToDataUrl(file: File, max = 1600): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    const s = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * s);
    c.height = Math.round(img.height * s);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.88);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function drawMask(ctx: CanvasRenderingContext2D, r: Region) {
  ctx.fillStyle = "#000";
  ctx.strokeStyle = "#000";
  if (r.type === "polygon" && r.points.length > 2) {
    ctx.beginPath();
    r.points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
    ctx.fill();
  }
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const s of r.strokes) {
    ctx.lineWidth = s.size;
    ctx.beginPath();
    s.points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    if (s.points.length === 1) ctx.lineTo(s.points[0].x + 0.1, s.points[0].y);
    ctx.stroke();
  }
}

function bbox(r: Region) {
  const pts = [...r.points, ...r.strokes.flatMap((s) => s.points)];
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
}

export function makePatternTile(p: NonNullable<Fill["pattern"]>): HTMLCanvasElement {
  const s = Math.max(8, p.scale);
  const c = document.createElement("canvas");
  c.width = s;
  c.height = s;
  const g = c.getContext("2d")!;
  g.fillStyle = p.color_a;
  g.fillRect(0, 0, s, s);
  g.fillStyle = p.color_b;
  switch (p.kind) {
    case "stripes":
      g.fillRect(0, 0, s / 2, s);
      break;
    case "checks":
      g.fillRect(0, 0, s / 2, s / 2);
      g.fillRect(s / 2, s / 2, s / 2, s / 2);
      break;
    case "dots":
      g.beginPath();
      g.arc(s / 2, s / 2, s / 5, 0, Math.PI * 2);
      g.fill();
      break;
    case "diamond":
      g.strokeStyle = p.color_b;
      g.lineWidth = Math.max(2, s / 12);
      g.beginPath();
      g.moveTo(s / 2, 0); g.lineTo(s, s / 2); g.lineTo(s / 2, s); g.lineTo(0, s / 2); g.closePath();
      g.stroke();
      break;
    default:
      break;
  }
  return c;
}

function paintRegion(ctx: CanvasRenderingContext2D, img: HTMLImageElement, r: Region) {
  const w = img.width, h = img.height;
  const layer = document.createElement("canvas");
  layer.width = w;
  layer.height = h;
  const g = layer.getContext("2d")!;
  if (r.fill.mode === "pattern" && r.fill.pattern) {
    if (r.fill.pattern.kind === "dualtone") {
      const b = bbox(r);
      const split = b.minY + (b.maxY - b.minY) * 0.55;
      g.fillStyle = r.fill.pattern.color_a;
      g.fillRect(0, 0, w, split);
      g.fillStyle = r.fill.pattern.color_b;
      g.fillRect(0, split, w, h - split);
    } else {
      g.fillStyle = g.createPattern(makePatternTile(r.fill.pattern), "repeat")!;
      g.fillRect(0, 0, w, h);
    }
  } else {
    g.fillStyle = r.fill.hex;
    g.fillRect(0, 0, w, h);
  }
  g.globalCompositeOperation = "destination-in";
  drawMask(g, r);

  // Realism: normal paint coverage, then re-apply the photo's shading on top.
  ctx.save();
  ctx.globalAlpha = r.fill.opacity;
  ctx.drawImage(layer, 0, 0);
  ctx.restore();

  const shade = document.createElement("canvas");
  shade.width = w;
  shade.height = h;
  const sg = shade.getContext("2d")!;
  sg.filter = "grayscale(1) contrast(1.15) brightness(1.25)";
  sg.drawImage(img, 0, 0);
  sg.filter = "none";
  sg.globalCompositeOperation = "destination-in";
  drawMask(sg, r);
  ctx.save();
  ctx.globalAlpha = r.fill.opacity * 0.85;
  ctx.globalCompositeOperation = "multiply";
  ctx.drawImage(shade, 0, 0);
  ctx.restore();
}

export function render(
  canvas: HTMLCanvasElement,
  img: HTMLImageElement,
  regions: Region[],
  opts: { showOutlines?: boolean; selectedId?: string | null; draft?: Pt[] } = {},
) {
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(img, 0, 0);
  for (const r of regions) paintRegion(ctx, img, r);
  if (opts.showOutlines) {
    const lw = Math.max(2, img.width / 500);
    for (const r of regions) {
      if (r.type !== "polygon" || r.points.length < 3) continue;
      ctx.save();
      ctx.lineWidth = lw;
      ctx.setLineDash(r.id === opts.selectedId ? [] : [lw * 4, lw * 3]);
      ctx.strokeStyle = r.id === opts.selectedId ? "#e8622c" : "rgba(255,255,255,0.9)";
      ctx.beginPath();
      r.points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }
    if (opts.draft && opts.draft.length) {
      ctx.save();
      ctx.lineWidth = lw;
      ctx.strokeStyle = "#e8622c";
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      opts.draft.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.stroke();
      for (const p of opts.draft) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, lw * 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  }
}

export async function renderToDataUrl(src: string, regions: Region[], type = "image/jpeg") {
  const img = await loadImage(src);
  const c = document.createElement("canvas");
  render(c, img, regions);
  return c.toDataURL(type, 0.88);
}

export async function sideBySide(before: string, after: string) {
  const [a, b] = await Promise.all([loadImage(before), loadImage(after)]);
  const gap = 24, label = 56;
  const c = document.createElement("canvas");
  c.width = a.width + b.width + gap * 3;
  c.height = Math.max(a.height, b.height) + gap * 2 + label;
  const g = c.getContext("2d")!;
  g.fillStyle = "#f7f2ea";
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = "#2b2420";
  g.font = `600 ${Math.round(label * 0.5)}px Manrope, sans-serif`;
  g.fillText("Before", gap, gap + label * 0.6);
  g.fillText("After", a.width + gap * 2, gap + label * 0.6);
  g.drawImage(a, gap, gap + label);
  g.drawImage(b, a.width + gap * 2, gap + label);
  return c.toDataURL("image/jpeg", 0.9);
}

export function download(dataUrl: string, filename: string) {
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export const isHex = (v: string) => /^#?[0-9a-fA-F]{6}$/.test(v.trim());
export const normHex = (v: string) => (v.trim().startsWith("#") ? v.trim() : `#${v.trim()}`).toLowerCase();
