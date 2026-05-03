import "dotenv/config";
import express from "express";
import cors from "cors";
import { eventsRouter } from "./routes/events";
import { bookingsRouter } from "./routes/bookings";
import { analyticsRouter } from "./routes/analytics";
import { seedRouter } from "./routes/seed";

const app = express();
const PORT = process.env.PORT ?? 3001;

// ---------------------------------------------------------------------------
// Middleware
// ---------------------------------------------------------------------------
app.use(cors());
app.use(express.json());

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------
app.use("/events", eventsRouter);
app.use("/bookings", bookingsRouter);
app.use("/analytics", analyticsRouter);
app.use("/seed", seedRouter);

// Health check
app.get("/health", (_req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// ---------------------------------------------------------------------------
// Start
// ---------------------------------------------------------------------------
app.listen(PORT, () => {
  console.log(`🚀 API running on http://localhost:${PORT}`);
});

export { app };
