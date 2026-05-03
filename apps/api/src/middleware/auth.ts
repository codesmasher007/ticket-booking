import { Request, Response, NextFunction } from "express";

const ADMIN_API_KEY = process.env.ADMIN_API_KEY ?? "supersecret-change-me";

export function requireApiKey(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const key = req.headers["x-api-key"];
  if (!key || key !== ADMIN_API_KEY) {
    res.status(401).json({ error: "Unauthorized: invalid or missing x-api-key" });
    return;
  }
  next();
}
