import { z } from "zod";

export const liveOccupancyEventSchema = z.object({
  ts: z.number().finite(),
  siteId: z.string().min(1),
  siteOccupancy: z.number().finite().nonnegative(),
  zoneId: z.string().min(1).optional(),
  zoneOccupancy: z.number().finite().nonnegative().optional(),
  genderCount: z
    .object({
      male: z.number().finite().nonnegative(),
      female: z.number().finite().nonnegative(),
    })
    .optional(),
});

export const entryExitAlertEventSchema = z.object({
  ts: z.number().finite(),
  eventId: z.string().min(1),
  direction: z.string().min(1),
  personName: z.string().min(1).optional(),
  personId: z.string().min(1).optional(),
  severity: z.string().min(1),
  zoneName: z.string().min(1),
  zoneId: z.string().min(1),
  siteName: z.string().min(1).optional(),
  siteId: z.string().min(1),
});

export type LiveOccupancyPayload = z.infer<typeof liveOccupancyEventSchema>;
export type EntryExitAlertPayload = z.infer<typeof entryExitAlertEventSchema>;

export function parseLiveOccupancyEvent(payload: unknown) {
  return liveOccupancyEventSchema.safeParse(payload);
}

export function parseEntryExitAlertEvent(payload: unknown) {
  return entryExitAlertEventSchema.safeParse(payload);
}
