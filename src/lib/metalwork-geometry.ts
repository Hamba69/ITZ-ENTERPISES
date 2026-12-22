import type { LabDesign, LabSpec } from './client-lab';

export type Point3 = readonly [number, number, number];
type Part = 'frame' | 'leaf' | 'infill' | 'glass' | 'grille' | 'mesh' | 'hardware';
export type MetalworkModel = {
  vertices: Point3[];
  faces: { indices: number[]; material: Part }[];
  spec: LabSpec;
  template: LabDesign['template'];
  opening: number;
  materials: Record<Part, { colour: string; opacity: number }>;
  bounds: { min: Point3; max: Point3 };
};
export const metalworkViews = {
  '3d': { yaw: -32, pitch: 20 },
  front: { yaw: 0, pitch: 0 },
  plan: { yaw: 0, pitch: 90 },
  side: { yaw: 90, pitch: 0 },
};
const clamp = (v: number, min: number, max: number) =>
  Math.max(min, Math.min(max, Number.isFinite(v) ? v : min));
const round = (n: number) => Math.round(n * 1000) / 1000;
function bounds(vertices: Point3[]) {
  const min = [Infinity, Infinity, Infinity],
    max = [-Infinity, -Infinity, -Infinity];
  for (const p of vertices)
    for (let i = 0; i < 3; i++) {
      min[i] = Math.min(min[i], p[i]);
      max[i] = Math.max(max[i], p[i]);
    }
  return { min: min as unknown as Point3, max: max as unknown as Point3 };
}

/** Bounded conceptual cuboids in millimetres; no structural or fabrication claims. */
export function buildMetalwork(
  input: LabSpec,
  template: LabDesign['template'],
  requestedOpening = 0,
): MetalworkModel {
  const spec = {
    ...input,
    width: clamp(input.width, 200, 12000),
    height: clamp(input.height, 200, 6000),
    depth: clamp(input.depth, 20, 500),
    panels: Math.round(clamp(input.panels, 1, 6)),
  };
  const opening = template === 'screen' ? 0 : clamp(requestedOpening, 0, 100);
  const vertices: Point3[] = [],
    faces: MetalworkModel['faces'] = [];
  const boxFaces = [
    [3, 2, 1, 0],
    [4, 5, 6, 7],
    [0, 1, 5, 4],
    [1, 2, 6, 5],
    [2, 3, 7, 6],
    [3, 0, 4, 7],
  ];
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    material: Part,
    transform?: (p: Point3) => Point3,
  ) {
    if (![x, y, z, w, h, d].every(Number.isFinite) || Math.min(w, h, d) <= 0) return;
    const start = vertices.length;
    const corners: Point3[] = [
      [x, y, z],
      [x + w, y, z],
      [x + w, y + h, z],
      [x, y + h, z],
      [x, y, z + d],
      [x + w, y, z + d],
      [x + w, y + h, z + d],
      [x, y + h, z + d],
    ];
    vertices.push(...corners.map((p) => (transform ? transform(p) : p)));
    faces.push(...boxFaces.map((f) => ({ indices: f.map((i) => i + start), material })));
  }
  const { width: W, height: H, depth: D } = spec;
  const frame = clamp(Math.min(W, H) * 0.035, 24, 80),
    gap = Math.min(5, frame * 0.15);
  const threshold = !['double-gate', 'sliding-gate', 'hinged-door'].includes(template);
  box(0, 0, -D / 2, frame, H, D, 'frame');
  box(W - frame, 0, -D / 2, frame, H, D, 'frame');
  box(frame, H - frame, -D / 2, W - 2 * frame, frame, D, 'frame');
  if (threshold) box(frame, 0, -D / 2, W - 2 * frame, frame, D, 'frame');
  const innerX = frame + gap,
    innerY = (threshold ? frame : 0) + gap;
  const innerW = W - 2 * frame - 2 * gap,
    innerH = H - frame - innerY - gap;
  function leaf(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    angle: number,
    right: boolean,
    subdivisions = 1,
  ) {
    const rad = (angle * Math.PI) / 180,
      pivot = right ? w : 0;
    const transform = ([px, py, pz]: Point3): Point3 => [
      x + pivot + (px - pivot) * Math.cos(rad) + pz * Math.sin(rad),
      y + py,
      z - (px - pivot) * Math.sin(rad) + pz * Math.cos(rad),
    ];
    const part = (
      px: number,
      py: number,
      pz: number,
      pw: number,
      ph: number,
      pd: number,
      m: Part,
    ) => box(px, py, pz, pw, ph, pd, m, transform);
    const rail = Math.min(clamp(Math.min(w, h) * 0.05, 14, 55), w * 0.18, h * 0.18),
      cw = w - rail * 2,
      ch = h - rail * 2;
    part(0, 0, -d / 2, rail, h, d, 'leaf');
    part(w - rail, 0, -d / 2, rail, h, d, 'leaf');
    part(rail, 0, -d / 2, cw, rail, d, 'leaf');
    part(rail, h - rail, -d / 2, cw, rail, d, 'leaf');
    if (spec.glazing !== 'none') {
      const gd = Math.min(6, d * 0.3);
      part(rail, rail, -gd / 2, cw, ch, gd, 'glass');
    } else if (spec.pattern === 'plain') {
      const pd = Math.min(5, d * 0.25);
      part(rail, rail, -pd / 2, cw, ch, pd, 'infill');
    }
    const bar = Math.min(clamp(Math.min(cw, ch) / 70, 5, 18), cw * 0.12, ch * 0.12),
      bd = Math.min(d * 0.5, 18);
    if (['vertical', 'grid'].includes(spec.pattern) || spec.grille) {
      const count = clamp(Math.floor(cw / 160), 1, 24);
      for (let i = 1; i <= count; i++)
        part(rail + (cw * i) / (count + 1) - bar / 2, rail, d * 0.16, bar, ch, bd, 'grille');
    }
    if (['horizontal', 'grid'].includes(spec.pattern)) {
      const count = clamp(Math.floor(ch / 180), 1, 24);
      for (let i = 1; i <= count; i++)
        part(rail, rail + (ch * i) / (count + 1) - bar / 2, d * 0.16, cw, bar, bd, 'grille');
    }
    if (spec.mesh) {
      const cols = clamp(Math.floor(cw / 90), 2, 14),
        rows = clamp(Math.floor(ch / 90), 2, 14),
        wire = Math.min(2.5, cw / 100, ch / 100);
      for (let i = 1; i < cols; i++)
        part(rail + (cw * i) / cols - wire / 2, rail, -d * 0.3, wire, ch, wire, 'mesh');
      for (let i = 1; i < rows; i++)
        part(rail, rail + (ch * i) / rows - wire / 2, -d * 0.3, cw, wire, wire, 'mesh');
    }
    for (let i = 1; i < subdivisions; i++)
      part((w * i) / subdivisions - rail / 3, rail, -d / 2, (rail * 2) / 3, ch, d, 'leaf');
    if (template !== 'screen') {
      const hw = Math.min(rail * 0.4, 12),
        hh = Math.min(h * 0.13, 120);
      part(
        right ? rail * 0.3 : w - rail * 0.3 - hw,
        h / 2 - hh / 2,
        d / 2,
        hw,
        hh,
        Math.min(12, d * 0.45),
        'hardware',
      );
    }
  }
  if (template === 'sliding-gate')
    leaf(
      innerX + (innerW * opening) / 100,
      innerY,
      D * 0.2,
      innerW,
      innerH,
      Math.min(70, D * 0.6),
      0,
      false,
      spec.panels,
    );
  else {
    const count = spec.panels,
      lw = (innerW - gap * (count - 1)) / count,
      sliding = template === 'sliding-window';
    const hinged = ['casement-window', 'hinged-door', 'double-gate'].includes(template);
    for (let i = 0; i < count; i++) {
      const right = i % 2 === 1,
        offset = sliding ? ((count === 1 ? lw * 0.9 : -i * (lw + gap)) * opening) / 100 : 0;
      leaf(
        innerX + i * (lw + gap) + offset,
        innerY,
        sliding ? -D / 2 + (D * (i + 0.5)) / count : D * 0.1,
        lw,
        innerH,
        sliding ? (D / count) * 0.62 : Math.min(70, D * 0.65),
        hinged ? (right ? 1 : -1) * opening : 0,
        right,
      );
    }
  }
  const metal = { charcoal: '#39434e', white: '#e8edf1', bronze: '#98734e', silver: '#aab5bf' }[
    spec.finish
  ];
  return {
    vertices,
    faces,
    spec,
    template,
    opening,
    bounds: bounds(vertices),
    materials: {
      frame: { colour: metal, opacity: 1 },
      leaf: { colour: metal, opacity: 1 },
      infill: { colour: metal, opacity: 1 },
      grille: { colour: metal, opacity: 1 },
      glass: {
        colour: spec.glazing === 'tinted' ? '#456979' : '#a9d6e1',
        opacity: spec.glazing === 'frosted' ? 0.75 : 0.4,
      },
      mesh: { colour: '#697c86', opacity: 0.7 },
      hardware: { colour: '#687782', opacity: 1 },
    },
  };
}

export function projectMetalwork(
  model: MetalworkModel,
  view: { yaw: number; pitch: number },
  width = 840,
  height = 480,
) {
  const yaw = (clamp(view.yaw, -180, 180) * Math.PI) / 180,
    pitch = (clamp(view.pitch, -90, 90) * Math.PI) / 180;
  const centre = model.bounds.min.map((n, i) => (n + model.bounds.max[i]) / 2);
  const camera = model.vertices.map(([x, y, z]): Point3 => {
    x -= centre[0];
    y -= centre[1];
    z -= centre[2];
    const rx = x * Math.cos(yaw) + z * Math.sin(yaw),
      rz = -x * Math.sin(yaw) + z * Math.cos(yaw);
    return [
      rx,
      y * Math.cos(pitch) - rz * Math.sin(pitch),
      y * Math.sin(pitch) + rz * Math.cos(pitch),
    ];
  });
  const b = bounds(camera),
    scale = Math.min(
      (width - 96) / Math.max(1, b.max[0] - b.min[0]),
      (height - 96) / Math.max(1, b.max[1] - b.min[1]),
    );
  const polygons = model.faces
    .flatMap((face, index) => {
      const p = face.indices.map((i) => camera[i]);
      const u = p[1].map((v, i) => v - p[0][i]),
        v = p[2].map((v, i) => v - p[0][i]);
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
        length = Math.hypot(...n) || 1;
      if (n[2] / length <= 0.000001) return [];
      const a = model.materials[face.material],
        light = 0.7 + 0.3 * Math.max(0, (-n[0] * 0.28 + n[1] * 0.48 + n[2] * 0.83) / length),
        c = parseInt(a.colour.slice(1), 16);
      const fill =
        '#' +
        [16, 8, 0]
          .map((s) =>
            Math.round(clamp(((c >> s) & 255) * light, 0, 255))
              .toString(16)
              .padStart(2, '0'),
          )
          .join('');
      const points = p.map(([x, y]) => [
        round(width / 2 + (x - (b.min[0] + b.max[0]) / 2) * scale),
        round(height / 2 - (y - (b.min[1] + b.max[1]) / 2) * scale),
      ]);
      return [
        {
          index,
          points,
          svgPoints: points.map((p) => p.join(',')).join(' '),
          depth: p.reduce((s, v) => s + v[2], 0) / p.length,
          fill,
          opacity: a.opacity,
          material: face.material,
        },
      ];
    })
    .sort((a, b) => a.depth - b.depth || a.index - b.index);
  return { polygons, scale, width, height };
}

export function metalworkToObj(model: MetalworkModel) {
  const lines = [
    '# ITZ concept model. Units: millimetres. Not a fabrication drawing.',
    `# Nominal dimensions: ${model.spec.width} x ${model.spec.height} x ${model.spec.depth}`,
    `# Opening: ${model.opening}%`,
    `o ${model.template}`,
    ...model.vertices.map((v) => `v ${v.map(round).join(' ')}`),
    's off',
  ];
  let previous = '';
  for (const f of model.faces) {
    if (previous !== f.material) {
      lines.push(`g ${f.material}`);
      previous = f.material;
    }
    lines.push(`f ${f.indices.map((i) => i + 1).join(' ')}`);
  }
  return lines.join('\n') + '\n';
}
