import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import { env } from "./config/env";
import { prisma } from "./lib/prisma";
import { errorHandler } from "./middleware/errorHandler";
import authRoutes from "./routes/auth.routes";
import filesRoutes from "./routes/files.routes";
import notificationsRoutes from "./routes/notifications.routes";
import principalUsersRoutes from "./routes/principal/users.routes";
import principalAcademicsRoutes from "./routes/principal/academics.routes";
import principalMonitoringRoutes from "./routes/principal/monitoring.routes";
import teacherRoutes from "./routes/teacher.routes";
import studentRoutes from "./routes/student.routes";

export function createApp() {
  const app = express();

  app.set("trust proxy", 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: "cross-origin" },
    })
  );

  const allowedOrigins = env.API_CORS_ORIGIN.split(",")
    .map((o) => o.trim())
    .filter(Boolean);

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
          callback(null, true);
        } else {
          callback(new Error("CORS origin not allowed"));
        }
      },
      credentials: true,
    })
  );

  app.use(
    rateLimit({
      windowMs: 15 * 60 * 1000,
      max: 500,
      standardHeaders: true,
      legacyHeaders: false,
    })
  );

  app.use(express.json({ limit: "2mb" }));
  app.use(cookieParser());

  // Basic CSRF / Origin verification for state-changing requests
  app.use("/api", (req, res, next) => {
    if (["GET", "HEAD", "OPTIONS"].includes(req.method)) {
      return next();
    }
    const origin = req.headers.origin;
    if (origin && !allowedOrigins.includes(origin)) {
      res.status(403).json({
        error: { code: "CSRF_ORIGIN_MISMATCH", message: "Origin not allowed" },
      });
      return;
    }
    next();
  });

  app.get("/api/health", async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({
        status: "ok",
        service: "hces-api",
        database: "connected",
        r2Configured: Boolean(
          env.R2_ACCOUNT_ID && env.R2_ACCESS_KEY_ID && env.R2_SECRET_ACCESS_KEY
        ),
      });
    } catch {
      res.status(503).json({
        status: "degraded",
        service: "hces-api",
        database: "disconnected",
      });
    }
  });

  app.use("/api/auth", authRoutes);
  app.use("/api/files", filesRoutes);
  app.use("/api/notifications", notificationsRoutes);
  app.use("/api/principal", principalUsersRoutes);
  app.use("/api/principal", principalAcademicsRoutes);
  app.use("/api/principal", principalMonitoringRoutes);
  app.use("/api/teacher", teacherRoutes);
  app.use("/api/student", studentRoutes);

  app.use((_req, res) => {
    res.status(404).json({
      error: { code: "NOT_FOUND", message: "Endpoint not found" },
    });
  });

  app.use(errorHandler);

  return app;
}
