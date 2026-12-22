'use client';
import { useId, useMemo, useRef, useState } from 'react';
import { Download, RotateCcw, Ruler } from 'lucide-react';
import { downloadFile } from '@/lib/business';
import {
  conceptNotice,
  labSpecSchema,
  labTemplates,
  specValue,
  type LabDesign,
  type LabSpec,
} from '@/lib/client-lab';
import {
  buildMetalwork,
  metalworkToObj,
  metalworkViews,
  projectMetalwork,
} from '@/lib/metalwork-geometry';

export function MetalworkPreview({
  design,
  spec = design.spec,
  label = 'Design preview',
}: {
  design: LabDesign;
  spec?: LabSpec;
  label?: string;
}) {
  const [view, setView] = useState<keyof typeof metalworkViews>('3d'),
    [yaw, setYaw] = useState(-32),
    [pitch, setPitch] = useState(20),
    [opening, setOpening] = useState(0),
    [dimensions, setDimensions] = useState(true),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const svg = useRef<SVGSVGElement>(null),
    id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const model = useMemo(
    () => buildMetalwork(spec, design.template, opening),
    [spec, design.template, opening],
  );
  const drawing = useMemo(
    () => projectMetalwork(model, view === '3d' ? { yaw, pitch } : metalworkViews[view]),
    [model, view, yaw, pitch],
  );
  const valid = labSpecSchema.safeParse(spec).success;
  const filename = `ITZ-${design.title.replace(/[^A-Za-z0-9_-]/g, '-') || 'design'}-concept`;
  const summary = `${labTemplates.find((t) => t.id === design.template)?.name}. Overall frame ${model.spec.width} by ${model.spec.height} mm; depth ${model.spec.depth} mm. ${model.spec.panels} panels. ${specValue('material', spec.material)}, ${specValue('finish', spec.finish)}, ${specValue('glazing', spec.glazing)}, ${specValue('pattern', spec.pattern)}. Opening ${model.opening} percent. ${conceptNotice}`;
  async function pdf() {
    setBusy(true);
    setError('');
    try {
      (await import('@/lib/design-pdf'))
        .createDesignPdf(design, spec, opening)
        .save(`${filename}.pdf`);
    } catch {
      setError('Could not export this design. Check the dimensions and retry.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="lab-viewer metalwork-viewer" aria-label={label}>
      <div className="lab-viewer-top">
        <span>
          <i /> LIVE CONCEPT
        </span>
        <span>{view === '3d' ? '3D / ORTHOGRAPHIC' : `${view.toUpperCase()} VIEW`}</span>
      </div>
      <svg
        ref={svg}
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 840 560"
        role="img"
        aria-labelledby={`${id}-title ${id}-desc`}
        style={{ fontFamily: 'Arial, sans-serif', background: '#f3f7f7' }}
      >
        <title id={`${id}-title`}>
          {label} / {design.title}
        </title>
        <desc id={`${id}-desc`}>{summary}</desc>
        <defs>
          <pattern id={`${id}-grid`} width="28" height="28" patternUnits="userSpaceOnUse">
            <path d="M28 0H0V28" fill="none" stroke="#dbe5e8" strokeWidth=".6" />
          </pattern>
        </defs>
        <rect width="840" height="560" fill="#f3f7f7" />
        <rect width="840" height="560" fill={`url(#${id}-grid)`} />
        {drawing.polygons.map((f) => (
          <polygon
            key={f.index}
            points={f.svgPoints}
            fill={f.fill}
            fillOpacity={f.opacity}
            stroke={f.material === 'glass' ? '#89b6c4' : '#344c5a'}
            strokeWidth=".55"
            strokeLinejoin="round"
          />
        ))}
        {dimensions && (
          <g fill="#245463" fontSize="15">
            <text x="420" y="500" textAnchor="middle">
              Overall frame: {model.spec.width} × {model.spec.height} × {model.spec.depth} mm
            </text>
            <text x="420" y="521" textAnchor="middle" fontSize="12">
              Width × height × depth · opening {model.opening}% · schematic
            </text>
          </g>
        )}
        <text x="28" y="548" fill="#536b7a" fontSize="11">
          ITZ / CLIENT LAB · CONCEPT ONLY
        </text>
        <text x="812" y="548" textAnchor="end" fill="#536b7a" fontSize="11">
          {view.toUpperCase()} / MILLIMETRES
        </text>
      </svg>
      <div className="lab-view-controls">
        <div className="lab-segments" aria-label="Drawing view">
          {(['3d', 'front', 'plan', 'side'] as const).map((v) => (
            <button type="button" key={v} aria-pressed={view === v} onClick={() => setView(v)}>
              {v === '3d' ? '3D' : v[0].toUpperCase() + v.slice(1)}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="lab-tool"
          aria-pressed={dimensions}
          onClick={() => setDimensions(!dimensions)}
        >
          <Ruler size={15} /> Dimensions
        </button>
      </div>
      {view === '3d' && (
        <div className="metalwork-camera">
          <label>
            Rotate <b>{yaw}°</b>
            <input
              aria-label="Rotate 3D model"
              type="range"
              min="-180"
              max="180"
              value={yaw}
              onChange={(e) => setYaw(Number(e.target.value))}
            />
          </label>
          <label>
            Tilt <b>{pitch}°</b>
            <input
              aria-label="Tilt 3D model"
              type="range"
              min="-80"
              max="80"
              value={pitch}
              onChange={(e) => setPitch(Number(e.target.value))}
            />
          </label>
          <button
            className="lab-tool"
            type="button"
            onClick={() => {
              setYaw(-32);
              setPitch(20);
              setOpening(0);
            }}
          >
            <RotateCcw size={14} /> Reset view
          </button>
        </div>
      )}
      {design.template !== 'screen' && (
        <label className="lab-opening">
          <span>
            Try the opening <b>{opening}%</b>
          </span>
          <input
            aria-label="Preview opening"
            type="range"
            min="0"
            max="100"
            value={opening}
            onChange={(e) => setOpening(Number(e.target.value))}
          />
          <small>Illustrative movement; track, hinges and clearances need workshop review.</small>
        </label>
      )}
      <p className="lab-preview-summary">
        {model.spec.width.toLocaleString()} × {model.spec.height.toLocaleString()} mm{' '}
        <span>
          ({(model.spec.width / 304.8).toFixed(1)} × {(model.spec.height / 304.8).toFixed(1)} ft)
        </span>{' '}
        · {model.spec.panels} panels · {specValue('material', spec.material)}
      </p>
      <div className="metalwork-downloads">
        <button
          type="button"
          className="button"
          disabled={!valid || busy}
          onClick={() => void pdf()}
        >
          <Download size={14} /> Design PDF
        </button>
        <button
          type="button"
          className="button"
          disabled={!valid}
          onClick={() => {
            if (svg.current)
              downloadFile(
                `${filename}-${view}.svg`,
                new XMLSerializer().serializeToString(svg.current),
                'image/svg+xml',
              );
          }}
        >
          Drawing SVG
        </button>
        <button
          type="button"
          className="button"
          disabled={!valid}
          onClick={() => downloadFile(`${filename}.obj`, metalworkToObj(model), 'text/plain')}
        >
          3D model OBJ
        </button>
      </div>
      <p className="metalwork-export-note">
        Exports show the current concept option, including your changes. PDF includes 3D, front,
        plan, side and specification sheets. OBJ units: millimetres.
      </p>
      {!valid && (
        <p role="alert" className="error">
          Enter valid dimensions before downloading.
        </p>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </section>
  );
}
