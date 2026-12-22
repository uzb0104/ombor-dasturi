import bcrypt from "bcryptjs";
import { isSupabaseConfigured, readLocalDb, supabaseClient, writeLocalDb } from "./db.js";

export class CredentialConflictError extends Error {
  constructor(message) {
    super(message);
    this.status = 409;
  }
}

export function normalizeLogin(email) {
  return String(email || "")
    .trim()
    .toLowerCase();
}

function isMissingCredTable(err) {
  const msg = String(err?.message || "");
  return err?.code === "42P01" || err?.code === "PGRST205" || msg.includes("used_credentials");
}

/**
 * Verifies that `email` (login) and plaintext `password` are globally unique across all
 * active accounts and previously issued credentials (belonging to any other `userId`).
 */
export async function assertUniqueCredentials({ email, password, excludeUserId = null } = {}) {
  const normEmail = email ? normalizeLogin(email) : "";
  const plainPass = typeof password === "string" && password.length > 0 ? password : "";

  if (isSupabaseConfigured) {
    if (normEmail) {
      const { data: dupUsers, error: dupErr } = await supabaseClient
        .from("app_users")
        .select("id")
        .ilike("email", normEmail);
      if (dupErr) throw dupErr;
      if ((dupUsers || []).some((u) => u.id !== excludeUserId)) {
        throw new CredentialConflictError(
          "Bu login tizimdagi boshqa hisobda allaqachon mavjud. Boshqa login kiriting.",
        );
      }

      try {
        const { data: histLogins, error: histErr } = await supabaseClient
          .from("used_credentials")
          .select("user_id")
          .eq("login_normalized", normEmail);
        if (!histErr && (histLogins || []).some((h) => h.user_id !== excludeUserId)) {
          throw new CredentialConflictError(
            "Bu login avval boshqa hisob uchun berilgan. Takrorlanmas yangi login kiriting.",
          );
        }
      } catch (err) {
        if (err instanceof CredentialConflictError) throw err;
        if (!isMissingCredTable(err)) throw err;
      }
    }

    if (plainPass) {
      const hashes = new Set();
      const { data: users, error: uErr } = await supabaseClient
        .from("app_users")
        .select("id, password");
      if (uErr) throw uErr;
      for (const u of users || []) {
        if (u.id !== excludeUserId && u.password) {
          hashes.add(u.password);
        }
      }

      try {
        const { data: histRows, error: hErr } = await supabaseClient
          .from("used_credentials")
          .select("user_id, password_hash");
        if (!hErr) {
          for (const h of histRows || []) {
            if (h.user_id !== excludeUserId && h.password_hash) {
              hashes.add(h.password_hash);
            }
          }
        }
      } catch (err) {
        if (!isMissingCredTable(err)) throw err;
      }

      const matches = await Promise.all([...hashes].map((h) => bcrypt.compare(plainPass, h)));
      if (matches.some(Boolean)) {
        throw new CredentialConflictError(
          "Bu parol boshqa hisobda allaqachon band qilingan yoki avval ishlatilgan. Takrorlanmas boshqa parol kiriting.",
        );
      }
    }
    return;
  }

  // Local DB mode
  const db = readLocalDb();
  const users = db.app_users || [];
  const history = db.used_credentials || [];

  if (normEmail) {
    if (users.some((u) => u.id !== excludeUserId && normalizeLogin(u.email) === normEmail)) {
      throw new CredentialConflictError(
        "Bu login tizimdagi boshqa hisobda allaqachon mavjud. Boshqa login kiriting.",
      );
    }
    if (history.some((h) => h.user_id !== excludeUserId && h.login_normalized === normEmail)) {
      throw new CredentialConflictError(
        "Bu login avval boshqa hisob uchun berilgan. Takrorlanmas yangi login kiriting.",
      );
    }
  }

  if (plainPass) {
    const hashes = new Set();
    for (const u of users) {
      if (u.id !== excludeUserId && u.password) {
        hashes.add(u.password);
      }
    }
    for (const h of history) {
      if (h.user_id !== excludeUserId && h.password_hash) {
        hashes.add(h.password_hash);
      }
    }
    const matches = await Promise.all([...hashes].map((h) => bcrypt.compare(plainPass, h)));
    if (matches.some(Boolean)) {
      throw new CredentialConflictError(
        "Bu parol boshqa hisobda allaqachon band qilingan yoki avval ishlatilgan. Takrorlanmas boshqa parol kiriting.",
      );
    }
  }
}

/**
 * Persists issued login & password hash into history so even after an account changes or
 * retires its password, no other account can ever reuse it.
 */
export async function recordIssuedCredentials({ userId, email, passwordHash }) {
  if (!userId || !passwordHash) return;
  const entry = {
    id: `cred_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    user_id: userId,
    login_normalized: normalizeLogin(email),
    password_hash: passwordHash,
    created_at: new Date().toISOString(),
  };

  if (isSupabaseConfigured) {
    try {
      await supabaseClient.from("used_credentials").insert([entry]);
    } catch {
      // Optional table if migration 22 has not yet been applied
    }
    return;
  }

  const db = readLocalDb();
  if (!db.used_credentials) db.used_credentials = [];
  db.used_credentials.push(entry);
  writeLocalDb(db);
}
