import 'server-only';
// Owner confirmation supplied on 22 December 2026. Methods confirmed as bank/mobile money;
// dates are three days after each dated source. No split or reference is invented.
export const completedProjects = [
  {
    id: 'kiosk',
    title: 'Kiosk fabrication',
    client: 'Hajjat Nuru',
    location: 'Matuga',
    source: 'source-002',
    reference: 'Q-ITZ-2026-015',
    quotationDate: '2026-12-14',
    quotedAmount: 3038000,
    scope:
      'Sheet plates, steel tube, roofing sheets, boards, angle line, hinges, consumables, fabrication labour and transport.',
    notes: 'Quotation specifies a 75% initial payment.',
  },
  {
    id: 'gazebo',
    title: 'Gazebo fabrication',
    client: 'Mr Geoffrey',
    location: '',
    source: 'source-003',
    reference: 'Unnumbered gazebo quotation',
    quotationDate: '',
    quotedAmount: 12058200,
    scope:
      '21 × 21 ft gazebo proposal with steel sections, base plates, fibre-glass roof, floor works, electrical work, consumables, bolts, transport and labour.',
    notes:
      'Owner confirmed the settled amount is the printed UGX 12,058,200. The original material subtotal discrepancy is retained in the source audit; no amount is silently recalculated.',
  },
  {
    id: 'namanve',
    title: 'Doors and windows package',
    client: '',
    location: 'Namanve',
    source: 'source-004',
    reference: 'Unnumbered Namanve quotation',
    quotationDate: '',
    quotedAmount: 3380000,
    scope: 'Three doors, three large windows, two bathroom windows and transport.',
    notes: 'Client name and issue date are not present in the supplied quotation.',
  },
  {
    id: 'fabrication',
    title: 'Door and window fabrication',
    client: 'Mr Geoffrey',
    location: 'Sembabule (transport destination on quotation)',
    source: 'source-005',
    reference: 'Q-ITZ-2026-010',
    quotationDate: '2026-12-12',
    quotedAmount: 10788720,
    scope:
      'Steel tubes and rails, wheels, louvres, plates, hinges, locks, consumables, fabrication labour and transport.',
    notes: 'Quotation specifies 75% initially and the balance on delivery.',
  },
  {
    id: 'storage',
    title: 'Storage compartments',
    client: 'Hajat Nuru Muwanga',
    location: 'Matuga',
    source: 'source-008',
    reference: 'Q-ITZ-2026-014',
    quotationDate: '2026-12-14',
    quotedAmount: 1373000,
    scope:
      'Steel angle and square tube, timber boards, bolts and plugs, consumables, fabrication labour and transport.',
    notes: 'Quotation specifies a 75% initial payment.',
  },
] as const;
export const completionConfirmation = {
  status: 'Completed',
  paymentStatus: 'Paid — owner confirmed',
  confirmedOn: '2026-12-22',
  confirmationSource: 'Business owner statement',
  paymentMethod: 'Bank / mobile money — allocation unavailable',
  transactionReference: null,
  completionDate: null,
  clientAcceptance: null,
} as const;
