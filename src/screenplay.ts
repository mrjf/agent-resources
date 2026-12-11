import { z } from "zod";
export const speakers = ["Dot", "Pip", "Atlas", "Mira"] as const;
const shotActions = [
  "listen",
  "type",
  "point",
  "handoff",
  "check",
  "pause",
  "file",
] as const;
export const sceneSchema = z.object({
  location: z.enum([
    "Release desk",
    "Records office",
    "Review room",
    "Operations floor",
  ]),
  exhibit: z.string().trim().min(2).max(34),
  decision: z.string().trim().min(8).max(240),
  exchange: z
    .array(
      z.object({
        speaker: z.enum(speakers),
        action: z.enum(shotActions),
        text: z.string().trim().min(4).max(360),
      }),
    )
    .min(6)
    .max(16),
  transfer: z.string().trim().min(8).max(360),
});
export type Scene = z.output<typeof sceneSchema>;
type Action = (typeof shotActions)[number];
type Speaker = (typeof speakers)[number];
export type Beat = {
  chapter: string;
  speaker: Speaker;
  action: Action;
  text: string;
};
