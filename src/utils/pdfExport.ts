import { Directory, Filesystem } from '@capacitor/filesystem';
import { getScopedCategoryLabel } from '../config/ledgerRegistry';
import { Language, Translations } from '../i18n/translations';
import { isNativeMobile } from '../platform/capacitor';
import { CustomCategory, Expense } from '../types/expense';
import { formatDateLabel, formatTaka } from './format';
import { localizeExpenseTitle } from './localizeRecordText';

export interface PdfStatementMetrics {
  income: number;
  expense: number;
  netBalance: number;
}

const PAGE_W = 1240;
const PAGE_H = 1754;
const PDF_PT_W = 595.28;
const PDF_PT_H = 841.89;
const FONT_FAMILY =
  "'Hind Siliguri', 'Noto Sans Bengali', 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif";

function base64ToUint8Array(base64: string): Uint8Array {
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

function uint8ArrayToBase64(bytes: Uint8Array): string {
  const chunk = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunk) {
    const slice = bytes.subarray(i, Math.min(i + chunk, bytes.length));
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function buildMultiPagePdfFromJpegs(
  pages: { bytes: Uint8Array; width: number; height: number }[]
): Uint8Array {
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [0];
  let bytePos = 0;

  const pushStr = (s: string) => {
    const b = encoder.encode(s);
    chunks.push(b);
    bytePos += b.length;
  };
  const pushBytes = (b: Uint8Array) => {
    chunks.push(b);
    bytePos += b.length;
  };

  pushStr('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');

  const n = pages.length;
  // Object layout:
  // 1 = Catalog, 2 = Pages
  // For page i (0..n-1):
  // pageObjId = 3 + i * 3
  // contentObjId = 3 + i * 3 + 1
  // imageObjId = 3 + i * 3 + 2
  const pageIds = pages.map((_, i) => 3 + i * 3);

  offsets[1] = bytePos;
  pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  offsets[2] = bytePos;
  pushStr(
    `2 0 obj\n<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${n} >>\nendobj\n`
  );

  for (let i = 0; i < n; i++) {
    const pageId = 3 + i * 3;
    const contentId = pageId + 1;
    const imageId = pageId + 2;
    const { bytes, width, height } = pages[i];

    offsets[pageId] = bytePos;
    pushStr(
      `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PDF_PT_W.toFixed(2)} ${PDF_PT_H.toFixed(2)}] /Resources << /XObject << /Im${i} ${imageId} 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`
    );

    const streamCmd = `q\n${PDF_PT_W.toFixed(2)} 0 0 ${PDF_PT_H.toFixed(2)} 0 0 cm\n/Im${i} Do\nQ\n`;
    offsets[contentId] = bytePos;
    pushStr(
      `${contentId} 0 obj\n<< /Length ${streamCmd.length} >>\nstream\n${streamCmd}endstream\nendobj\n`
    );

    offsets[imageId] = bytePos;
    pushStr(
      `${imageId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${bytes.length} >>\nstream\n`
    );
    pushBytes(bytes);
    pushStr('\nendstream\nendobj\n');
  }

  const xrefOffset = bytePos;
  const totalObjs = 3 + n * 3;
  pushStr(`xref\n0 ${totalObjs}\n`);
  pushStr('0000000000 65535 f \n');
  for (let id = 1; id < totalObjs; id++) {
    const off = String(offsets[id] ?? 0).padStart(10, '0');
    pushStr(`${off} 00000 n \n`);
  }
  pushStr(`trailer\n<< /Size ${totalObjs} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`);

  const merged = new Uint8Array(bytePos);
  let cursor = 0;
  for (const part of chunks) {
    merged.set(part, cursor);
    cursor += part.length;
  }
  return merged;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function clipText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let truncated = text;
  while (truncated.length > 1 && ctx.measureText(`${truncated}…`).width > maxWidth) {
    truncated = truncated.slice(0, -1);
  }
  return `${truncated}…`;
}

export async function exportMonthlyStatementPdf(params: {
  expenses: Expense[];
  cycleLabel: string;
  scopeLabel: string;
  metrics: PdfStatementMetrics;
  budgetLimit: number;
  lang: Language;
  t: Translations;
  monthKey: string;
  customCategories?: CustomCategory[];
}): Promise<{ location: 'documents' | 'data' | 'download'; path: string }> {
  const {
    expenses,
    cycleLabel,
    scopeLabel,
    metrics,
    budgetLimit,
    lang,
    t,
    monthKey,
    customCategories = [],
  } = params;

  const customMap = new Map(customCategories.map((c) => [c.id, c]));
  const pages: { bytes: Uint8Array; width: number; height: number }[] = [];
  const margin = 64;
  const contentW = PAGE_W - margin * 2;

  const renderPageToJpeg = (drawFn: (ctx: CanvasRenderingContext2D) => void) => {
    const canvas = document.createElement('canvas');
    canvas.width = PAGE_W;
    canvas.height = PAGE_H;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('CANVAS_UNAVAILABLE');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, PAGE_W, PAGE_H);
    drawFn(ctx);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    const b64 = dataUrl.split(',')[1] ?? '';
    return {
      bytes: base64ToUint8Array(b64),
      width: PAGE_W,
      height: PAGE_H,
    };
  };

  const rowsPerFirstPage = 16;
  const rowsPerNextPage = 24;
  const chunks: Expense[][] = [];
  if (expenses.length === 0) {
    chunks.push([]);
  } else {
    chunks.push(expenses.slice(0, rowsPerFirstPage));
    let idx = rowsPerFirstPage;
    while (idx < expenses.length) {
      chunks.push(expenses.slice(idx, idx + rowsPerNextPage));
      idx += rowsPerNextPage;
    }
  }

  const totalPages = chunks.length;

  chunks.forEach((rows, pageIdx) => {
    const isFirst = pageIdx === 0;
    const jpeg = renderPageToJpeg((ctx) => {
      let y = 64;

      if (isFirst) {
        // Executive Indigo Header Banner
        const grad = ctx.createLinearGradient(margin, y, margin + contentW, y + 140);
        grad.addColorStop(0, '#3B50E8');
        grad.addColorStop(1, '#4F46E5');
        ctx.fillStyle = grad;
        drawRoundedRect(ctx, margin, y, contentW, 136, 22);
        ctx.fill();

        ctx.fillStyle = '#FFFFFF';
        ctx.font = `700 34px ${FONT_FAMILY}`;
        ctx.fillText(t.brand, margin + 32, y + 54);

        ctx.font = `500 20px ${FONT_FAMILY}`;
        ctx.fillStyle = 'rgba(255,255,255,0.88)';
        const subtitle =
          lang === 'bn'
            ? `মাসিক আর্থিক বিবরণী · ${cycleLabel} (${scopeLabel})`
            : `Monthly Financial Statement · ${cycleLabel} (${scopeLabel})`;
        ctx.fillText(subtitle, margin + 32, y + 92);

        ctx.textAlign = 'right';
        ctx.font = `600 18px ${FONT_FAMILY}`;
        ctx.fillText(
          `${lang === 'bn' ? 'তারিখ:' : 'Generated:'} ${formatDateLabel(new Date().toISOString().slice(0, 10), lang)}`,
          margin + contentW - 32,
          y + 54
        );
        ctx.fillText(
          `${lang === 'bn' ? 'মোট লেনদেন:' : 'Transactions:'} ${expenses.length}`,
          margin + contentW - 32,
          y + 92
        );
        ctx.textAlign = 'left';

        y += 164;

        // 4 KPI Summary Cards
        const cardGap = 18;
        const cardW = (contentW - cardGap * 3) / 4;
        const cardH = 108;
        const kpis = [
          {
            label: lang === 'bn' ? 'মোট আয়' : 'Total Income',
            val: formatTaka(metrics.income, lang),
            accent: '#059669',
            bg: '#ECFDF5',
          },
          {
            label: lang === 'bn' ? 'মোট খরচ' : 'Total Expense',
            val: formatTaka(metrics.expense, lang),
            accent: '#DC2626',
            bg: '#FEF2F2',
          },
          {
            label: lang === 'bn' ? 'নিট ব্যালেন্স' : 'Net Balance',
            val: formatTaka(metrics.netBalance, lang),
            accent: metrics.netBalance >= 0 ? '#2563EB' : '#DC2626',
            bg: '#EFF6FF',
          },
          {
            label: lang === 'bn' ? 'মাসিক বাজেট' : 'Monthly Budget',
            val: budgetLimit > 0 ? formatTaka(budgetLimit, lang) : '—',
            accent: '#4F46E5',
            bg: '#EEF2FF',
          },
        ];

        kpis.forEach((kpi, i) => {
          const cx = margin + i * (cardW + cardGap);
          ctx.fillStyle = kpi.bg;
          drawRoundedRect(ctx, cx, y, cardW, cardH, 16);
          ctx.fill();

          ctx.strokeStyle = 'rgba(15, 23, 42, 0.08)';
          ctx.lineWidth = 1.5;
          drawRoundedRect(ctx, cx, y, cardW, cardH, 16);
          ctx.stroke();

          ctx.fillStyle = '#475569';
          ctx.font = `600 17px ${FONT_FAMILY}`;
          ctx.fillText(kpi.label, cx + 18, y + 36);

          ctx.fillStyle = kpi.accent;
          ctx.font = `700 26px ${FONT_FAMILY}`;
          ctx.fillText(clipText(ctx, kpi.val, cardW - 36), cx + 18, y + 78);
        });

        y += cardH + 34;
      } else {
        ctx.fillStyle = '#0F172A';
        ctx.font = `700 22px ${FONT_FAMILY}`;
        ctx.fillText(`${t.brand} · ${cycleLabel} (${scopeLabel})`, margin, y + 24);
        y += 52;
      }

      // Table Header
      const colDateW = 148;
      const colTitleW = 350;
      const colCatW = 240;
      const colWalletW = 175;
      const colAmtW = contentW - colDateW - colTitleW - colCatW - colWalletW;

      ctx.fillStyle = '#F1F5F9';
      drawRoundedRect(ctx, margin, y, contentW, 48, 10);
      ctx.fill();

      ctx.fillStyle = '#334155';
      ctx.font = `700 17px ${FONT_FAMILY}`;
      ctx.fillText(lang === 'bn' ? 'তারিখ' : 'Date', margin + 16, y + 30);
      ctx.fillText(lang === 'bn' ? 'বিবরণ' : 'Title', margin + colDateW + 10, y + 30);
      ctx.fillText(lang === 'bn' ? 'ক্যাটাগরি' : 'Category', margin + colDateW + colTitleW + 10, y + 30);
      ctx.fillText(lang === 'bn' ? 'ওয়ালেট' : 'Wallet', margin + colDateW + colTitleW + colCatW + 10, y + 30);
      ctx.textAlign = 'right';
      ctx.fillText(lang === 'bn' ? 'পরিমাণ' : 'Amount', margin + contentW - 16, y + 30);
      ctx.textAlign = 'left';

      y += 56;

      if (rows.length === 0) {
        ctx.fillStyle = '#64748B';
        ctx.font = `500 22px ${FONT_FAMILY}`;
        ctx.textAlign = 'center';
        ctx.fillText(t.ledger.emptyAllTitle, margin + contentW / 2, y + 90);
        ctx.textAlign = 'left';
      } else {
        const rowH = 54;
        rows.forEach((exp, idx) => {
          if (idx % 2 === 1) {
            ctx.fillStyle = '#F8FAFC';
            ctx.fillRect(margin, y, contentW, rowH);
          }

          ctx.fillStyle = '#475569';
          ctx.font = `500 16px ${FONT_FAMILY}`;
          ctx.fillText(
            clipText(ctx, formatDateLabel(exp.expenseDate, lang), colDateW - 20),
            margin + 16,
            y + 34
          );

          const displayTitle = localizeExpenseTitle(
            exp,
            lang,
            t,
            customCategories
          );
          ctx.fillStyle = '#0F172A';
          ctx.font = `600 17px ${FONT_FAMILY}`;
          ctx.fillText(clipText(ctx, displayTitle, colTitleW - 20), margin + colDateW + 10, y + 34);

          const catLabel =
            (exp.customCategoryId ? customMap.get(exp.customCategoryId)?.name : undefined) ||
            exp.customCategoryName ||
            getScopedCategoryLabel(exp.category, exp.accountScope, lang, t.categories);

          ctx.fillStyle = '#475569';
          ctx.font = `500 16px ${FONT_FAMILY}`;
          ctx.fillText(
            clipText(ctx, catLabel, colCatW - 20),
            margin + colDateW + colTitleW + 10,
            y + 34
          );

          const walletLabel =
            (exp.type === 'transfer' || exp.type === 'allowance') && exp.toPaymentMethod
              ? `${t.paymentMethods[exp.paymentMethod]} → ${t.paymentMethods[exp.toPaymentMethod]}`
              : t.paymentMethods[exp.paymentMethod];

          ctx.fillText(
            clipText(ctx, walletLabel, colWalletW - 16),
            margin + colDateW + colTitleW + colCatW + 10,
            y + 34
          );

          ctx.textAlign = 'right';
          ctx.font = `700 18px ${FONT_FAMILY}`;
          ctx.fillStyle =
            exp.type === 'income'
              ? '#059669'
              : exp.type === 'transfer' || exp.type === 'allowance'
                ? '#3B50E8'
                : '#DC2626';
          ctx.fillText(
            clipText(ctx, formatTaka(exp.amount, lang, true, exp.type), colAmtW - 12),
            margin + contentW - 16,
            y + 34
          );
          ctx.textAlign = 'left';

          ctx.strokeStyle = '#E2E8F0';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(margin, y + rowH);
          ctx.lineTo(margin + contentW, y + rowH);
          ctx.stroke();

          y += rowH;
        });
      }

      // Footer
      ctx.fillStyle = '#94A3B8';
      ctx.font = `500 16px ${FONT_FAMILY}`;
      ctx.fillText(t.brand, margin, PAGE_H - 44);
      ctx.textAlign = 'right';
      ctx.fillText(
        lang === 'bn'
          ? `পৃষ্ঠা ${pageIdx + 1} / ${totalPages}`
          : `Page ${pageIdx + 1} of ${totalPages}`,
        margin + contentW,
        PAGE_H - 44
      );
      ctx.textAlign = 'left';
    });

    pages.push(jpeg);
  });

  const pdfBytes = buildMultiPagePdfFromJpegs(pages);
  const safeMonth = monthKey.replace(/[^a-zA-Z0-9_-]/g, '');
  const fileName = `hishabkhata-statement-${safeMonth || 'all'}.pdf`;

  if (isNativeMobile()) {
    const base64 = uint8ArrayToBase64(pdfBytes);
    try {
      const perm = await Filesystem.checkPermissions();
      if (perm.publicStorage !== 'granted') {
        await Filesystem.requestPermissions().catch(() => {});
      }
      const res = await Filesystem.writeFile({
        path: `HishabKhata/${fileName}`,
        data: base64,
        directory: Directory.Documents,
        recursive: true,
      });
      return { location: 'documents', path: res.uri || `Documents/HishabKhata/${fileName}` };
    } catch {
      const res = await Filesystem.writeFile({
        path: fileName,
        data: base64,
        directory: Directory.Data,
      });
      return { location: 'data', path: res.uri || fileName };
    }
  }

  const blobBuffer = pdfBytes.buffer.slice(
    pdfBytes.byteOffset,
    pdfBytes.byteOffset + pdfBytes.byteLength
  ) as ArrayBuffer;
  const blob = new Blob([blobBuffer], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  return { location: 'download', path: fileName };
}
