import { pgTable, text, bigint, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const dailyTable = pgTable("daily", {
  userId: text("user_id").primaryKey(),
  lastClaim: bigint("last_claim", { mode: "number" }).notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertDailySchema = createInsertSchema(dailyTable);
export type InsertDaily = z.infer<typeof insertDailySchema>;
export type Daily = typeof dailyTable.$inferSelect;
