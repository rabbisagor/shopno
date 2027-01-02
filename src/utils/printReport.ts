import type { Product, Supplier } from '../types';
import { formatTaka, toBnNumber } from './bn';

function escapeHtml(raw: string | undefined | null): string {
  if (!raw) return '';
  return String(raw)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getSafeImgSrc(src?: string): string {
  if (!src) return '';
  const trimmed = src.trim();
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('data:image/') ||
    trimmed.startsWith('/')
  ) {
    return escapeHtml(trimmed);
  }
  return '';
}

function getPrintExpiryInfo(expiryDate?: string): {
  label: string;
  color: string;
  bg: string;
  isAlert: boolean;
} {
  if (!expiryDate) {
    return { label: '—', color: '#737373', bg: 'transparent', isAlert: false };
  }
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(`${expiryDate}T00:00:00`);
  if (Number.isNaN(target.getTime())) {
    return { label: escapeHtml(expiryDate), color: '#525252', bg: 'transparent', isAlert: false };
  }
  const diffDays = Math.ceil((target.getTime() - today.getTime()) / 86400000);
  if (diffDays < 0) {
    return {
      label: `মেয়াদোত্তীর্ণ (${toBnNumber(expiryDate)})`,
      color: '#B80012',
      bg: '#FEF2F2',
      isAlert: true,
    };
  }
  if (diffDays <= 30) {
    return {
      label: `${toBnNumber(diffDays)} দিন বাকি (${toBnNumber(expiryDate)})`,
      color: '#92400E',
      bg: '#FFFBEB',
      isAlert: true,
    };
  }
  return {
    label: toBnNumber(expiryDate),
    color: '#404040',
    bg: 'transparent',
    isAlert: false,
  };
}

function formatPrintDateTime(date = new Date()): string {
  try {
    return date.toLocaleString('bn-BD', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return date.toISOString().slice(0, 16).replace('T', ' ');
  }
}

function formatPrintDate(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return escapeHtml(iso);
  try {
    return d.toLocaleDateString('bn-BD', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  } catch {
    return toBnNumber(iso.slice(0, 10));
  }
}

const PRINT_FRAME_ID = 'shopno-a4-print-frame';

const BASE_CSS = `
  @page {
    size: A4 portrait;
    margin: 10mm;
  }
  * {
    box-sizing: border-box;
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }
  body {
    margin: 0;
    padding: 0;
    font-family: "Noto Sans Bengali", "Hind Siliguri", "SolaimanLipi", "Segoe UI", Arial, sans-serif;
    color: #171717;
    background: #ffffff;
    font-size: 11px;
    line-height: 1.4;
  }
  .doc-header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
    padding-bottom: 10px;
    margin-bottom: 12px;
    border-bottom: 2px solid #DC0015;
  }
  .brand-title {
    margin: 0;
    font-size: 20px;
    font-weight: 700;
    color: #DC0015;
    letter-spacing: -0.01em;
  }
  .report-title {
    margin: 2px 0 0;
    font-size: 13px;
    font-weight: 600;
    color: #171717;
  }
  .report-sub {
    margin: 2px 0 0;
    font-size: 10px;
    color: #525252;
  }
  .meta-right {
    text-align: right;
    font-size: 10px;
    color: #525252;
    white-space: nowrap;
  }
  .kpi-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 8px;
    margin-bottom: 12px;
  }
  .kpi-grid-2 {
    grid-template-columns: repeat(2, 1fr);
  }
  .kpi-card {
    border: 1px solid #E5E5E5;
    border-radius: 6px;
    padding: 7px 10px;
    background: #FAFAFA;
  }
  .kpi-label {
    font-size: 9.5px;
    color: #525252;
  }
  .kpi-value {
    margin-top: 2px;
    font-size: 14px;
    font-weight: 700;
    color: #171717;
    font-variant-numeric: tabular-nums;
  }
  .kpi-red { color: #DC0015; }
  .kpi-amber { color: #B45309; }
  .kpi-green { color: #047857; }
  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 10px;
  }
  thead {
    display: table-header-group;
  }
  tfoot {
    display: table-footer-group;
  }
  th {
    background: #F5F5F5;
    color: #262626;
    font-weight: 700;
    text-align: left;
    padding: 6px 6px;
    border: 1px solid #D4D4D4;
    white-space: nowrap;
  }
  td {
    padding: 5px 6px;
    border: 1px solid #E5E5E5;
    vertical-align: middle;
  }
  tr {
    break-inside: avoid;
    page-break-inside: avoid;
  }
  tbody tr:nth-child(even) {
    background: #FCFCFC;
  }
  .text-right { text-align: right; }
  .text-center { text-align: center; }
  .num { font-variant-numeric: tabular-nums; white-space: nowrap; }
  .thumb {
    width: 34px;
    height: 34px;
    object-fit: contain;
    border-radius: 4px;
    border: 1px solid #E5E5E5;
    background: #FFFFFF;
    display: block;
    margin: 0 auto;
  }
  .thumb-empty {
    width: 34px;
    height: 34px;
    border-radius: 4px;
    border: 1px dashed #D4D4D4;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #A3A3A3;
    font-size: 9px;
    margin: 0 auto;
  }
  .prod-name {
    font-weight: 600;
    color: #171717;
    line-height: 1.3;
  }
  .prod-brand {
    font-size: 9px;
    color: #525252;
    margin-top: 1px;
  }
  .badge {
    display: inline-block;
    padding: 2px 5px;
    border-radius: 4px;
    font-size: 9px;
    font-weight: 600;
  }
  .stock-low {
    color: #DC0015;
    font-weight: 700;
  }
  .total-row td {
    background: #F5F5F5 !important;
    font-weight: 700;
    border-top: 2px solid #A3A3A3;
    padding: 7px 6px;
  }
  .doc-footer {
    margin-top: 14px;
    padding-top: 8px;
    border-top: 1px solid #E5E5E5;
    display: flex;
    justify-content: space-between;
    font-size: 9.5px;
    color: #737373;
  }
  .single-card {
    border: 1px solid #D4D4D4;
    border-radius: 10px;
    padding: 18px 20px;
    background: #FFFFFF;
    margin-top: 12px;
  }
  .single-top {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 16px;
    padding-bottom: 12px;
    border-bottom: 1px solid #E5E5E5;
  }
  .single-company {
    margin: 0;
    font-size: 18px;
    font-weight: 700;
    color: #171717;
  }
  .single-rep {
    margin: 3px 0 0;
    font-size: 12px;
    color: #525252;
  }
  .due-box {
    text-align: right;
    padding: 8px 12px;
    border-radius: 8px;
    border: 1px solid #E5E5E5;
    background: #FAFAFA;
    min-width: 140px;
  }
  .detail-table {
    margin-top: 14px;
    width: 100%;
    border-collapse: collapse;
    font-size: 11.5px;
  }
  .detail-table th {
    width: 34%;
    background: #FAFAFA;
    padding: 9px 12px;
    font-size: 11px;
  }
  .detail-table td {
    padding: 9px 12px;
    color: #171717;
  }
  .sig-row {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 48px;
    margin-top: 56px;
    padding: 0 12px;
  }
  .sig-box {
    border-top: 1px solid #737373;
    padding-top: 6px;
    text-align: center;
    font-size: 10.5px;
    color: #404040;
  }
`;

function waitForImages(doc: Document, timeoutMs: number): Promise<void> {
  const imgs = Array.from(doc.querySelectorAll('img'));
  if (imgs.length === 0) return Promise.resolve();

  const pending = imgs.filter((img) => !img.complete);
  if (pending.length === 0) return Promise.resolve();

  return new Promise((resolve) => {
    let remaining = pending.length;
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve();
    };
    const onOne = () => {
      remaining -= 1;
      if (remaining <= 0) done();
    };
    const timer = window.setTimeout(done, timeoutMs);
    for (const img of pending) {
      img.addEventListener('load', onOne, { once: true });
      img.addEventListener('error', onOne, { once: true });
    }
  });
}

async function openPrintFrame(html: string, waitMs = 6000): Promise<void> {
  const existing = document.getElementById(PRINT_FRAME_ID);
  if (existing) existing.remove();

  const iframe = document.createElement('iframe');
  iframe.id = PRINT_FRAME_ID;
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.position = 'fixed';
  iframe.style.left = '-9999px';
  iframe.style.top = '0';
  iframe.style.width = '210mm';
  iframe.style.height = '297mm';
  iframe.style.border = '0';
  iframe.style.opacity = '0';
  iframe.style.pointerEvents = 'none';
  document.body.appendChild(iframe);

  await new Promise<void>((resolve) => {
    iframe.onload = () => resolve();
    iframe.srcdoc = html;
  });

  const win = iframe.contentWindow;
  const doc = iframe.contentDocument;
  if (!win || !doc) return;

  if (document.fonts && doc.fonts) {
    try {
      await Promise.race([
        doc.fonts.ready,
        new Promise<void>((r) => window.setTimeout(r, 1500)),
      ]);
    } catch {
      // ignore font wait errors
    }
  }

  await waitForImages(doc, waitMs);

  win.focus();
  win.print();
}

export async function printProductsReport(
  products: Product[],
  options: { title: string; subtitle?: string; includeImages: boolean }
): Promise<void> {
  const totalUnits = products.reduce((sum, p) => sum + p.stock, 0);
  const totalValue = products.reduce((sum, p) => sum + p.price * p.stock, 0);
  const expiringCount = products.filter((p) => getPrintExpiryInfo(p.expiryDate).isAlert).length;

  const rowsHtml = products
    .map((p, idx) => {
      const exp = getPrintExpiryInfo(p.expiryDate);
      const safeSrc = options.includeImages ? getSafeImgSrc(p.image) : '';
      const rowValue = p.price * p.stock;
      const imgCell = options.includeImages
        ? `<td class="text-center" style="width:44px;">${
            safeSrc
              ? `<img class="thumb" src="${safeSrc}" alt="" referrerpolicy="no-referrer" loading="eager" decoding="sync" />`
              : `<div class="thumb-empty">—</div>`
          }</td>`
        : '';

      return `
        <tr>
          <td class="text-center num" style="width:30px;">${toBnNumber(idx + 1)}</td>
          ${imgCell}
          <td>
            <div class="prod-name">${escapeHtml(p.name)}</div>
            ${p.brand ? `<div class="prod-brand">${escapeHtml(p.brand)}</div>` : ''}
          </td>
          <td class="num">${escapeHtml(p.code)}</td>
          <td>${escapeHtml(p.category)}</td>
          <td class="num">
            ${
              exp.bg !== 'transparent'
                ? `<span class="badge" style="color:${exp.color};background:${exp.bg};">${exp.label}</span>`
                : `<span style="color:${exp.color};">${exp.label}</span>`
            }
          </td>
          <td class="text-right num">${escapeHtml(formatTaka(p.price))}<div class="prod-brand">/ ${escapeHtml(p.unit)}</div></td>
          <td class="text-center num ${p.stock <= 5 ? 'stock-low' : ''}">${toBnNumber(p.stock)}</td>
          <td class="text-right num">${escapeHtml(formatTaka(rowValue))}</td>
        </tr>
      `;
    })
    .join('');

  const html = `<!doctype html>
<html lang="bn">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(options.title)} — স্বপ্ন সুপার শপ</title>
  <style>${BASE_CSS}</style>
</head>
<body>
  <header class="doc-header">
    <div>
      <h1 class="brand-title">স্বপ্ন সুপার শপ</h1>
      <div class="report-title">${escapeHtml(options.title)}</div>
      ${options.subtitle ? `<div class="report-sub">${escapeHtml(options.subtitle)}</div>` : ''}
    </div>
    <div class="meta-right">
      <div><strong>প্রিন্ট তারিখ:</strong> ${escapeHtml(formatPrintDateTime())}</div>
      <div><strong>মোট তালিকা:</strong> ${toBnNumber(products.length)}টি পণ্য</div>
    </div>
  </header>

  <section class="kpi-grid">
    <div class="kpi-card">
      <div class="kpi-label">মোট পণ্য</div>
      <div class="kpi-value">${toBnNumber(products.length)}</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">মোট স্টক সংখ্যা</div>
      <div class="kpi-value">${toBnNumber(totalUnits)}</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">এক্সপায়ারি সতর্কতা</div>
      <div class="kpi-value kpi-amber">${toBnNumber(expiringCount)}</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">মোট স্টক মূল্য</div>
      <div class="kpi-value">${escapeHtml(formatTaka(totalValue))}</div>
    </div>
  </section>

  <table>
    <thead>
      <tr>
        <th class="text-center" style="width:30px;">#</th>
        ${options.includeImages ? '<th class="text-center" style="width:44px;">ছবি</th>' : ''}
        <th>পণ্য ও ব্র্যান্ড</th>
        <th>বারকোড</th>
        <th>ক্যাটাগরি</th>
        <th>এক্সপায়ারি</th>
        <th class="text-right">দাম</th>
        <th class="text-center">স্টক</th>
        <th class="text-right">স্টক মূল্য</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
    <tfoot>
      <tr class="total-row">
        <td colspan="${options.includeImages ? 7 : 6}" class="text-right">মোট</td>
        <td class="text-center num">${toBnNumber(totalUnits)}</td>
        <td class="text-right num">${escapeHtml(formatTaka(totalValue))}</td>
      </tr>
    </tfoot>
  </table>

  <footer class="doc-footer">
    <span>© ২০২৭ স্বপ্ন সুপার শপ</span>
    <span>স্টক ও এক্সপায়ারি প্রতিবেদন</span>
  </footer>
</body>
</html>`;

  const waitTime = options.includeImages
    ? Math.min(9000, Math.max(3000, products.length * 8))
    : 500;
  await openPrintFrame(html, waitTime);
}

export async function printSuppliersReport(
  suppliers: Supplier[],
  options?: { single?: boolean; title?: string }
): Promise<void> {
  if (options?.single && suppliers.length === 1) {
    const s = suppliers[0];
    const hasDue = s.dueAmount > 0;
    const html = `<!doctype html>
<html lang="bn">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(s.company)} — সরবরাহকারী তথ্য</title>
  <style>${BASE_CSS}</style>
</head>
<body>
  <header class="doc-header">
    <div>
      <h1 class="brand-title">স্বপ্ন সুপার শপ</h1>
      <div class="report-title">সরবরাহকারী তথ্য বিবরণী</div>
      <div class="report-sub">একক সরবরাহকারী প্রোফাইল ও বকেয়া হিসাব</div>
    </div>
    <div class="meta-right">
      <div><strong>প্রিন্ট তারিখ:</strong> ${escapeHtml(formatPrintDateTime())}</div>
      <div><strong>রেকর্ড তারিখ:</strong> ${escapeHtml(formatPrintDate(s.createdAt))}</div>
    </div>
  </header>

  <div class="single-card">
    <div class="single-top">
      <div>
        <h2 class="single-company">${escapeHtml(s.company)}</h2>
        <div class="single-rep">প্রতিনিধি: ${escapeHtml(s.name)}</div>
      </div>
      <div class="due-box">
        <div class="kpi-label">বকেয়া স্থিতি</div>
        <div class="kpi-value ${hasDue ? 'kpi-red' : 'kpi-green'}">
          ${hasDue ? escapeHtml(formatTaka(s.dueAmount)) : 'পরিশোধিত'}
        </div>
      </div>
    </div>

    <table class="detail-table">
      <tbody>
        <tr>
          <th>কোম্পানির নাম</th>
          <td><strong>${escapeHtml(s.company)}</strong></td>
        </tr>
        <tr>
          <th>প্রতিনিধির নাম</th>
          <td>${escapeHtml(s.name)}</td>
        </tr>
        <tr>
          <th>ফোন নম্বর</th>
          <td class="num">${escapeHtml(s.phone)}</td>
        </tr>
        <tr>
          <th>ঠিকানা</th>
          <td>${escapeHtml(s.address || '—')}</td>
        </tr>
        <tr>
          <th>সরবরাহকৃত পণ্য</th>
          <td>${escapeHtml(s.productsNote || '—')}</td>
        </tr>
        <tr>
          <th>মোট বকেয়া</th>
          <td class="num" style="font-weight:700;color:${hasDue ? '#DC0015' : '#047857'};">
            ${hasDue ? escapeHtml(formatTaka(s.dueAmount)) : '০ টাকা (পরিশোধিত)'}
          </td>
        </tr>
        <tr>
          <th>তালিকাভুক্তির তারিখ</th>
          <td>${escapeHtml(formatPrintDate(s.createdAt))}</td>
        </tr>
      </tbody>
    </table>

    <div class="sig-row">
      <div class="sig-box">সরবরাহকারীর স্বাক্ষর</div>
      <div class="sig-box">কর্তৃপক্ষের স্বাক্ষর</div>
    </div>
  </div>

  <footer class="doc-footer">
    <span>© ২০২৭ স্বপ্ন সুপার শপ</span>
    <span>সরবরাহকারী রেকর্ড</span>
  </footer>
</body>
</html>`;
    await openPrintFrame(html, 500);
    return;
  }

  const totalDue = suppliers.reduce((sum, s) => sum + (s.dueAmount || 0), 0);
  const dueCount = suppliers.filter((s) => s.dueAmount > 0).length;

  const rowsHtml = suppliers
    .map(
      (s, idx) => `
      <tr>
        <td class="text-center num" style="width:30px;">${toBnNumber(idx + 1)}</td>
        <td>
          <div class="prod-name">${escapeHtml(s.company)}</div>
          <div class="prod-brand">তারিখ: ${escapeHtml(formatPrintDate(s.createdAt))}</div>
        </td>
        <td>${escapeHtml(s.name)}</td>
        <td class="num">${escapeHtml(s.phone)}</td>
        <td>${escapeHtml(s.address || '—')}</td>
        <td>${escapeHtml(s.productsNote || '—')}</td>
        <td class="text-right num" style="font-weight:700;color:${s.dueAmount > 0 ? '#DC0015' : '#047857'};">
          ${s.dueAmount > 0 ? escapeHtml(formatTaka(s.dueAmount)) : 'পরিশোধিত'}
        </td>
      </tr>
    `
    )
    .join('');

  const title = options?.title || 'সকল সরবরাহকারীর তালিকা';
  const html = `<!doctype html>
<html lang="bn">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(title)} — স্বপ্ন সুপার শপ</title>
  <style>${BASE_CSS}</style>
</head>
<body>
  <header class="doc-header">
    <div>
      <h1 class="brand-title">স্বপ্ন সুপার শপ</h1>
      <div class="report-title">${escapeHtml(title)}</div>
      <div class="report-sub">সরবরাহকারীর যোগাযোগ, পণ্য ও বকেয়া বিবরণী</div>
    </div>
    <div class="meta-right">
      <div><strong>প্রিন্ট তারিখ:</strong> ${escapeHtml(formatPrintDateTime())}</div>
      <div><strong>মোট সরবরাহকারী:</strong> ${toBnNumber(suppliers.length)} জন</div>
    </div>
  </header>

  <section class="kpi-grid kpi-grid-2">
    <div class="kpi-card">
      <div class="kpi-label">মোট সরবরাহকারী</div>
      <div class="kpi-value">${toBnNumber(suppliers.length)} <span style="font-size:10px;font-weight:400;color:#525252;">(${toBnNumber(dueCount)} জনের বকেয়া আছে)</span></div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">মোট বকেয়া</div>
      <div class="kpi-value kpi-red">${escapeHtml(formatTaka(totalDue))}</div>
    </div>
  </section>

  <table>
    <thead>
      <tr>
        <th class="text-center" style="width:30px;">#</th>
        <th>কোম্পানি</th>
        <th>প্রতিনিধি</th>
        <th>ফোন</th>
        <th>ঠিকানা</th>
        <th>সরবরাহকৃত পণ্য</th>
        <th class="text-right">বকেয়া</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
    <tfoot>
      <tr class="total-row">
        <td colspan="6" class="text-right">মোট বকেয়া</td>
        <td class="text-right num kpi-red">${escapeHtml(formatTaka(totalDue))}</td>
      </tr>
    </tfoot>
  </table>

  <footer class="doc-footer">
    <span>© ২০২৭ স্বপ্ন সুপার শপ</span>
    <span>সরবরাহকারী প্রতিবেদন</span>
  </footer>
</body>
</html>`;

  await openPrintFrame(html, 500);
}
