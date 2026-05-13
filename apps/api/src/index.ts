import cors from "cors";
import "dotenv/config";
import express from "express";
import { analyticsRouter } from "./routes/analytics";
import { bookingsRouter } from "./routes/bookings";
import { eventsRouter } from "./routes/events";
import { seedRouter } from "./routes/seed";

const app = express();
const PORT = process.env.PORT ?? 3001;

app.use(cors());
app.use(express.json());

app.use("/events", eventsRouter);
app.use("/bookings", bookingsRouter);
app.use("/analytics", analyticsRouter);
app.use("/seed", seedRouter);

app.get("/health", (_req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

if (!process.env.VITEST) {
  app.listen(PORT, () => {
    console.log(`🚀 API running on http://localhost:${PORT}`);
  });
}

export { app };
