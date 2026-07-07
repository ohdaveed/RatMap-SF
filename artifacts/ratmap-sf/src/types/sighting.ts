export const SIGHTING_TYPES = ["rat", "nest", "burrow", "droppings"] as const;

export type SightingType = (typeof SIGHTING_TYPES)[number];

export interface Sighting {
  id: string;
  created_at: string;
  longitude: number;
  latitude: number;
  image_url: string | null;
  reporter_id: string;
  sighting_type: SightingType;
  confidence_score: number;
}

export interface NewSighting {
  longitude: number;
  latitude: number;
  image_url: string | null;
  reporter_id: string;
  sighting_type: SightingType;
  confidence_score: number;
}
