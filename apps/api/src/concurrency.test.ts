import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { app } from "./index";

let evtId: string;
let evtTotal: number;

describe("concurrency: simultaneous booking on last ticket", () => {
  beforeAll(async () => {
    await request(app)
      .post("/seed")
      .set("x-api-key", "admin-secret")
      .expect(200);

    const res = await request(app).get("/events").expect(200);
    const all: Array<{ id: string; name: string; totalTickets: number; bookedTickets: number }> = res.body.data;

    const evt = all.find((e) => e.name === "Stand-Up Spectacular");
    if (!evt) throw new Error("Stand-Up Spectacular not found after seed");

    evtId = evt.id;
    evtTotal = evt.totalTickets;

    await request(app)
      .post("/bookings")
      .send({ eventId: evtId, userEmail: "setup@test.com", quantity: 1 })
      .expect(201);
  });

  it("allows exactly 1 of 2 simultaneous requests when 1 ticket remains", async () => {
    const slot = { eventId: evtId, userEmail: "racer@test.com", quantity: 1 };

    const outcomes = await Promise.all([
      request(app).post("/bookings").send(slot),
      request(app).post("/bookings").send(slot),
    ]);

    const statuses = outcomes.map((r) => r.status);
    const winners = statuses.filter((s) => s === 201);
    const losers = statuses.filter((s) => s === 409);

    expect(winners).toHaveLength(1);
    expect(losers).toHaveLength(1);

    const loser = outcomes.find((r) => r.status === 409)!;
    expect(loser.body.error).toMatch(/remaining/i);
  });

  it("total booked never exceeds totalTickets", async () => {
    const res = await request(app).get(`/bookings?eventId=${evtId}`).expect(200);
    const rows: Array<{ quantity: number }> = res.body.data;
    const total = rows.reduce((sum, r) => sum + r.quantity, 0);
    expect(total).toBeLessThanOrEqual(evtTotal);
  });
});
