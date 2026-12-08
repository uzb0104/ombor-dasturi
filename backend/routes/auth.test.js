import express from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockUsers } = vi.hoisted(() => ({
  mockUsers: [],
}));

vi.mock("../lib/db.js", () => ({
  isSupabaseConfigured: false,
  supabaseClient: null,
  readLocalDb: () => ({
    app_users: structuredClone(mockUsers),
    products: [{ id: "p1" }, { id: "p2" }],
    customers: [{ id: "c1" }],
    vehicle_brands: ["Chevrolet", "Toyota"],
  }),
  writeLocalDb: (next) => {
    if (Array.isArray(next.app_users)) {
      mockUsers.length = 0;
      mockUsers.push(...next.app_users);
    }
  },
  getCached: async () => null,
  setCached: async () => {},
  clearCached: async () => {},
}));

import authRouter from "./auth.js";
import usersRouter from "./users.js";

const secret = process.env.JWT_SECRET || "test_secret_for_jwt";
const adminToken = jwt.sign({ id: "u_admin", role: "Admin", permissions: [] }, secret);

describe("auth & user login normalization", () => {
  beforeEach(() => {
    mockUsers.length = 0;
    mockUsers.push({
      id: "u1",
      name: "Ali",
      email: "ali_seller",
      password: bcrypt.hashSync("pass1234", 10),
      role: "Sotuvchi",
      permissions: ["/sales"],
      active: true,
    });
  });

  it("logs in case-insensitively and trims whitespace from login", async () => {
    const app = express();
    app.use(express.json());
    app.use("/api/auth", authRouter);

    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: "  ALI_SELLER ", password: "pass1234" });

    expect(res.status).toBe(200);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user.email).toBe("ali_seller");
  });

  it("normalizes login on user creation and rejects duplicates with 409", async () => {
    const app = express();
    app.use(express.json());
    app.use("/api/users", usersRouter);

    const createRes = await request(app)
      .post("/api/users")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Vali",
        email: " Vali_Kassa ",
        password: "secret12",
        role: "Sotuvchi",
        permissions: ["/sales"],
      });

    expect(createRes.status).toBe(200);
    expect(createRes.body.email).toBe("vali_kassa");

    const dupRes = await request(app)
      .post("/api/users")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Vali 2",
        email: "VALI_KASSA",
        password: "secret12",
        role: "Sotuvchi",
        permissions: ["/sales"],
      });

    expect(dupRes.status).toBe(409);
  });

  it("returns public stats from local DB", async () => {
    const app = express();
    app.use(express.json());
    app.use("/api/auth", authRouter);

    const res = await request(app).get("/api/auth/public-stats");

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      products: 2,
      customers: 1,
      vehicleBrands: 2,
    });
  });
});
