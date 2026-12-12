import XLSX from 'xlsx-js-style';

export interface StyledSheetColumn {
  key: string;
  header: string;
  align?: 'left' | 'center' | 'right';
  isCurrency?: boolean;
  minWidth?: number;
  maxWidth?: number;
}

export interface StyledSheetOptions {
  sheetName: string;
  title: string;
  subtitle?: string;
  columns: StyledSheetColumn[];
  rows: Record<string, any>[];
  summaryRow?: Record<string, any>;
}

const BORDER_THIN = {
  top: { style: 'thin', color: { rgb: 'D1D5DB' } },
  bottom: { style: 'thin', color: { rgb: 'D1D5DB' } },
  left: { style: 'thin', color: { rgb: 'D1D5DB' } },
  right: { style: 'thin', color: { rgb: 'D1D5DB' } },
};

const BORDER_HEADER = {
  top: { style: 'thin', color: { rgb: '059669' } },
  bottom: { style: 'medium', color: { rgb: '047857' } },
  left: { style: 'thin', color: { rgb: '059669' } },
  right: { style: 'thin', color: { rgb: '059669' } },
};

const BORDER_TOTAL = {
  top: { style: 'medium', color: { rgb: '059669' } },
  bottom: { style: 'double', color: { rgb: '047857' } },
  left: { style: 'thin', color: { rgb: 'A7F3D0' } },
  right: { style: 'thin', color: { rgb: 'A7F3D0' } },
};

export function buildStyledSheet(opts: StyledSheetOptions) {
  const { title, subtitle, columns, rows, summaryRow } = opts;
  const colCount = Math.max(1, columns.length);

  const aoa: any[][] = [];
  // Row 0: Title Banner
  aoa.push([title, ...Array(colCount - 1).fill('')]);
  // Row 1: Subtitle
  const subText =
    subtitle ||
    `Diekspor pada ${new Date().toLocaleString('id-ID')} · BazaarSpace Agnia Care Idrisiyyah`;
  aoa.push([subText, ...Array(colCount - 1).fill('')]);
  // Row 2: Spacer
  aoa.push(Array(colCount).fill(''));
  // Row 3: Headers
  aoa.push(columns.map((c) => c.header));

  // Data rows
  rows.forEach((r) => {
    aoa.push(columns.map((c) => (r[c.key] !== undefined && r[c.key] !== null ? r[c.key] : '-')));
  });

  if (summaryRow) {
    aoa.push(
      columns.map((c) => (summaryRow[c.key] !== undefined ? summaryRow[c.key] : ''))
    );
  }

  const ws = XLSX.utils.aoa_to_sheet(aoa);

  // Merge Title and Subtitle rows across all columns
  ws['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: colCount - 1 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: colCount - 1 } },
  ];

  // Style Title Row
  for (let c = 0; c < colCount; c++) {
    const addr = XLSX.utils.encode_cell({ r: 0, c });
    if (ws[addr]) {
      ws[addr].s = {
        fill: { fgColor: { rgb: '0B2B24' } },
        font: { name: 'Calibri', sz: 14, bold: true, color: { rgb: 'FFFFFF' } },
        alignment: { horizontal: 'left', vertical: 'center' },
      };
    }
  }

  // Style Subtitle Row
  for (let c = 0; c < colCount; c++) {
    const addr = XLSX.utils.encode_cell({ r: 1, c });
    if (ws[addr]) {
      ws[addr].s = {
        fill: { fgColor: { rgb: 'ECFDF5' } },
        font: { name: 'Calibri', sz: 10, italic: true, color: { rgb: '065F46' } },
        alignment: { horizontal: 'left', vertical: 'center' },
        border: { bottom: { style: 'thin', color: { rgb: 'A7F3D0' } } },
      };
    }
  }

  // Style Header Row (row index 3)
  columns.forEach((col, c) => {
    const addr = XLSX.utils.encode_cell({ r: 3, c });
    if (ws[addr]) {
      ws[addr].s = {
        fill: { fgColor: { rgb: '10B981' } },
        font: { name: 'Calibri', sz: 11, bold: true, color: { rgb: 'FFFFFF' } },
        alignment: {
          horizontal: col.align || (col.isCurrency ? 'right' : 'left'),
          vertical: 'center',
          wrapText: true,
        },
        border: BORDER_HEADER,
      };
    }
  });

  // Style Data Rows
  rows.forEach((_, idx) => {
    const r = 4 + idx;
    const isEven = idx % 2 === 1;
    const bgRgb = isEven ? 'F4F7F5' : 'FFFFFF';

    columns.forEach((col, c) => {
      const addr = XLSX.utils.encode_cell({ r, c });
      if (!ws[addr]) return;
      ws[addr].s = {
        fill: { fgColor: { rgb: bgRgb } },
        font: { name: 'Calibri', sz: 10, color: { rgb: '0E1F1A' } },
        alignment: {
          horizontal: col.align || (col.isCurrency ? 'right' : 'left'),
          vertical: 'center',
          wrapText: true,
        },
        border: BORDER_THIN,
      };
      if (col.isCurrency && typeof ws[addr].v === 'number') {
        ws[addr].z = '#,##0';
      }
    });
  });

  // Style Summary Footer Row
  if (summaryRow) {
    const r = 4 + rows.length;
    columns.forEach((col, c) => {
      const addr = XLSX.utils.encode_cell({ r, c });
      if (!ws[addr]) return;
      ws[addr].s = {
        fill: { fgColor: { rgb: 'D1FAE5' } },
        font: { name: 'Calibri', sz: 11, bold: true, color: { rgb: '064E3B' } },
        alignment: {
          horizontal: col.align || (col.isCurrency ? 'right' : 'left'),
          vertical: 'center',
        },
        border: BORDER_TOTAL,
      };
      if (col.isCurrency && typeof ws[addr].v === 'number') {
        ws[addr].z = '#,##0';
      }
    });
  }

  // Auto-calculate generous column widths so headers & values never truncate
  ws['!cols'] = columns.map((col) => {
    let maxLen = col.header.length;
    for (const row of rows) {
      const raw = row[col.key];
      const str =
        col.isCurrency && typeof raw === 'number'
          ? raw.toLocaleString('id-ID')
          : String(raw ?? '');
      if (str.length > maxLen) maxLen = str.length;
    }
    if (summaryRow && summaryRow[col.key] !== undefined) {
      const sRaw = summaryRow[col.key];
      const sStr =
        col.isCurrency && typeof sRaw === 'number'
          ? sRaw.toLocaleString('id-ID')
          : String(sRaw ?? '');
      if (sStr.length > maxLen) maxLen = sStr.length;
    }
    const minW = col.minWidth ?? 6;
    const maxW = col.maxWidth ?? 48;
    return { wch: Math.max(minW, Math.min(maxLen + 4, maxW)) };
  });

  // Row heights
  const rowHeights: Array<{ hpt: number }> = [
    { hpt: 30 }, // Title
    { hpt: 20 }, // Subtitle
    { hpt: 8 },  // Spacer
    { hpt: 26 }, // Header
    ...rows.map(() => ({ hpt: 22 })),
  ];
  if (summaryRow) rowHeights.push({ hpt: 24 });
  ws['!rows'] = rowHeights;

  return ws;
}

export function exportStyledWorkbook(filename: string, sheets: StyledSheetOptions[]) {
  const wb = XLSX.utils.book_new();
  for (const s of sheets) {
    const ws = buildStyledSheet(s);
    // Sheet names max 31 chars in Excel
    const safeSheetName = s.sheetName.slice(0, 31);
    XLSX.utils.book_append_sheet(wb, ws, safeSheetName);
  }
  XLSX.writeFile(wb, filename);
}
