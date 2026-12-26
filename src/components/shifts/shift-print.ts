import { formatDateTime, formatSom } from "@/lib/constants";
import { tr } from "@/lib/i18n";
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
    [tr("Ochilgan vaqti:", "Время открытия:"), formatDateTime(shift.openedAt)],
    [
      tr("Yopilgan vaqti:", "Время закрытия:"),
      shift.closedAt ? formatDateTime(shift.closedAt) : tr("Ochiq", "Открыта"),
    ],
    [tr("Filial:", "Филиал:"), shift.branch],
    [tr("Ochgan kassir:", "Открыл кассир:"), shift.openedByName || "—"],
    [tr("Yopgan kassir:", "Закрыл кассир:"), shift.closedByName || "—"],
    [tr("Cheklar soni:", "Кол-во чеков:"), `${shift.salesCount} ${tr("ta", "шт.")}`],
  ];

  const moneyRows = [
    [tr("Boshlang'ich kassa:", "Начало смены:"), formatSom(shift.openingCash)],
    [tr("Naqd savdo (+):", "Наличные продажи (+):"), formatSom(shift.cashSales)],
    [tr("Karta savdo:", "Продажи по карте:"), formatSom(shift.cardSales)],
    [tr("Bank o'tkazmasi:", "Банк. перевод:"), formatSom(shift.transferSales)],
    [tr("Qarz to'lovi (Naqd +):", "Оплата долга (Нал +):"), formatSom(shift.debtCash)],
    [tr("Qarz to'lovi (Karta):", "Оплата долга (Карта):"), formatSom(shift.debtCard)],
    [tr("Qarz to'lovi (O'tkazma):", "Оплата долга (Перевод):"), formatSom(shift.debtTransfer)],
    [tr("Vozvrat (Naqd -):", "Возврат (Нал -):"), formatSom(shift.cashReturns)],
    [tr("Xarajatlar (Naqd -):", "Расходы (Нал -):"), formatSom(shift.cashExpenses)],
  ];

  const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>${tr("Z-otchet", "Z-отчёт")} — ${escapeHtml(shift.id)}</title>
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
  <h3>${tr("Z-OTCHET (KASSA SMENASI)", "Z-ОТЧЁТ (КАССОВАЯ СМЕНА)")}</h3>
  <div class="center">${escapeHtml(shift.id)}</div>
  <div class="line"></div>
  ${rows.map(([k, v]) => `<div class="row"><span>${escapeHtml(k)}</span><span>${escapeHtml(v)}</span></div>`).join("")}
  <div class="line"></div>
  ${moneyRows.map(([k, v]) => `<div class="row"><span>${escapeHtml(k)}</span><span>${escapeHtml(v)}</span></div>`).join("")}
  <div class="line"></div>
  <div class="row bold"><span>${tr("Kutilgan naqd:", "Ожидаемые наличные:")}</span><span>${escapeHtml(formatSom(shift.expectedCash))}</span></div>
  <div class="row bold"><span>${tr("Haqiqiy naqd:", "Фактические наличные:")}</span><span>${escapeHtml(formatSom(shift.actualCash ?? shift.expectedCash))}</span></div>
  <div className="row bold"><span>${tr("Tafovut:", "Расхождение:")}</span><span>${diff > 0 ? "+" : ""}${escapeHtml(formatSom(diff))}</span></div>
  ${shift.note ? `<div class="line"></div><div>${tr("Izoh:", "Комментарий:")} ${escapeHtml(shift.note)}</div>` : ""}
  <div class="line"></div>
  <div class="center">${tr("AvtoStock tizimi", "Система AvtoStock")} · ${escapeHtml(formatDateTime(new Date().toISOString()))}</div>
</body>
</html>`;

  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(() => win.print(), 250);
}
