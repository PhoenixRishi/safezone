import { z } from "zod";

const category = z.enum(["harassment", "stalking", "assault", "poor_lighting", "isolated_area", "other"]);
const period = z.enum(["day", "night"]);
export const reportInputSchema = z.strictObject({
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
  category,
  severity: z.enum(["uneasy", "threatened", "dangerous"]),
  period,
  note: z.string().trim().max(500).optional().default(""),
  anonymous: z.boolean(),
});

const numericQuery = z.coerce.number().finite();
export const zoneQuerySchema = z.object({
  west: numericQuery.min(-180).max(180),
  south: numericQuery.min(-90).max(90),
  east: numericQuery.min(-180).max(180),
  north: numericQuery.min(-90).max(90),
  period: z.union([period, z.literal("all")]).default("all"),
  category: z.union([category, z.literal("all")]).default("all"),
}).strict().superRefine((input, ctx) => {
  if (input.east <= input.west || input.east - input.west > 5) {
    ctx.addIssue({ code: "custom", message: "Zoom in; valid west/east span must be under 5 degrees", path: ["east"] });
  }
  if (input.north <= input.south || input.north - input.south > 5) {
    ctx.addIssue({ code: "custom", message: "Zoom in; valid south/north span must be under 5 degrees", path: ["north"] });
  }
});
export type ZoneQuery = z.infer<typeof zoneQuerySchema>;
export type ReportInput = z.infer<typeof reportInputSchema>;
