import { toast } from "sonner";
import { isRuLang, tr as trText } from "@/lib/i18n";
import type { StockTransfer, StockTransferStatus } from "@/lib/types";

function escapeHtml(str: string): string {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function transferStatusLabel(status: StockTransferStatus, isRu = isRuLang()): string {
  if (!isRu) return status;
  if (status === "Tasdiqlangan") return "Подтверждён";
  if (status === "Kutilmoqda") return "В ожидании";
  if (status === "Bekor qilingan") return "Отменён";
  return status;
}

export function statusBadgeCls(status: StockTransferStatus): string {
  if (status === "Tasdiqlangan") {
    return "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300";
  }
  if (status === "Kutilmoqda") {
    return "bg-amber-500/15 text-amber-700 dark:text-amber-300";
  }
  return "bg-destructive/15 text-red-600 dark:text-red-300";
}

export function printTransferDocument(tr: StockTransfer, storeName?: string) {
  const isRu = isRuLang();
  const win = window.open("", "_blank", "width=780,height=900");
  if (!win) {
    toast.error(trText("Brauzer chop etish oynasini blokladi", "Браузер заблокировал окно печати"));
    return;
  }
  const pcsLabel = isRu ? "шт." : "dona";
  const rowsHtml = tr.items
    .map(
      (it, idx) => `
        <tr>
          <td>${idx + 1}</td>
          <td>${escapeHtml(it.productName)}</td>
          <td>${escapeHtml(it.sku || "—")}</td>
          <td style="text-align:right;font-weight:600;">${Number(it.qty)} ${pcsLabel}</td>
        </tr>`,
    )
    .join("");
  const totalUnits = tr.items.reduce((s, it) => s + (Number(it.qty) || 0), 0);
  const storeTitle = storeName || "AvtoStock";

  win.document.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${isRu ? "Накладная перемещения" : "Ko'chirish nakladnoyi"} — ${escapeHtml(tr.id)}</title>
  <style>
    body { font-family: Arial, sans-serif; padding: 24px; color: #111; }
    h1 { font-size: 18px; margin: 0 0 4px; }
    .meta { font-size: 12px; color: #444; margin-bottom: 16px; }
    .box { border: 1px solid #ddd; border-radius: 6px; padding: 12px; margin-bottom: 16px; font-size: 13px; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th, td { border: 1px solid #ddd; padding: 8px 10px; text-align: left; }
    th { background: #f5f5f5; }
    .sign { display: flex; justify-content: space-between; margin-top: 36px; font-size: 12px; }
  </style>
</head>
<body>
  <h1>${escapeHtml(storeTitle)} — ${isRu ? "Межскладская накладная перемещения" : "Omborlararo ko'chirish nakladnoyi"}</h1>
  <div class="meta">${isRu ? "Документ" : "Hujjat"}: <b>${escapeHtml(tr.id)}</b> · ${isRu ? "Дата" : "Sana"}: <b>${escapeHtml(tr.date)}</b> · ${isRu ? "Статус" : "Holat"}: <b>${escapeHtml(transferStatusLabel(tr.status, isRu))}</b></div>
  <div class="box">
    <div><b>${isRu ? "Откуда" : "Qayerdan"}:</b> ${escapeHtml(tr.fromBranch)} &nbsp;→&nbsp; <b>${isRu ? "Куда" : "Qayerga"}:</b> ${escapeHtml(tr.toBranch)}</div>
    <div><b>${isRu ? "Ответственный" : "Mas'ul xodim"}:</b> ${escapeHtml(tr.createdByName || "—")}${tr.confirmedByName ? ` · <b>${isRu ? "Подтвердил" : "Tasdiqladi"}:</b> ${escapeHtml(tr.confirmedByName)}` : ""}</div>
    ${tr.note ? `<div><b>${isRu ? "Примечание" : "Izoh"}:</b> ${escapeHtml(tr.note)}</div>` : ""}
  </div>
  <table>
    <thead>
      <tr>
        <th style="width:40px;">#</th>
        <th>${isRu ? "Наименование товара" : "Tovar nomi"}</th>
        <th>${isRu ? "SKU / Код" : "SKU / Kod"}</th>
        <th style="width:110px;text-align:right;">${isRu ? "Количество" : "Miqdor"}</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
    <tfoot>
      <tr>
        <th colspan="3" style="text-align:right;">${isRu ? "Итого перемещено" : "Jami ko'chirilgan"}:</th>
        <th style="text-align:right;">${totalUnits} ${pcsLabel}</th>
      </tr>
    </tfoot>
  </table>
  <div class="sign">
    <div>${isRu ? "Сдал" : "Topshirdi"}: ______________________</div>
    <div>${isRu ? "Принял" : "Qabul qildi"}: ______________________</div>
  </div>
  <script>window.onload = () => { window.print(); };</script>
</body>
</html>`);
  win.document.close();
}
