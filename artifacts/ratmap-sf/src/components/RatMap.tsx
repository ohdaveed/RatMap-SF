import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Map, { Marker, type MapRef, type MapMouseEvent } from "react-map-gl/mapbox";
import "mapbox-gl/dist/mapbox-gl.css";
import Supercluster from "supercluster";
import {
  useListSightings,
  getListSightingsQueryKey,
  useCreateSighting,
  useGeocodeAddress,
  getGeocodeAddressQueryKey,
} from "@workspace/api-client-react";
import type { RatSighting, GeocodeResult } from "@workspace/api-client-react";
import RatMarker from "./RatMarker";
import { getReporterId } from "@/lib/reporter";
import { useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { useDebounce } from "@/hooks/use-debounce";
import { Search, Loader2, MapPin } from "lucide-react";

const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_TOKEN as string | undefined;

const SF_CENTER = { longitude: -122.4194, latitude: 37.7749 };

type SightingProperties = { sighting: RatSighting };

type ViewportState = {
  bounds: [number, number, number, number];
  zoom: number;
};

const WORLD_BOUNDS: [number, number, number, number] = [-180, -85, 180, 85];

function SuccessOverlay({ visible }: { visible: boolean }) {
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 z-50 flex items-center justify-center pointer-events-none bg-[#0a0b0d]/60 backdrop-blur-sm"
        >
          <motion.div
            initial={{ scale: 0.5, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.8, opacity: 0, y: -20 }}
            transition={{ type: "spring", damping: 15 }}
            className="flex flex-col items-center bg-[#1c1e22]/90 p-8 rounded-3xl border border-purple-500/50 shadow-[0_0_50px_rgba(168,85,247,0.3)]"
          >
            <div className="w-20 h-20 rounded-full bg-purple-500/20 flex items-center justify-center mb-6 shadow-[0_0_30px_rgba(168,85,247,0.5)] border border-purple-400">
              <svg viewBox="0 0 24 24" className="w-10 h-10 text-purple-300 drop-shadow-[0_0_8px_rgba(168,85,247,0.8)]" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 6 9 17l-5-5"/>
              </svg>
            </div>
            <h2 className="text-3xl font-black text-white drop-shadow-md uppercase tracking-widest">Logged</h2>
            <p className="text-purple-400 mt-2 font-bold tracking-wide">The city thanks you, Hunter.</p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default function RatMap() {
  const mapRef = useRef<MapRef | null>(null);
  const queryClient = useQueryClient();
  const createSighting = useCreateSighting();
  
  const [viewport, setViewport] = useState<ViewportState>({
    bounds: WORLD_BOUNDS,
    zoom: 12,
  });

  const [isReporting, setIsReporting] = useState(false);
  const [draftLocation, setDraftLocation] = useState<{lat: number, lng: number} | null>(null);
  const [showSuccess, setShowSuccess] = useState(false);
  const successTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (successTimeoutRef.current) clearTimeout(successTimeoutRef.current);
    };
  }, []);

  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearchQuery = useDebounce(searchQuery, 300);
  const [isSearchFocused, setIsSearchFocused] = useState(false);

  const { data: searchResults, isLoading: isSearchLoading } = useGeocodeAddress(
    { q: debouncedSearchQuery },
    {
      query: {
        enabled: debouncedSearchQuery.length >= 3,
        queryKey: getGeocodeAddressQueryKey({ q: debouncedSearchQuery }),
      },
    }
  );

  const handleSelectAddress = useCallback((result: GeocodeResult) => {
    setDraftLocation({ lat: result.lat, lng: result.lng });
    mapRef.current?.easeTo({ center: [result.lng, result.lat], zoom: 16, duration: 1000 });
    setSearchQuery("");
    setIsSearchFocused(false);
  }, []);

  const { data: sightings = [] } = useListSightings({
    query: {
      refetchInterval: 30_000,
      queryKey: getListSightingsQueryKey(),
    },
  });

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

  const handleMapClick = useCallback((e: MapMouseEvent) => {
    if (!isReporting) return;
    setDraftLocation({
      lat: e.lngLat.lat,
      lng: e.lngLat.lng,
    });
  }, [isReporting]);

  const handleDragEnd = useCallback((e: { lngLat: { lat: number; lng: number } }) => {
    setDraftLocation({
      lat: e.lngLat.lat,
      lng: e.lngLat.lng,
    });
  }, []);

  const handleSubmit = useCallback(() => {
    if (!draftLocation) return;
    createSighting.mutate({
      data: {
        lat: draftLocation.lat,
        lng: draftLocation.lng,
        reporter: getReporterId()
      }
    }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListSightingsQueryKey() });
        setIsReporting(false);
        setDraftLocation(null);
        setShowSuccess(true);
        if (successTimeoutRef.current) clearTimeout(successTimeoutRef.current);
        successTimeoutRef.current = setTimeout(() => setShowSuccess(false), 2500);
      }
    });
  }, [draftLocation, createSighting, queryClient]);

  const handleCancel = useCallback(() => {
    setIsReporting(false);
    setDraftLocation(null);
    setSearchQuery("");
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
    <div className="h-screen w-screen relative overflow-hidden" data-testid="map-container">
      <Map
        ref={mapRef}
        mapboxAccessToken={MAPBOX_TOKEN}
        initialViewState={{ ...SF_CENTER, zoom: 12 }}
        mapStyle="mapbox://styles/mapbox/dark-v11"
        style={{ width: "100%", height: "100%" }}
        onLoad={updateViewport}
        onMoveEnd={updateViewport}
        onClick={handleMapClick}
        cursor={isReporting ? "crosshair" : "grab"}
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
                  onClick={(e) => {
                    e.stopPropagation();
                    handleClusterClick(clusterId, lng, lat);
                  }}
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

        {draftLocation && (
          <Marker
            longitude={draftLocation.lng}
            latitude={draftLocation.lat}
            anchor="bottom"
            draggable={isReporting}
            onDragEnd={handleDragEnd}
          >
            <div className="relative">
              <div className="absolute inset-0 bg-purple-500 rounded-full animate-ping opacity-50 scale-150" />
              <RatMarker type="rat" />
            </div>
          </Marker>
        )}
      </Map>

      <div className="absolute top-0 left-0 right-0 p-6 pointer-events-none z-10 flex justify-between items-start bg-gradient-to-b from-[#0a0b0d]/80 to-transparent pb-20">
        <div>
          <h1 className="text-3xl font-black text-white drop-shadow-md tracking-widest uppercase">RatMap<span className="text-purple-500">SF</span></h1>
          <p className="text-purple-300/80 font-bold text-sm uppercase tracking-wider">Midnight Patrol</p>
        </div>
        <div className="bg-[#1c1e22]/80 backdrop-blur-md border border-purple-500/30 px-4 py-2 rounded-2xl shadow-[0_0_20px_rgba(168,85,247,0.15)] pointer-events-auto">
          <p className="text-white font-black text-xl">{sightings.length} <span className="text-purple-400 text-sm tracking-wide">TARGETS</span></p>
        </div>
      </div>

      <AnimatePresence>
        {!isReporting ? (
          <motion.div 
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 100, opacity: 0 }}
            className="absolute bottom-8 left-1/2 -translate-x-1/2 z-10"
          >
            <button 
              onClick={() => setIsReporting(true)}
              className="group relative flex items-center gap-3 px-10 py-5 bg-[#0a0b0d] border border-purple-500/50 rounded-full text-purple-400 font-black text-lg uppercase tracking-wider shadow-[0_0_30px_rgba(168,85,247,0.2)] hover:shadow-[0_0_50px_rgba(168,85,247,0.4)] hover:scale-105 transition-all duration-300"
            >
              <span className="relative z-10">Report Target</span>
              <div className="absolute inset-0 rounded-full bg-purple-500/10 blur-md group-hover:bg-purple-500/20 transition-colors"></div>
            </button>
          </motion.div>
        ) : (
          <motion.div
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            className="absolute bottom-0 left-0 right-0 z-10 p-6 pb-8 bg-[#0a0b0d]/95 backdrop-blur-xl border-t border-purple-500/30 rounded-t-[2rem] shadow-[0_-10px_40px_rgba(0,0,0,0.5)]"
          >
            <div className="max-w-md mx-auto flex flex-col items-center">
              <h3 className="text-2xl font-black text-white mb-2 uppercase tracking-wide">
                {draftLocation ? "Confirm Target" : "Pinpoint Target"}
              </h3>
              <p className="text-purple-300/70 text-sm font-bold mb-6 text-center">
                {draftLocation ? "Drag the pin to adjust if needed." : "Tap anywhere on the map to place a pin or enter coordinates."}
              </p>

              {!draftLocation && (
                <div className="w-full relative mb-6">
                  <div className="relative flex items-center">
                    <Search className="absolute left-4 w-5 h-5 text-purple-400/50" />
                    <input
                      type="text"
                      placeholder="ENTER ADDRESS OR INTERSECTION"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      onFocus={() => setIsSearchFocused(true)}
                      onBlur={() => {
                        // Small delay to allow click on suggestion to register
                        setTimeout(() => setIsSearchFocused(false), 200);
                      }}
                      className="w-full bg-[#1c1e22] border border-purple-500/30 rounded-2xl py-4 pl-12 pr-12 text-white placeholder:text-white/30 focus:outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-all font-bold tracking-wider text-sm uppercase"
                    />
                    {isSearchLoading && (
                      <Loader2 className="absolute right-4 w-5 h-5 text-purple-400 animate-spin" />
                    )}
                  </div>
                  
                  <AnimatePresence>
                    {isSearchFocused && debouncedSearchQuery.length >= 3 && (
                      <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 10 }}
                        className="absolute bottom-full mb-2 left-0 right-0 bg-[#1c1e22] border border-purple-500/30 rounded-2xl shadow-[0_-10px_30px_rgba(0,0,0,0.8)] overflow-hidden z-20 max-h-[40vh] overflow-y-auto"
                      >
                        {searchResults && searchResults.length > 0 ? (
                          <div className="flex flex-col">
                            {searchResults.map((result, i) => (
                              <button
                                key={i}
                                onClick={() => handleSelectAddress(result)}
                                className="flex items-center gap-3 w-full text-left px-4 py-4 hover:bg-purple-500/20 active:bg-purple-500/30 transition-colors border-b border-white/5 last:border-0 group"
                              >
                                <MapPin className="w-5 h-5 text-purple-500/70 group-hover:text-purple-400 shrink-0 transition-colors" />
                                <span className="text-white text-sm font-bold tracking-wide uppercase">{result.label}</span>
                              </button>
                            ))}
                          </div>
                        ) : !isSearchLoading ? (
                          <div className="p-6 text-center text-purple-300/50 text-sm font-bold tracking-widest uppercase">
                            No coordinates found
                          </div>
                        ) : null}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}

              {createSighting.isError && (
                <p className="text-red-400 text-sm font-bold mb-4 text-center" role="alert">
                  Transmission failed. Check your connection and try again.
                </p>
              )}
              
              <div className="flex gap-4 w-full">
                <button 
                  onClick={handleCancel}
                  className="flex-1 py-4 px-6 rounded-2xl bg-[#1c1e22] border border-white/10 text-white font-bold tracking-wide hover:bg-white/5 transition-colors uppercase"
                >
                  Abort
                </button>
                <button 
                  onClick={handleSubmit}
                  disabled={!draftLocation || createSighting.isPending}
                  className="flex-[2] py-4 px-6 rounded-2xl bg-purple-600 hover:bg-purple-500 disabled:bg-purple-900/50 disabled:text-purple-300/50 disabled:cursor-not-allowed text-white font-black tracking-wider uppercase shadow-[0_0_20px_rgba(168,85,247,0.4)] hover:shadow-[0_0_30px_rgba(168,85,247,0.6)] transition-all flex items-center justify-center gap-2"
                >
                  {createSighting.isPending ? "Logging..." : "Log Sighting"}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <SuccessOverlay visible={showSuccess} />
    </div>
  );
}
