import express from "express";
import { rateLimit } from "express-rate-limit";
import { asc, eq } from "drizzle-orm";
import { z } from "zod";
import { leads, plans } from "../db/schema.js";
import { parse } from "../lib/http.js";
import { publicPlan } from "./serialize.js";

export const LEAD_INTERESTS = [
  "1st year BDS",
  "2nd year BDS",
  "3rd year BDS",
  "Final year BDS",
  "NEET MDS / NExT",
  "Hands-on program",
  "newsletter",
];

const optionalText = (max) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((v) => v || null);

const leadInput = z.object({
  name: z.string().trim().min(1, "Name is required").max(120),
  email: z.email("Enter a valid email").trim().toLowerCase().max(254),
  phone: optionalText(32).refine((v) => v === null || /^[+\d][\d\s()-]{5,}$/.test(v), "Enter a valid phone number"),
  interest: z.enum(LEAD_INTERESTS),
  plan: optionalText(80),
});

export function publicRoutes({ db, config, simulated }) {
  const router = express.Router();

  router.get("/health", (_req, res) => res.json({ status: "ok" }));

  router.get("/config", (_req, res) => res.json({ payments: simulated() ? "simulated" : "razorpay" }));

  router.get("/plans", async (_req, res) => {
    const rows = await db.select().from(plans).where(eq(plans.active, true)).orderBy(asc(plans.sort), asc(plans.id));
    res.json({ plans: rows.map(publicPlan) });
  });

  router.post(
    "/leads",
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: config.leadsRateLimit,
      standardHeaders: "draft-8",
      legacyHeaders: false,
      message: { error: "Too many sign-ups from this device. Please try again later." },
    }),
    async (req, res) => {
      const [lead] = await db.insert(leads).values(parse(leadInput, req.body)).returning();
      res.status(201).json(lead);
    },
  );

  return router;
}
