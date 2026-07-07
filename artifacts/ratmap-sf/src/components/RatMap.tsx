import { useEffect, useState } from "react";
import Map, { Marker } from "react-map-gl/mapbox";
import "mapbox-gl/dist/mapbox-gl.css";
import RatMarker from "./RatMarker";

const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_TOKEN as string | undefined;

const SF_CENTER = { longitude: -122.4194, latitude: 37.7749 };

interface TestMarker {
  id: string;
  longitude: number;
  latitude: number;
  type: "rat" | "rat-king";
}

export default function RatMap() {
  const [markers, setMarkers] = useState<TestMarker[]>([]);

  useEffect(() => {
    setMarkers([
      { id: "test-rat-1", longitude: -122.4148, latitude: 37.7599, type: "rat" },
      { id: "test-rat-2", longitude: -122.447, latitude: 37.7699, type: "rat" },
      {
        id: "test-rat-king",
        longitude: -122.4133,
        latitude: 37.7837,
        type: "rat-king",
      },
    ]);
  }, []);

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
        mapboxAccessToken={MAPBOX_TOKEN}
        initialViewState={{ ...SF_CENTER, zoom: 12 }}
        mapStyle="mapbox://styles/mapbox/dark-v11"
        style={{ width: "100%", height: "100%" }}
      >
        {markers.map((m) => (
          <Marker
            key={m.id}
            longitude={m.longitude}
            latitude={m.latitude}
            anchor="bottom"
          >
            <RatMarker type={m.type} count={m.type === "rat-king" ? 12 : undefined} />
          </Marker>
        ))}
      </Map>
    </div>
  );
}
