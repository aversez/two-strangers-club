import type { External } from "@/domain/playlist";

// Legacy endpoint retained for old callers; never fetch or resolve explicit media.
export async function publicVideo(_kind: "ph" | "phList", _id: string): Promise<External[]> {
  return [];
}
