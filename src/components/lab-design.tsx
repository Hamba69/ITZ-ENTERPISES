'use client';
import { Children, cloneElement, isValidElement, useId, useState, type ReactNode } from 'react';
import { Ruler } from 'lucide-react';
import {
  finishes,
  glazing,
  labFieldLabels,
  labFields,
  labTemplates,
  materials,
  patterns,
  specValue,
  type LabDesign,
  type LabField,
  type LabSpec,
} from '@/lib/client-lab';
import './client-lab.css';

export function LabFormField({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {Children.map(children, (child) =>
        isValidElement<Record<string, unknown>>(child) &&
        typeof child.type === 'string' &&
        ['input', 'select', 'textarea'].includes(child.type)
          ? cloneElement(child, { id, 'aria-describedby': hint ? `${id}-hint` : undefined })
          : child,
      )}
      {hint && <small id={`${id}-hint`}>{hint}</small>}
    </div>
  );
}

const frameColours = {
  charcoal: '#263544',
  white: '#dce1dc',
  bronze: '#866545',
  silver: '#97a5ad',
};
export function LabPreview({
  design,
  spec = design.spec,
  label = 'Design preview',
}: {
  design: LabDesign;
  spec?: LabSpec;
  label?: string;
}) {
  const [view, setView] = useState<'front' | 'left' | 'right'>('right');
  const [dimensions, setDimensions] = useState(true);
  const [opening, setOpening] = useState(0);
  const id = useId().replaceAll(':', '');
  // A partially typed number must never create an unbounded drawing or NaN geometry.
  const bounded = (v: number, min: number, max: number) =>
    Math.min(max, Math.max(min, Number.isFinite(v) ? v : min));
  spec = {
    ...spec,
    width: bounded(spec.width, 200, 12000),
    height: bounded(spec.height, 200, 6000),
    depth: bounded(spec.depth, 20, 500),
    panels: Math.round(bounded(spec.panels, 1, 6)),
  };
  const ratio = Math.min(540 / spec.width, 330 / spec.height);
  const w = spec.width * ratio,
    h = spec.height * ratio,
    x = (840 - w) / 2,
    y = (480 - h) / 2;
  const t = Math.max(5, Math.min(15, spec.depth * ratio * 0.45));
  const depth =
    view === 'front' ? 0 : Math.min(40, 10 + spec.depth * 0.08) * (view === 'left' ? -1 : 1);
  const colour = frameColours[spec.finish];
  const isSliding = design.template === 'sliding-window' || design.template === 'sliding-gate';
  const isFixed = design.template === 'screen';
  const paneW = (w - t * 2) / spec.panels;
  const grilleBars = Math.max(4, Math.min(22, Math.round(spec.width / 130)));
  const summary = `${labTemplates.find((t) => t.id === design.template)?.name}, ${spec.width} by ${spec.height} mm, ${spec.depth} mm deep. ${spec.panels} panels. ${specValue('material', spec.material)}, ${specValue('finish', spec.finish)}, ${specValue('glazing', spec.glazing)}, ${specValue('pattern', spec.pattern)}. Security grille ${spec.grille ? 'included' : 'not included'}. Insect mesh ${spec.mesh ? 'included' : 'not included'}.`;
  return (
    <section className="lab-viewer" aria-label={label}>
      <div className="lab-viewer-top">
        <span>
          <i /> LIVE CONCEPT
        </span>
        <span>{view === 'front' ? 'FRONT ELEVATION' : `ANGLED FROM ${view.toUpperCase()}`}</span>
      </div>
      <svg viewBox="0 0 840 560" role="img" aria-labelledby={`${id}-title ${id}-desc`}>
        <title id={`${id}-title`}>{label}</title>
        <desc id={`${id}-desc`}>{summary}</desc>
        <defs>
          <pattern id={`${id}-grid`} width="28" height="28" patternUnits="userSpaceOnUse">
            <path d="M 28 0 H 0 V 28" fill="none" stroke="#102b480d" strokeWidth="1" />
          </pattern>
          <pattern id={`${id}-mesh`} width="5" height="5" patternUnits="userSpaceOnUse">
            <path
              d="M 5 0 H 0 V 5"
              fill="none"
              stroke="#263544"
              strokeOpacity=".3"
              strokeWidth=".7"
            />
          </pattern>
          <linearGradient id={`${id}-glass`} x1="0" x2="1" y1="0" y2="1">
            <stop stopColor={spec.glazing === 'tinted' ? '#738a97' : '#c5dee5'} />
            <stop offset=".52" stopColor={spec.glazing === 'frosted' ? '#dce8e8' : '#ecf5f7'} />
            <stop offset="1" stopColor={spec.glazing === 'tinted' ? '#819aa6' : '#b3d0db'} />
          </linearGradient>
        </defs>
        <rect width="840" height="560" fill={`url(#${id}-grid)`} />
        <ellipse cx="430" cy={y + h + 28} rx={Math.max(60, w * 0.58)} ry="13" fill="#102b480c" />
        {depth !== 0 && (
          <>
            <path
              d={`M${x} ${y} l${depth} -18 h${w} v${h} l${-depth} 18 Z`}
              fill={spec.finish === 'white' ? '#bec8c7' : '#142537'}
              stroke="#102b48"
              strokeWidth="1"
            />
            <path
              d={`M${x} ${y} h${w} l${depth} -18 h${-w} Z`}
              fill={spec.finish === 'white' ? '#f4f6f2' : '#5e6d77'}
              stroke="#102b48"
              strokeWidth="1"
            />
          </>
        )}
        <rect x={x} y={y} width={w} height={h} fill="#e5edef" stroke={colour} strokeWidth={t} />
        {Array.from({ length: spec.panels }, (_, i) => {
          const px = x + t + paneW * i;
          const shift = isSliding ? (((i % 2 === 0 ? 1 : -1) * opening) / 100) * paneW * 0.7 : 0;
          const scale = !isSliding && !isFixed ? 1 - (opening / 100) * 0.72 : 1;
          const innerW = Math.max(1, paneW - 8),
            innerH = Math.max(1, h - t * 2 - 8);
          return (
            <g key={i} transform={`translate(${px + shift} ${y + t}) scale(${scale} 1)`}>
              <rect
                x="2"
                y="2"
                width={Math.max(2, paneW - 4)}
                height={Math.max(2, h - t * 2 - 4)}
                fill={
                  spec.glazing === 'none'
                    ? spec.pattern === 'plain'
                      ? colour
                      : '#edf2f1'
                    : `url(#${id}-glass)`
                }
                stroke={colour}
                strokeWidth="5"
              />
              {spec.glazing !== 'none' && (
                <path
                  d={`M8 ${Math.min(50, innerH)} L${Math.max(8, innerW - 8)} 8 M8 ${Math.min(65, innerH)} L${Math.max(8, innerW - 8)} 23`}
                  stroke="white"
                  strokeOpacity=".48"
                  strokeWidth="4"
                />
              )}
              {(spec.pattern === 'vertical' || spec.pattern === 'grid') &&
                Array.from({ length: 5 }, (_, j) => (
                  <path
                    key={`v${j}`}
                    d={`M${(paneW / 6) * (j + 1)} 5 v${innerH}`}
                    stroke={colour}
                    strokeWidth="4"
                  />
                ))}
              {(spec.pattern === 'horizontal' || spec.pattern === 'grid') &&
                Array.from({ length: 5 }, (_, j) => (
                  <path
                    key={`h${j}`}
                    d={`M5 ${(innerH / 6) * (j + 1)} h${innerW}`}
                    stroke={colour}
                    strokeWidth={spec.pattern === 'horizontal' ? '9' : '4'}
                  />
                ))}
              {spec.mesh && (
                <rect x="4" y="4" width={innerW} height={innerH} fill={`url(#${id}-mesh)`} />
              )}
              {!isFixed && (
                <rect
                  x={Math.max(3, paneW - 12)}
                  y={innerH / 2 - 8}
                  width="4"
                  height="18"
                  rx="2"
                  fill={spec.finish === 'white' ? '#3b4a54' : '#e3e8e8'}
                />
              )}
            </g>
          );
        })}
        {spec.grille && (
          <g stroke={colour} fill="none">
            <rect x={x - 7} y={y - 7} width={w + 14} height={h + 14} strokeWidth="5" />
            {Array.from({ length: grilleBars }, (_, i) => (
              <path
                key={i}
                d={`M${x + (w / (grilleBars + 1)) * (i + 1)} ${y - 5} v${h + 10}`}
                strokeWidth="3"
              />
            ))}
            <path
              d={`M${x - 5} ${y + h * 0.32} h${w + 10} M${x - 5} ${y + h * 0.68} h${w + 10}`}
              strokeWidth="4"
            />
          </g>
        )}
        {dimensions && (
          <g stroke="#296b79" strokeWidth="1.3" fill="none">
            <path
              d={`M${x} ${y + h + 16} v30 m0 -8 h${w} m0 -22 v30 M${x - 18} ${y} h-30 m8 0 v${h} m-8 0 h30`}
            />
            <g fill="#245463" stroke="none" fontSize="15" fontFamily="inherit">
              <text x={x + w / 2} y={y + h + 62} textAnchor="middle">
                {spec.width.toLocaleString()} mm
              </text>
              <text transform={`translate(${x - 58} ${y + h / 2}) rotate(-90)`} textAnchor="middle">
                {spec.height.toLocaleString()} mm
              </text>
            </g>
          </g>
        )}
        <text x="35" y="530" fill="#536b7a" fontSize="12" letterSpacing="1">
          ITZ / CLIENT LAB
        </text>
        <text x="805" y="530" textAnchor="end" fill="#536b7a" fontSize="12">
          DEPTH {spec.depth} mm · SCHEMATIC
        </text>
      </svg>
      <div className="lab-view-controls">
        <div className="lab-segments" aria-label="Drawing view">
          {(['front', 'left', 'right'] as const).map((v) => (
            <button type="button" key={v} aria-pressed={view === v} onClick={() => setView(v)}>
              {v === 'front' ? 'Front' : `Angled ${v}`}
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
      {!isFixed && (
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
        {spec.width.toLocaleString()} × {spec.height.toLocaleString()} mm{' '}
        <span>
          ({(spec.width / 304.8).toFixed(1)} × {(spec.height / 304.8).toFixed(1)} ft)
        </span>{' '}
        · {spec.panels} {spec.panels === 1 ? 'panel' : 'panels'} · {materials[spec.material]}
      </p>
    </section>
  );
}

export function LabSpecControls({
  design,
  spec,
  onChange,
  client = false,
}: {
  design: LabDesign;
  spec: LabSpec;
  onChange: (s: LabSpec) => void;
  client?: boolean;
}) {
  const editable = (k: LabField) => !client || design.rules.editable.includes(k);
  function number(k: 'width' | 'height' | 'depth' | 'panels', min: number, max: number) {
    return (
      <LabFormField
        key={k}
        label={`${labFieldLabels[k]}${k === 'panels' ? '' : ' (mm)'}`}
        hint={`${min.toLocaleString()}–${max.toLocaleString()}${k === 'panels' ? '' : ' mm'}`}
      >
        <input
          type="number"
          required
          min={min}
          max={max}
          step="1"
          value={spec[k]}
          onChange={(e) => onChange({ ...spec, [k]: Number(e.target.value) })}
        />
      </LabFormField>
    );
  }
  return (
    <div className="lab-spec-fields">
      <div className="form-grid">
        {editable('width') &&
          number(
            'width',
            client ? design.rules.minWidth : 200,
            client ? design.rules.maxWidth : 12000,
          )}
        {editable('height') &&
          number(
            'height',
            client ? design.rules.minHeight : 200,
            client ? design.rules.maxHeight : 6000,
          )}
        {editable('depth') && number('depth', 20, 500)}
        {editable('panels') && number('panels', 1, 6)}
      </div>
      <div className="form-grid">
        {(
          [
            ['material', materials],
            ['finish', finishes],
            ['glazing', glazing],
            ['pattern', patterns],
          ] as const
        )
          .filter(([k]) => editable(k))
          .map(([k, values]) => (
            <LabFormField key={k} label={labFieldLabels[k]}>
              <select value={spec[k]} onChange={(e) => onChange({ ...spec, [k]: e.target.value })}>
                {Object.entries(values).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </LabFormField>
          ))}
      </div>
      <div className="lab-checks">
        {(['grille', 'mesh'] as const).filter(editable).map((k) => (
          <label key={k}>
            <input
              type="checkbox"
              checked={spec[k]}
              onChange={(e) => onChange({ ...spec, [k]: e.target.checked })}
            />
            {labFieldLabels[k]}
          </label>
        ))}
      </div>
      {client && design.rules.editable.length < labFields.length && (
        <details className="lab-fixed">
          <summary>Workshop fixed specifications</summary>
          <dl>
            {labFields
              .filter((k) => !editable(k))
              .map((k) => (
                <div key={k}>
                  <dt>{labFieldLabels[k]}</dt>
                  <dd>{specValue(k, spec[k])}</dd>
                </div>
              ))}
          </dl>
        </details>
      )}
    </div>
  );
}
export function LabChanges({ baseline, spec }: { baseline: LabSpec; spec: LabSpec }) {
  const changed = labFields.filter((k) => baseline[k] !== spec[k]);
  if (!changed.length)
    return (
      <p className="lab-muted">
        Matches the published design. You can still send notes or request additions.
      </p>
    );
  return (
    <ul className="lab-differences">
      {changed.map((k) => (
        <li key={k}>
          <strong>{labFieldLabels[k]}</strong>
          <span>
            {specValue(k, baseline[k])} <span aria-label="changed to">→</span>{' '}
            <b>{specValue(k, spec[k])}</b>
          </span>
        </li>
      ))}
    </ul>
  );
}
