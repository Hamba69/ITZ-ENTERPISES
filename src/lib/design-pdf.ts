import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  conceptNotice,
  labFields,
  labFieldLabels,
  specValue,
  type LabDesign,
  type LabSpec,
} from './client-lab';
import { buildMetalwork, metalworkViews, projectMetalwork } from './metalwork-geometry';

export function createDesignPdf(design: LabDesign, spec: LabSpec, opening: number) {
  const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'landscape' });
  const model = buildMetalwork(spec, design.template, opening);
  const clean = (s: string) => s.replace(/[–—]/g, '-').replaceAll('×', 'x').replaceAll('’', "'");
  let first = true;
  for (const [name, view] of Object.entries(metalworkViews)) {
    if (!first) pdf.addPage();
    first = false;
    pdf.setFillColor(10, 77, 140);
    pdf.rect(0, 0, 297, 4, 'F');
    pdf.setFontSize(18);
    pdf.setTextColor(10, 77, 140);
    pdf.text(pdf.splitTextToSize(clean(design.title), 265).slice(0, 2), 14, 17);
    pdf.setFontSize(10);
    pdf.setTextColor(60, 75, 90);
    pdf.text(
      `${name === '3d' ? '3D concept' : name.toUpperCase() + ' VIEW'} / Current concept option / Opening ${model.opening}% / All dimensions in mm`,
      14,
      34,
    );
    const projection = projectMetalwork(model, view, 840, 420),
      scale = 0.3;
    for (const face of projection.polygons) {
      const colour = face.fill.match(/\w\w/g)!.map((v) => parseInt(v, 16));
      pdf.setFillColor(colour[0], colour[1], colour[2]);
      pdf.setDrawColor(75, 90, 100);
      pdf.setLineWidth(0.08);
      const [first, ...rest] = face.points;
      let prev = first;
      const lines = rest.map((point) => {
        const delta = [(point[0] - prev[0]) * scale, (point[1] - prev[1]) * scale];
        prev = point;
        return delta;
      });
      pdf.lines(lines, 22 + first[0] * scale, 40 + first[1] * scale, [1, 1], 'FD', true);
    }
    pdf.setFontSize(11);
    pdf.text(
      `Overall frame: ${spec.width} x ${spec.height} x ${spec.depth} mm / ${spec.material} / ${spec.finish}`,
      14,
      179,
    );
    pdf.setFontSize(9);
    pdf.text(pdf.splitTextToSize(conceptNotice, 265), 14, 190);
  }
  pdf.addPage();
  pdf.setFontSize(18);
  pdf.text('Design specification / Current concept option', 14, 20);
  autoTable(pdf, {
    startY: 30,
    margin: 14,
    head: [['Specification', 'Value']],
    body: labFields.map((f) => [labFieldLabels[f], specValue(f, spec[f])]),
    headStyles: { fillColor: [10, 77, 140] },
    styles: { fontSize: 10 },
  });
  if (design.brief) {
    pdf.addPage();
    pdf.setFontSize(18);
    pdf.text('Client brief', 14, 20);
    autoTable(pdf, {
      startY: 30,
      margin: 14,
      head: [['Brief']],
      body: [[clean(design.brief)]],
      styles: { fontSize: 10 },
    });
  }
  return pdf;
}
