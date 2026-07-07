import Database from "@replit/database";
import { randomUUID } from "node:crypto";

const db = new Database();

const SIGHTINGS_KEY = "rat_sightings";

export interface RatSighting {
  id: string;
  lat: number;
  lng: number;
  timestamp: string;
  reporter: string;
}

export async function getSightings(): Promise<RatSighting[]> {
  const result = await db.get(SIGHTINGS_KEY);
  if (!result.ok) {
    // Missing key comes back as an error from @replit/database — treat
    // 404 as "no sightings yet", but propagate real storage failures so
    // we never overwrite good data with an empty array downstream.
    const message = String(result.error?.message ?? "");
    if (message.includes("404") || /not found/i.test(message)) {
      return [];
    }
    throw new Error(`Failed to read sightings: ${message || "unknown error"}`);
  }
  if (result.value == null) {
    return [];
  }
  return result.value as RatSighting[];
}

export async function addSighting(
  newSighting: RatSighting,
): Promise<RatSighting> {
  const sightings = await getSightings();
  sightings.push(newSighting);
  const result = await db.set(SIGHTINGS_KEY, sightings);
  if (!result.ok) {
    throw new Error(
      `Failed to save sighting: ${String(result.error?.message ?? "unknown error")}`,
    );
  }
  return newSighting;
}

/**
 * Seeds the database with 15 dummy sightings:
 * - 12 tightly packed around the Tenderloin so supercluster produces a
 *   cluster with point_count > 10 (triggers the Rat King icon)
 * - 3 scattered elsewhere in SF to verify individual rat markers
 */
export async function seedSightings(): Promise<RatSighting[]> {
  const now = Date.now();

  const cluster: RatSighting[] = Array.from({ length: 12 }, (_, i) => ({
    id: randomUUID(),
    lat: 37.7837 + (Math.random() - 0.5) * 0.004,
    lng: -122.4133 + (Math.random() - 0.5) * 0.004,
    timestamp: new Date(now - i * 3_600_000).toISOString(),
    reporter: `seed-hunter-${i + 1}`,
  }));

  const scattered: RatSighting[] = [
    { lat: 37.7599, lng: -122.4148 }, // Mission
    { lat: 37.8078, lng: -122.417 }, // Fisherman's Wharf
    { lat: 37.7694, lng: -122.4862 }, // Golden Gate Park
  ].map((p, i) => ({
    id: randomUUID(),
    lat: p.lat,
    lng: p.lng,
    timestamp: new Date(now - (12 + i) * 3_600_000).toISOString(),
    reporter: `seed-scout-${i + 1}`,
  }));

  const seeded = [...cluster, ...scattered];
  await db.set(SIGHTINGS_KEY, seeded);
  return seeded;
}
