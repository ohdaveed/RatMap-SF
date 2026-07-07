import { useCallback, useMemo, useRef, useState } from "react";
import Map, { Marker, type MapRef } from "react-map-gl/mapbox";
import "mapbox-gl/dist/mapbox-gl.css";
import Supercluster from "supercluster";
import {
  useListSightings,
  getListSightingsQueryKey,
} from "@workspace/api-client-react";
import type { RatSighting } from "@workspace/api-client-react";
import RatMarker from "./RatMarker";

const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_TOKEN as string | undefined;

const SF_CENTER = { longitude: -122.4194, latitude: 37.7749 };

type SightingProperties = { sighting: RatSighting };

type ViewportState = {
  bounds: [number, number, number, number];
  zoom: number;
};

const WORLD_BOUNDS: [number, number, number, number] = [-180, -85, 180, 85];

export default function RatMap() {
  const mapRef = useRef<MapRef | null>(null);
  const [viewport, setViewport] = useState<ViewportState>({
    bounds: WORLD_BOUNDS,
    zoom: 12,
  });

  const { data: sightings = [] } = useListSightings({
    query: {
      refetchInterval: 30_000,
      queryKey: getListSightingsQueryKey(),
    },
  });

  // Rebuild the supercluster index whenever new data is fetched
  const clusterIndex = useMemo(() => {
    const index = new Supercluster<SightingProperties>({
      radius: 60,
      maxZoom: 16,
    });
    index.load(
      sightings.map((s) => ({
        type: "Feature" as const,
        geometry: {
          type: "Point" as const,
          coordinates: [s.lng, s.lat],
        },
        properties: { sighting: s },
      })),
    );
    return index;
  }, [sightings]);

  // Recomputes on every viewport change and whenever the index updates.
  // If the viewport crosses the antimeridian (west > east), split the
  // query into two bboxes and merge — a single wrapped bbox breaks
  // supercluster's results.
  const clusters = useMemo(() => {
    const [west, south, east, north] = viewport.bounds;
    const zoom = Math.floor(viewport.zoom);
    if (west > east) {
      return [
        ...clusterIndex.getClusters([west, south, 180, north], zoom),
        ...clusterIndex.getClusters([-180, south, east, north], zoom),
      ];
    }
    return clusterIndex.getClusters(viewport.bounds, zoom);
  }, [clusterIndex, viewport]);

  const updateViewport = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    const b = map.getBounds();
    if (!b) return;
    setViewport({
      bounds: [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()],
      zoom: map.getZoom(),
    });
  }, []);

  const handleClusterClick = useCallback(
    (clusterId: number, longitude: number, latitude: number) => {
      const zoom = Math.min(
        clusterIndex.getClusterExpansionZoom(clusterId),
        20,
      );
      mapRef.current?.easeTo({ center: [longitude, latitude], zoom });
    },
    [clusterIndex],
  );

  if (!MAPBOX_TOKEN) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-[#0a0b0d]">
        <div className="text-center px-6">
          <p className="text-purple-400 text-lg font-bold">
            Mapbox token missing
          </p>
          <p className="text-gray-400 mt-2 text-sm">
            Set VITE_MAPBOX_TOKEN to load the map.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen w-screen" data-testid="map-container">
      <Map
        ref={mapRef}
        mapboxAccessToken={MAPBOX_TOKEN}
        initialViewState={{ ...SF_CENTER, zoom: 12 }}
        mapStyle="mapbox://styles/mapbox/dark-v11"
        style={{ width: "100%", height: "100%" }}
        onLoad={updateViewport}
        onMoveEnd={updateViewport}
      >
        {clusters.map((feature) => {
          const [lng, lat] = feature.geometry.coordinates;

          if ("cluster" in feature.properties && feature.properties.cluster) {
            const { cluster_id: clusterId, point_count: pointCount } =
              feature.properties;
            return (
              <Marker
                key={`cluster-${clusterId}`}
                longitude={lng}
                latitude={lat}
                anchor="bottom"
              >
                <div
                  onClick={() => handleClusterClick(clusterId, lng, lat)}
                  role="button"
                  aria-label={`Cluster of ${pointCount} sightings`}
                >
                  <RatMarker
                    type={pointCount > 10 ? "rat-king" : "rat-cluster"}
                    count={pointCount}
                  />
                </div>
              </Marker>
            );
          }

          const { sighting } = feature.properties;
          return (
            <Marker
              key={sighting.id}
              longitude={lng}
              latitude={lat}
              anchor="bottom"
            >
              <RatMarker type="rat" />
            </Marker>
          );
        })}
      </Map>
    </div>
  );
}
