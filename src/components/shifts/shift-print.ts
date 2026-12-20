import { formatDateTime, formatSom } from "@/lib/constants";
import type { CashShift } from "@/lib/types";

function escapeHtml(s: string): string {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function printZReport(shift: CashShift, storeName = "AvtoStock"): void {
  const win = window.open("", "_blank", "width=420,height=720");
  if (!win) return;

  const diff = (shift.actualCash ?? shift.expectedCash) - shift.expectedCash;
  const rows = [
    ["Ochilgan vaqti:", formatDateTime(shift.openedAt)],
    ["Yopilgan vaqti:", shift.closedAt ? formatDateTime(shift.closedAt) : "Ochiq"],
    ["Filial:", shift.branch],
    ["Ochgan kassir:", shift.openedByName || "—"],
    ["Yopgan kassir:", shift.closedByName || "—"],
    ["Cheklar soni:", `${shift.salesCount} ta`],
  ];

  const moneyRows = [
    ["Boshlang'ich kassa:", formatSom(shift.openingCash)],
    ["Naqd savdo (+):", formatSom(shift.cashSales)],
    ["Karta savdo:", formatSom(shift.cardSales)],
    ["Bank o'tkazmasi:", formatSom(shift.transferSales)],
    ["Qarz to'lovi (Naqd +):", formatSom(shift.debtCash)],
    ["Qarz to'lovi (Karta):", formatSom(shift.debtCard)],
    ["Qarz to'lovi (O'tkazma):", formatSom(shift.debtTransfer)],
    ["Vozvrat (Naqd -):", formatSom(shift.cashReturns)],
    ["Xarajatlar (Naqd -):", formatSom(shift.cashExpenses)],
  ];

  const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>Z-otchet — ${escapeHtml(shift.id)}</title>
<style>
  body { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; width: 76mm; margin: 12px auto; color: #111; font-size: 12px; }
  h2, h3 { text-align: center; margin: 4px 0; }
  .line { border-top: 1px dashed #666; margin: 8px 0; }
  .row { display: flex; justify-content: space-between; gap: 8px; margin: 3px 0; }
  .bold { font-weight: 700; }
  .center { text-align: center; font-size: 11px; color: #555; }
  @media print { body { margin: 0; } }
</style>
</head>
<body>
  <h2>${escapeHtml(storeName)}</h2>
  <h3>Z-OTCHET (KASSA SMENASI)</h3>
  <div class="center">${escapeHtml(shift.id)}</div>
  <div class="line"></div>
  ${rows.map(([k, v]) => `<div class="row"><span>${escapeHtml(k)}</span><span>${escapeHtml(v)}</span></div>`).join("")}
  <div class="line"></div>
  ${moneyRows.map(([k, v]) => `<div class="row"><span>${escapeHtml(k)}</span><span>${escapeHtml(v)}</span></div>`).join("")}
  <div class="line"></div>
  <div class="row bold"><span>Kutilgan naqd:</span><span>${escapeHtml(formatSom(shift.expectedCash))}</span></div>
  <div class="row bold"><span>Haqiqiy naqd:</span><span>${escapeHtml(formatSom(shift.actualCash ?? shift.expectedCash))}</span></div>
  <div class="row bold"><span>Tafovut:</span><span>${diff > 0 ? "+" : ""}${escapeHtml(formatSom(diff))}</span></div>
  ${shift.note ? `<div class="line"></div><div>Izoh: ${escapeHtml(shift.note)}</div>` : ""}
  <div class="line"></div>
  <div class="center">AvtoStock tizimi · ${escapeHtml(formatDateTime(new Date().toISOString()))}</div>
</body>
</html>`;

  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(() => win.print(), 250);
}
