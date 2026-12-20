import { describe, expect, it } from "vitest";
import type { SaasPayment, StoreTenant } from "@/lib/types";
import {
  buildMonthRange,
  computeStoreMonthCell,
  doesPaymentCoverMonth,
  formatMonthShortUz,
} from "./payment-schedule";

const baseStore: StoreTenant = {
  id: "s1",
  name: "Test Avto",
  ownerName: "Ali",
  phone: "",
  address: "",
  active: true,
  maxUsers: 5,
  expiresAt: "2026-11-30",
  graceUntil: null,
  graceNote: "",
  plan: "Pro",
  note: "",
  createdAt: "2026-09-01T00:00:00.000Z",
};

describe("payment-schedule helpers", () => {
  it("builds month range and formats Uzbek short month labels", () => {
    expect(buildMonthRange("2026-12", 2, 1)).toEqual(["2026-10", "2026-11", "2026-12", "2027-01"]);
    expect(formatMonthShortUz("2026-12")).toBe("Dek '26");
    expect(formatMonthShortUz("2027-01")).toBe("Yan '27");
  });

  it("handles multi-month coverage and ignores cancelled payments", () => {
    const p3: SaasPayment = {
      id: "p1",
      storeId: "s1",
      storeName: "Test Avto",
      amount: 1050000,
      months: 3,
      plan: "Pro",
      paymentMethod: "Karta",
      paidAt: "2026-10-05",
      billingMonth: "2026-10",
      status: "To'langan",
      note: "",
      createdBy: "Super",
      createdAt: "2026-10-05T00:00:00.000Z",
    };
    expect(doesPaymentCoverMonth(p3, "2026-10")).toBe(true);
    expect(doesPaymentCoverMonth(p3, "2026-12")).toBe(true);
    expect(doesPaymentCoverMonth(p3, "2027-01")).toBe(false);

    const cancelled = { ...p3, status: "Bekor qilingan" as const };
    expect(doesPaymentCoverMonth(cancelled, "2026-10")).toBe(false);
  });

  it("computes paid, partial, pending, grace, and overdue cells accurately", () => {
    const payments: SaasPayment[] = [
      {
        id: "p1",
        storeId: "s1",
        storeName: "Test Avto",
        amount: 350000,
        months: 1,
        plan: "Pro",
        paymentMethod: "Naqd",
        paidAt: "2026-10-05",
        billingMonth: "2026-10",
        status: "To'langan",
        note: "",
        createdBy: "Super",
        createdAt: "2026-10-05T00:00:00.000Z",
      },
      {
        id: "p2",
        storeId: "s1",
        storeName: "Test Avto",
        amount: 150000,
        months: 1,
        plan: "Pro",
        paymentMethod: "Naqd",
        paidAt: "2026-11-05",
        billingMonth: "2026-11",
        status: "Qisman",
        note: "",
        createdBy: "Super",
        createdAt: "2026-11-05T00:00:00.000Z",
      },
    ];

    expect(computeStoreMonthCell(baseStore, payments, "2026-10", 350000, "2026-12").status).toBe(
      "paid",
    );
    expect(computeStoreMonthCell(baseStore, payments, "2026-11", 350000, "2026-12").status).toBe(
      "partial",
    );
    expect(computeStoreMonthCell(baseStore, payments, "2026-12", 350000, "2026-12").status).toBe(
      "overdue",
    );

    const graceStore: StoreTenant = { ...baseStore, graceUntil: "2099-12-30" };
    expect(computeStoreMonthCell(graceStore, payments, "2026-12", 350000, "2026-12").status).toBe(
      "grace",
    );
    expect(computeStoreMonthCell(graceStore, payments, "2027-01", 350000, "2026-12").status).toBe(
      "upcoming",
    );
  });
});
