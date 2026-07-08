import { Router, type IRouter } from "express";
import { GeocodeAddressQueryParams } from "@workspace/api-zod";

const router: IRouter = Router();

// San Francisco bounding box: west, south, east, north
const SF_BBOX = "-122.5155,37.7034,-122.3557,37.8324";
const SF_PROXIMITY = "-122.4194,37.7749";

router.get("/geocode", async (req, res) => {
  const parsed = GeocodeAddressQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const token = process.env.VITE_MAPBOX_TOKEN;
  if (!token) {
    res.status(500).json({ error: "Geocoding is not configured" });
    return;
  }

  const url =
    `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(parsed.data.q)}.json` +
    `?access_token=${token}&limit=5&bbox=${SF_BBOX}&proximity=${SF_PROXIMITY}` +
    `&types=address,poi,neighborhood,place`;

  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!response.ok) {
      req.log?.error?.(
        { status: response.status },
        "Mapbox geocoding request failed",
      );
      res.status(502).json({ error: "Geocoding service failed" });
      return;
    }

    const data = (await response.json()) as {
      features?: {
        place_name?: string;
        center?: [number, number];
      }[];
    };

    const results = (data.features ?? [])
      .filter((f) => f.center && f.place_name)
      .map((f) => ({
        label: f.place_name as string,
        lng: (f.center as [number, number])[0],
        lat: (f.center as [number, number])[1],
      }));

    res.json(results);
  } catch (err) {
    req.log?.error?.({ err }, "Geocoding request errored");
    res.status(502).json({ error: "Geocoding service unavailable" });
  }
});

export default router;
