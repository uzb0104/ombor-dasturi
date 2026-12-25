import jwt from "jsonwebtoken";
import { DEFAULT_STORE_ID, getStoreById, isStoreExpired, isStoreInGrace } from "./tenant.js";
import { recordSaasAudit } from "./saasAudit.js";
import { escapeTgHtml, notifyStoreAlert } from "./telegram.js";

/** Sends a non-blocking Telegram security alert on staff or off-hours logins. */
export function notifyStoreLoginAlert(loggedUser) {
  try {
    if (!loggedUser || loggedUser.role === "SuperAdmin" || !loggedUser.storeId) return;
    const parts = Object.fromEntries(
      new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Tashkent",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      })
        .formatToParts(new Date())
        .map((p) => [p.type, p.value]),
    );
    const hour = Number(parts.hour ?? 12);
    const isAfterHours = hour >= 21 || hour < 8;
    const isBranchOrStaff = Boolean(loggedUser.branch) || loggedUser.role !== "Admin";
    const stamp = `${parts.day}.${parts.month}.${parts.year} ${parts.hour}:${parts.minute}`;
    const branchLabel = loggedUser.branch || "Bosh do'kon";
    const header = isAfterHours
      ? "🌙 <b>Ish vaqtidan tashqari tizimga kirish!</b>"
      : "🔐 <b>Tizimga kirildi</b>";
    const lines = [
      header,
      `👤 Xodim: <b>${escapeTgHtml(loggedUser.name || loggedUser.email || "Xodim")}</b> (${escapeTgHtml(loggedUser.role)})`,
      `🏢 Filial: <b>${escapeTgHtml(branchLabel)}</b>`,
      `🕒 Vaqt (Toshkent): <b>${stamp}</b>`,
    ];
    void notifyStoreAlert(loggedUser.storeId, "operation", lines.join("\n"), {
      forceBranchActivity: isAfterHours || isBranchOrStaff,
    });
  } catch {
    // Login alert never blocks authentication
  }
}

/** Validates store activation/expiry and issues a signed JWT session payload. */
export async function buildAuthSessionResponse(user, jwtSecret) {
  let storeId = null;
  let storeName = "SaaS Boshqaruvi";
  let storeExpiresAt = null;
  let storeGraceUntil = null;
  let storeAllowedModules = null;

  if (user.role !== "SuperAdmin") {
    storeId = user.store_id || user.storeId || DEFAULT_STORE_ID;
    const store = await getStoreById(storeId);
    if (!store) {
      return { status: 403, error: "Do'kon topilmadi yoki o'chirilgan" };
    }
    if (!store.active) {
      return {
        status: 403,
        error: "Do'kon faoliyati vaqtincha to'xtatilgan. Administratorga murojaat qiling.",
      };
    }
    if (isStoreExpired(store)) {
      return {
        status: 403,
        error: "Do'kon obuna muddati tugagan. Administratorga murojaat qiling.",
      };
    }
    storeName = store.name;
    storeExpiresAt = store.expiresAt || null;
    storeGraceUntil = isStoreInGrace(store) ? store.graceUntil : null;
    storeAllowedModules = store.allowedModules ?? null;
  } else {
    await recordSaasAudit({
      actorId: user.id,
      actorName: user.name,
      action: "login",
      summary: `${user.name} Super Admin paneliga kirdi`,
    });
  }

  const payload = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    permissions: user.permissions || [],
    storeId,
    storeName,
    storeExpiresAt,
    storeGraceUntil,
    storeAllowedModules,
    branch: user.role === "SuperAdmin" ? null : user.branch || null,
  };

  const token = jwt.sign(payload, jwtSecret, { expiresIn: process.env.JWT_EXPIRES_IN || "8h" });
  return { status: 200, data: { token, user: payload } };
}
