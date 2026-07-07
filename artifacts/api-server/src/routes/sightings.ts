import { Router, type IRouter } from "express";
import { randomUUID } from "node:crypto";
import { CreateSightingBody } from "@workspace/api-zod";
import {
  getSightings,
  addSighting,
  seedSightings,
  type RatSighting,
} from "../lib/db";

const router: IRouter = Router();

router.get("/sightings", async (_req, res) => {
  const sightings = await getSightings();
  res.json(sightings);
});

router.post("/sightings", async (req, res) => {
  const parsed = CreateSightingBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const sighting: RatSighting = {
    id: randomUUID(),
    lat: parsed.data.lat,
    lng: parsed.data.lng,
    timestamp: new Date().toISOString(),
    reporter: parsed.data.reporter,
  };

  await addSighting(sighting);
  res.status(201).json(sighting);
});

router.post("/sightings/seed", async (_req, res) => {
  // Destructive test helper: replaces all sightings. Dev-only.
  if (process.env.NODE_ENV === "production") {
    res.status(403).json({ error: "Seeding is disabled in production" });
    return;
  }
  const seeded = await seedSightings();
  res.status(201).json(seeded);
});

export default router;
