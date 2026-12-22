import { z } from 'zod';

export const labTemplates = [
  {
    id: 'sliding-window',
    name: 'Sliding window',
    category: 'Windows',
    description: 'Overlapping glass sashes, with an optional security grille.',
    width: 1524,
    height: 1219,
    depth: 102,
    panels: 2,
  },
  {
    id: 'casement-window',
    name: 'Casement window',
    category: 'Windows',
    description: 'Outward-opening glazed leaves for light and ventilation.',
    width: 1200,
    height: 1200,
    depth: 75,
    panels: 2,
  },
  {
    id: 'hinged-door',
    name: 'Hinged door',
    category: 'Doors',
    description: 'A framed entrance in metal, glass or a combination.',
    width: 900,
    height: 2100,
    depth: 60,
    panels: 1,
  },
  {
    id: 'double-gate',
    name: 'Double gate',
    category: 'Gates',
    description: 'Paired swinging leaves, with a choice of infill patterns.',
    width: 3600,
    height: 2100,
    depth: 80,
    panels: 2,
  },
  {
    id: 'sliding-gate',
    name: 'Sliding gate',
    category: 'Gates',
    description: 'A sliding entrance with a configurable panel layout.',
    width: 4000,
    height: 2000,
    depth: 80,
    panels: 3,
  },
  {
    id: 'screen',
    name: 'Screen / custom panel',
    category: 'Other',
    description: 'A starting point for partitions, grilles and framed metalwork.',
    width: 1200,
    height: 1800,
    depth: 50,
    panels: 1,
  },
] as const;
export const finishes = {
  charcoal: 'Charcoal black',
  white: 'Warm white',
  bronze: 'Bronze',
  silver: 'Silver grey',
};
export const materials = { steel: 'Steel', aluminium: 'Aluminium' };
export const glazing = {
  clear: 'Clear glass',
  frosted: 'Frosted glass',
  tinted: 'Tinted glass',
  none: 'No glass',
};
export const patterns = {
  plain: 'Plain infill',
  vertical: 'Vertical bars',
  horizontal: 'Horizontal slats',
  grid: 'Square grid',
};
export const labFieldLabels = {
  width: 'Overall frame width',
  height: 'Overall frame height',
  depth: 'Frame depth',
  panels: 'Panels / leaves',
  material: 'Frame material',
  finish: 'Frame finish',
  glazing: 'Glass',
  pattern: 'Infill pattern',
  grille: 'Security grille',
  mesh: 'Insect mesh',
};
export const labFields = Object.keys(labFieldLabels) as (keyof typeof labFieldLabels)[];
export type LabField = keyof typeof labFieldLabels;
export const labSpecSchema = z
  .object({
    width: z.number().int().min(200).max(12000),
    height: z.number().int().min(200).max(6000),
    depth: z.number().int().min(20).max(500),
    panels: z.number().int().min(1).max(6),
    material: z.enum(['steel', 'aluminium']),
    finish: z.enum(['charcoal', 'white', 'bronze', 'silver']),
    glazing: z.enum(['clear', 'frosted', 'tinted', 'none']),
    pattern: z.enum(['plain', 'vertical', 'horizontal', 'grid']),
    grille: z.boolean(),
    mesh: z.boolean(),
  })
  .strict();
export type LabSpec = z.infer<typeof labSpecSchema>;
export const labRulesSchema = z
  .object({
    editable: z
      .array(z.enum(labFields as [LabField, ...LabField[]]))
      .max(10)
      .refine((v) => new Set(v).size === v.length),
    minWidth: z.number().int().min(200).max(12000),
    maxWidth: z.number().int().min(200).max(12000),
    minHeight: z.number().int().min(200).max(6000),
    maxHeight: z.number().int().min(200).max(6000),
  })
  .strict()
  .refine(
    (r) => r.minWidth <= r.maxWidth && r.minHeight <= r.maxHeight,
    'Minimum dimensions must not exceed maximum dimensions.',
  );
export const labDesignSchema = z
  .object({
    title: z.string().trim().min(1).max(120),
    brief: z.string().trim().max(3000),
    template: z.enum([
      'sliding-window',
      'casement-window',
      'hinged-door',
      'double-gate',
      'sliding-gate',
      'screen',
    ]),
    spec: labSpecSchema,
    rules: labRulesSchema,
  })
  .strict()
  .refine(
    (d) =>
      d.spec.width >= d.rules.minWidth &&
      d.spec.width <= d.rules.maxWidth &&
      d.spec.height >= d.rules.minHeight &&
      d.spec.height <= d.rules.maxHeight,
    'The baseline must fit within the client dimension limits.',
  );
export type LabDesign = z.infer<typeof labDesignSchema>;
export function newLabDesign(template: LabDesign['template'] = 'sliding-window'): LabDesign {
  const t = labTemplates.find((t) => t.id === template)!;
  const isWindow = t.category === 'Windows';
  return {
    title: t.name,
    brief: '',
    template,
    spec: {
      width: t.width,
      height: t.height,
      depth: t.depth,
      panels: t.panels,
      material: isWindow ? 'aluminium' : 'steel',
      finish: 'charcoal',
      glazing: isWindow ? 'clear' : 'none',
      pattern: isWindow ? 'plain' : 'vertical',
      grille: template === 'sliding-window',
      mesh: false,
    },
    rules: {
      editable: ['width', 'height', 'finish', 'glazing', 'pattern', 'grille', 'mesh'],
      minWidth: 300,
      maxWidth: t.category === 'Gates' ? 6000 : 3000,
      minHeight: 300,
      maxHeight: 3000,
    },
  };
}
export function specChanges(baseline: LabSpec, next: LabSpec) {
  return labFields
    .filter((k) => baseline[k] !== next[k])
    .map((field) => ({
      field,
      label: labFieldLabels[field],
      before: specValue(field, baseline[field]),
      after: specValue(field, next[field]),
    }));
}
export function specValue(field: LabField, value: LabSpec[LabField]): string {
  if (typeof value === 'boolean') return value ? 'Included' : 'Not included';
  if (['width', 'height', 'depth'].includes(field)) return `${value} mm`;
  const labels = { ...finishes, ...materials, ...glazing, ...patterns };
  return labels[value as keyof typeof labels] || String(value);
}
export function validateLabVariant(design: LabDesign, spec: LabSpec) {
  const result = labSpecSchema.safeParse(spec);
  if (!result.success) return 'Check the design dimensions and options.';
  if (
    spec.width < design.rules.minWidth ||
    spec.width > design.rules.maxWidth ||
    spec.height < design.rules.minHeight ||
    spec.height > design.rules.maxHeight
  )
    return 'Keep the dimensions within the workshop limits.';
  if (labFields.some((k) => !design.rules.editable.includes(k) && spec[k] !== design.spec[k]))
    return 'One of these options is fixed by the workshop.';
  return null;
}
export type LabRecord = {
  id: string;
  recipient_name: string;
  draft: LabDesign;
  published: LabDesign | null;
  version: number;
  revision: number;
  raw_token: string | null;
  expires_at: string | null;
  revoked_at: string | null;
  archived_at: string | null;
  internal_notes: string;
  created_at: string;
  updated_at: string;
};
export type LabSubmission = {
  id: string;
  lab_id: string;
  revision: number;
  baseline: LabDesign;
  spec: LabSpec;
  name: string;
  option_name: string;
  message: string;
  status: 'new' | 'reviewed' | 'shortlisted';
  review_note: string;
  created_at: string;
};
export type LabRevision = {
  lab_id: string;
  revision: number;
  design: LabDesign;
  created_at: string;
};
export type PublicLab = {
  id: string;
  recipient_name: string;
  design: LabDesign;
  revision: number;
  expires_at: string;
  updated_at: string;
};
export const labSubmissionSchema = z
  .object({
    requestId: z.uuid(),
    revision: z.number().int().positive(),
    spec: labSpecSchema,
    name: z.string().trim().min(1).max(80),
    optionName: z.string().trim().min(1).max(100),
    message: z.string().trim().max(3000),
    website: z.string().max(0).default(''),
  })
  .strict();
export const conceptNotice =
  'Concept preview. Final dimensions, materials, safety requirements and price must be confirmed by the workshop before fabrication.';
