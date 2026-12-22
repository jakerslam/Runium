import type { z } from "zod";
export type ConnectionMode = "read" | "review" | "edit" | "development";
export const modes: readonly ConnectionMode[];
export const registry: Record<string, { description: string; modes: string[]; schema: z.ZodObject<any> }>;
