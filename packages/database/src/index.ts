import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

// ---------------------------------------------------------------------------
// Database client
// ---------------------------------------------------------------------------
const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL environment variable is required");
}

// Use a single postgres connection (suitable for server-side usage)
const queryClient = postgres(connectionString);
export const db = drizzle(queryClient, { schema });

// ---------------------------------------------------------------------------
// Re-export everything consumers need
// ---------------------------------------------------------------------------
export * from "./schema";
export { schema };
