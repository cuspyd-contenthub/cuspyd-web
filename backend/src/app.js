import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { HttpError } from "./lib/http.js";
import { attachUser, originCheck, requireAdmin } from "./middleware/auth.js";
import { adminUserRoutes, auditAdminRoutes, roleAdminRoutes, settingsAdminRoutes } from "./routes/admin/system.js";
import { analyticsRoutes } from "./routes/admin/analytics.js";
import { exportRoutes } from "./routes/admin/exports.js";
import { contentAdminRoutes } from "./routes/admin/content.js";
import { dashboardRoutes } from "./routes/admin/dashboard.js";
import { leadAdminRoutes, orderAdminRoutes, planAdminRoutes } from "./routes/admin/commerce.js";
import { studentAdminRoutes } from "./routes/admin/students.js";
import { authRoutes } from "./routes/auth.js";
import { checkoutRoutes, razorpayWebhook } from "./routes/checkout.js";
import { publicRoutes } from "./routes/public.js";
import { websiteRoutes } from "./routes/website.js";
import { websiteAdminRoutes } from "./routes/admin/website.js";
import { studentRoutes } from "./routes/student.js";
import { createOtpService } from "./services/otp.js";
import { createSessionService } from "./services/sessions.js";

/**
 * Builds the Express app from its dependencies, so tests can inject a test
 * database, an in-memory mailer and fake payment keys.
 *
 * deps: { db, config, mailer, storage, razorpay, simulated }
 */
export function createApp(deps) {
  const { config } = deps;
  const sessionService = createSessionService(deps);
  const ctx = { ...deps, sessionService, otp: createOtpService(deps) };

  const app = express();
  if (config.trustProxy) app.set("trust proxy", 1);
  app.disable("x-powered-by");
  app.use(helmet());
  app.use(
    cors({
      origin: (origin, done) => done(null, !origin || config.appOrigins.includes(origin)),
      credentials: true,
    }),
  );

  // The webhook needs the raw body to check Razorpay's signature, so it's mounted before express.json().
  app.post("/api/webhooks/razorpay", express.raw({ type: "*/*", limit: "1mb" }), razorpayWebhook(ctx));

  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());
  app.use("/api", originCheck(config), attachUser(ctx));

  app.use("/api", publicRoutes(ctx));
  app.use("/api", websiteRoutes(ctx));
  app.use("/api/auth", authRoutes(ctx));
  app.use("/api/checkout", checkoutRoutes(ctx));

  const admin = express.Router();
  admin.use(requireAdmin()); // any admin; each route checks its own permission
  admin.use("/dashboard", dashboardRoutes(ctx));
  admin.use("/students", studentAdminRoutes(ctx));
  admin.use("/content", contentAdminRoutes(ctx));
  admin.use("/plans", planAdminRoutes(ctx));
  admin.use("/orders", orderAdminRoutes(ctx));
  admin.use("/leads", leadAdminRoutes(ctx));
  admin.use("/settings", settingsAdminRoutes(ctx));
  admin.use("/admins", adminUserRoutes(ctx));
  admin.use("/roles", roleAdminRoutes(ctx));
  admin.use("/analytics", analyticsRoutes(ctx));
  admin.use("/exports", exportRoutes(ctx));
  admin.use("/audit", auditAdminRoutes(ctx));
  admin.use("/website", websiteAdminRoutes(ctx));
  app.use("/api/admin", admin);

  // Student routes last: they require a login for everything under /api.
  app.use("/api", studentRoutes(ctx));

  app.use((_req, res) => res.status(404).json({ error: "Not found" }));

  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err instanceof HttpError) return res.status(err.status).json({ error: err.message, ...err.extra });
    if (err.type === "entity.parse.failed") return res.status(400).json({ error: "Malformed JSON" });
    if (err.type === "entity.too.large") return res.status(413).json({ error: "Request too large" });
    console.error(err);
    res.status(500).json({ error: "Something went wrong. Please try again." });
  });

  return app;
}
