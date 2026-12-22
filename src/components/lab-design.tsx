'use client';
import { Children, cloneElement, isValidElement, useId, type ReactNode } from 'react';
import {
  finishes,
  glazing,
  labFieldLabels,
  labFields,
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

export { MetalworkPreview as LabPreview } from './metalwork-preview';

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
