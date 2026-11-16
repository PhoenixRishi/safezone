"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import type { GeoJSONSource, Map as MapLibreMap, Marker } from "maplibre-gl";
import type { FeatureCollection, Point as GeoPoint, Polygon as GeoPolygon } from "geojson";
import Link from "next/link";
import { LocateFixed, Send, ShieldAlert, MapPinned, RefreshCw, Info } from "lucide-react";
import type { ReportInput } from "@/lib/safety/validation";

type Point = { latitude: number; longitude: number };
type Zone = { zone_id: string; polygon: { type: "Polygon"; coordinates: number[][][] }; longitude: number; latitude: number; level: "low" | "medium" | "high" | "critical" };
type ZoneData = { zones: Zone[]; privacy: string };
type Category = ReportInput["category"];
type Severity = ReportInput["severity"];
type Period = ReportInput["period"];
type MapFilter = { category: Category | "all"; period: Period | "all" };

const CATEGORY_LABELS: Record<Category, string> = {
  harassment: "Harassment", stalking: "Stalking", assault: "Assault", poor_lighting: "Poor lighting",
  isolated_area: "Isolated area", other: "Other",
};
const COLORS = { low: "#eab308", medium: "#f97316", high: "#e11d48", critical: "#7f1d1d" };
const emptyGeoJSON: FeatureCollection = { type: "FeatureCollection", features: [] };

export function SafetyMap({ tileKey, canReport }: { tileKey: string; canReport: boolean }) {
  const holder = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markerRef = useRef<Marker | null>(null);
  const refreshRef = useRef<() => void>(() => undefined);
  const currentFetchRef = useRef<AbortController | null>(null);
  const filtersRef = useRef<MapFilter>({ category: "all", period: "all" });
  const [filters, setFilters] = useState<MapFilter>({ category: "all", period: "all" });
  const [point, setPoint] = useState<Point | null>(null);
  const [manualLat, setManualLat] = useState("");
  const [manualLon, setManualLon] = useState("");
  const [category, setCategory] = useState<Category>("harassment");
  const [severity, setSeverity] = useState<Severity>("uneasy");
  const [period, setPeriod] = useState<Period>("night");
  const [note, setNote] = useState("");
  const [anonymous, setAnonymous] = useState(true);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [zonesShown, setZonesShown] = useState(0);
  const [mapError, setMapError] = useState("");
  const [formMessage, setFormMessage] = useState("");

  const reloadZones = useCallback(async () => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;
    const b = map.getBounds();
    const west = b.getWest(), east = b.getEast(), south = b.getSouth(), north = b.getNorth();
    if (east <= west || north <= south || east - west > 5 || north - south > 5 || west < -180 || east > 180) {
      setMapError("Zoom in to see risk zones (maximum 5° viewport)." );
      setZonesShown(0);
      return;
    }
    currentFetchRef.current?.abort();
    const controller = new AbortController();
    currentFetchRef.current = controller;
    const query = new URLSearchParams({
      west: String(west), east: String(east), south: String(south), north: String(north),
      period: filtersRef.current.period, category: filtersRef.current.category,
    });
    setLoading(true);
    try {
      const response = await fetch(`/api/v1/zones?${query.toString()}`, { signal: controller.signal, cache: "no-store" });
      if (!response.ok) throw new Error("Risk data is unavailable right now");
      const data = await response.json() as ZoneData;
      if (!Array.isArray(data.zones)) throw new Error("Unexpected risk map data");
      const polygonData: FeatureCollection<GeoPolygon, { level: Zone["level"]; zone: string }> = {
        type: "FeatureCollection", features: data.zones.map(zone => ({
          type: "Feature", geometry: zone.polygon, properties: { level: zone.level, zone: zone.zone_id },
        })),
      };
      const heatData: FeatureCollection<GeoPoint, { level: Zone["level"] }> = {
        type: "FeatureCollection", features: data.zones.map(zone => ({
          type: "Feature", geometry: { type: "Point", coordinates: [zone.longitude, zone.latitude] },
          properties: { level: zone.level },
        })),
      };
      if (controller.signal.aborted) return;
      (map.getSource("risk-polygons") as GeoJSONSource | undefined)?.setData(polygonData);
      (map.getSource("risk-centers") as GeoJSONSource | undefined)?.setData(heatData);
      setZonesShown(data.zones.length);
      setMapError("");
    } catch (err) {
      if (!controller.signal.aborted) setMapError(err instanceof Error ? err.message : "Map unavailable");
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, []);
  useEffect(() => { refreshRef.current = () => { void reloadZones(); }; }, [reloadZones]);

  useEffect(() => {
    filtersRef.current = filters;
    refreshRef.current();
  }, [filters]);

  useEffect(() => {
    if (!holder.current || !tileKey) return;
    let disposed = false;
    let map: MapLibreMap | undefined;
    async function start() {
      const lib = await import("maplibre-gl");
      if (disposed || !holder.current) return;
      // MapLibre v6 uses a separate module worker. Load it from a same-origin,
      // unbundled public asset to avoid Turbopack's worker import rewriting.
      lib.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");
      map = new lib.Map({
        container: holder.current,
        style: `https://api.maptiler.com/maps/streets-v4/style.json?key=${encodeURIComponent(tileKey)}`,
        center: [77.5946, 12.9716], zoom: 11,
        attributionControl: false,
      });
      mapRef.current = map;
      map.addControl(new lib.NavigationControl({ showCompass: true }), "top-right");
      map.addControl(new lib.AttributionControl({ compact: false }), "bottom-right");
      map.on("error", () => setMapError("Map tiles could not be loaded. Check your MapTiler key and allowed domains."));
      map.on("load", () => {
        if (!map) return;
        map.addSource("risk-centers", { type: "geojson", data: emptyGeoJSON });
        map.addSource("risk-polygons", { type: "geojson", data: emptyGeoJSON });
        map.addLayer({ id: "zone-heat", type: "heatmap", source: "risk-centers", paint: {
          "heatmap-weight": ["match", ["get", "level"], "critical", 1, "high", 0.75, "medium", 0.5, 0.25],
          "heatmap-radius": ["interpolate", ["linear"], ["zoom"], 7, 18, 13, 38, 17, 65],
          "heatmap-intensity": 0.85,
          "heatmap-opacity": 0.48,
        } });
        map.addLayer({ id: "zone-fill", type: "fill", source: "risk-polygons", paint: {
          "fill-color": ["match", ["get", "level"], "critical", COLORS.critical, "high", COLORS.high, "medium", COLORS.medium, COLORS.low],
          "fill-opacity": 0.52,
        } });
        map.addLayer({ id: "zone-outline", type: "line", source: "risk-polygons", paint: { "line-color": "#0f172a", "line-opacity": 0.6, "line-width": 1.5 } });
        refreshRef.current();
      });
      map.on("moveend", () => refreshRef.current());
      map.on("click", (event) => {
        if (!map) return;
        const next = { latitude: event.lngLat.lat, longitude: event.lngLat.lng };
        setPoint(next);
        setManualLat(String(next.latitude)); setManualLon(String(next.longitude));
        if (markerRef.current) markerRef.current.remove();
        markerRef.current = new lib.Marker({ color: "#e11d48" }).setLngLat([next.longitude, next.latitude]).addTo(map);
      });
    }
    void start().catch(() => setMapError("Map could not be initialized"));
    return () => {
      disposed = true;
      currentFetchRef.current?.abort();
      markerRef.current?.remove();
      markerRef.current = null;
      mapRef.current = null;
      map?.remove();
    };
  }, [tileKey]);

  function selectManualPoint() {
    const latitude = Number(manualLat);
    const longitude = Number(manualLon);
    if (!manualLat.trim() || !manualLon.trim() || !Number.isFinite(latitude) || !Number.isFinite(longitude) ||
        latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
      setFormMessage("Enter valid latitude (-90 to 90) and longitude (-180 to 180).");
      return;
    }
    const next = { latitude, longitude };
    setPoint(next);
    mapRef.current?.flyTo({ center: [longitude, latitude], zoom: 15 });
    void import("maplibre-gl").then(({ Marker }) => {
      if (!mapRef.current) return;
      markerRef.current?.remove();
      markerRef.current = new Marker({ color: "#e11d48" }).setLngLat([longitude, latitude]).addTo(mapRef.current);
    });
    setFormMessage("Location selected. Review the coordinates before submitting.");
  }

  async function selectGpsLocation() {
    if (!navigator.geolocation) { setFormMessage("Geolocation is not supported by your browser."); return; }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const next = { latitude: position.coords.latitude, longitude: position.coords.longitude };
        setPoint(next);
        mapRef.current?.flyTo({ center: [next.longitude, next.latitude], zoom: 15 });
        setManualLat(String(next.latitude)); setManualLon(String(next.longitude));
        void import("maplibre-gl").then(({ Marker }) => {
          if (!mapRef.current) return;
          markerRef.current?.remove();
          markerRef.current = new Marker({ color: "#e11d48" }).setLngLat([next.longitude, next.latitude]).addTo(mapRef.current);
        });
        // GPS coordinates remain in this browser until the user explicitly submits.
        setFormMessage("Location selected. Review it before submitting.");
      },
      () => setFormMessage("Location unavailable. You can tap a point on the map instead."),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
    );
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!point || busy) return;
    setBusy(true); setFormMessage("");
    try {
      const response = await fetch("/api/v1/reports", {
        method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...point, category, severity, period, note, anonymous }),
      });
      const body = await response.json() as { error?: string; message?: string };
      if (!response.ok) throw new Error(body.error ?? "Could not save report");
      setFormMessage(body.message ?? "Report saved");
      setNote(""); setPoint(null);
      markerRef.current?.remove(); markerRef.current = null;
      refreshRef.current();
    } catch (error) {
      setFormMessage(error instanceof Error ? error.message : "Report failed");
    } finally { setBusy(false); }
  }

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.7fr)_minmax(300px,1fr)]">
      <section aria-label="Area risk map and filters" className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap gap-3 border-b border-slate-200 p-4 dark:border-slate-800">
          <label className="flex-1 text-sm font-semibold" htmlFor="filter-period">Time of day
            <select id="filter-period" className="mt-1 block w-full rounded-lg border border-slate-400 bg-white px-3 py-2 text-slate-900 dark:bg-slate-950 dark:text-white" value={filters.period} onChange={e => setFilters(f => ({...f, period: e.target.value as MapFilter["period"]}))}>
              <option value="all">Day and night</option><option value="day">Day</option><option value="night">Night</option>
            </select>
          </label>
          <label className="flex-1 text-sm font-semibold" htmlFor="filter-category">Category
            <select id="filter-category" className="mt-1 block w-full rounded-lg border border-slate-400 bg-white px-3 py-2 text-slate-900 dark:bg-slate-950 dark:text-white" value={filters.category} onChange={e => setFilters(f => ({...f, category: e.target.value as MapFilter["category"]}))}>
              <option value="all">All categories</option>{Object.entries(CATEGORY_LABELS).map(([value,label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
        </div>
        <div className="relative h-[420px] min-h-[300px] bg-slate-200 dark:bg-slate-800 sm:h-[540px]">
          {tileKey ? <div ref={holder} className="h-full w-full" role="region" aria-label="Interactive map; use the reporting form to select an incident location" /> :
            <div className="flex h-full items-center justify-center p-6 text-center"><p>Map tiles are not configured. Set NEXT_PUBLIC_MAPTILER_KEY in your environment and restart the app.</p></div>}
          {loading && <span role="status" className="absolute left-3 top-3 rounded bg-white px-3 py-1 text-sm text-slate-900 shadow">Updating risk zones...</span>}
          <button type="button" onClick={() => void selectGpsLocation()} className="absolute bottom-12 left-3 inline-flex items-center gap-2 rounded-lg bg-white px-3 py-2 text-sm font-bold text-slate-900 shadow focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600"><LocateFixed size={17}/> Use my GPS</button>
        </div>
        <div className="space-y-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <p aria-live="polite">{zonesShown} corroborated zone{zonesShown === 1 ? "" : "s"} in view</p>
            <button className="inline-flex items-center gap-1 text-rose-700 underline dark:text-rose-300" type="button" onClick={() => refreshRef.current()}><RefreshCw size={15}/> Refresh</button>
          </div>
          {mapError && <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">{mapError}</p>}
          <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs font-semibold" aria-label="Risk level legend">
            {(Object.entries(COLORS) as Array<[keyof typeof COLORS,string]>).map(([name,color]) => <span className="inline-flex items-center gap-1.5 capitalize" key={name}><span aria-hidden="true" className="inline-block h-3.5 w-3.5 rounded-sm border border-slate-500" style={{backgroundColor:color}} />{name}</span>)}
          </div>
          <p className="text-xs leading-5 text-slate-600 dark:text-slate-300">Privacy threshold: at least 3 different people per zone and filter. Empty areas mean insufficient public information, not confirmed safety. MapTiler receives map viewport tile requests.</p>
        </div>
      </section>
      <section aria-labelledby="report-title" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
        <div className="flex items-center gap-2"><MapPinned className="h-6 w-6 text-rose-600" aria-hidden="true"/><h2 id="report-title" className="text-xl font-extrabold">Report an unsafe place</h2></div>
        <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">Tap the map or use GPS to choose the location. Only corroborated area risk is public; your exact point and note are private.</p>
        {!canReport ? <div className="mt-5 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 dark:bg-amber-950/30 dark:text-amber-200"><ShieldAlert className="mb-2" size={20}/> Sign in and verify your email before reporting. <Link className="font-bold underline" href="/login">Log in</Link></div> : null}
        <form onSubmit={submit} className="mt-5 space-y-4">
          <div className="rounded-lg bg-slate-100 p-3 text-sm dark:bg-slate-800" aria-live="polite">
            <strong>Selected location:</strong> {point ? `${point.latitude.toFixed(5)}, ${point.longitude.toFixed(5)} (private)` : "Tap the map, use GPS, or enter coordinates"}
          </div>
          <fieldset className="rounded-lg border border-slate-300 p-3 dark:border-slate-700">
            <legend className="px-1 text-sm font-semibold">Keyboard-accessible location selection</legend>
            <div className="grid grid-cols-2 gap-3">
              <label className="text-sm" htmlFor="manual-lat">Latitude
                <input id="manual-lat" type="number" step="any" min={-90} max={90} value={manualLat} onChange={e=>setManualLat(e.target.value)} placeholder="12.9716" className="mt-1 w-full rounded-lg border border-slate-400 bg-white px-2 py-2 text-slate-900 dark:bg-slate-950 dark:text-white"/>
              </label>
              <label className="text-sm" htmlFor="manual-lon">Longitude
                <input id="manual-lon" type="number" step="any" min={-180} max={180} value={manualLon} onChange={e=>setManualLon(e.target.value)} placeholder="77.5946" className="mt-1 w-full rounded-lg border border-slate-400 bg-white px-2 py-2 text-slate-900 dark:bg-slate-950 dark:text-white"/>
              </label>
            </div>
            <button type="button" onClick={selectManualPoint} className="mt-3 rounded-lg border border-slate-400 px-3 py-2 text-sm font-bold hover:bg-slate-100 dark:hover:bg-slate-800">Select coordinates</button>
          </fieldset>
          <label className="block text-sm font-semibold" htmlFor="report-category">Category
            <select id="report-category" required className="mt-1 w-full rounded-lg border border-slate-400 bg-white px-3 py-2.5 text-slate-900 dark:bg-slate-950 dark:text-white" value={category} onChange={e=>setCategory(e.target.value as Category)}>
              {Object.entries(CATEGORY_LABELS).map(([value,label])=><option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="block text-sm font-semibold" htmlFor="report-severity">How unsafe did you feel?
            <select id="report-severity" className="mt-1 w-full rounded-lg border border-slate-400 bg-white px-3 py-2.5 text-slate-900 dark:bg-slate-950 dark:text-white" value={severity} onChange={e=>setSeverity(e.target.value as Severity)}>
              <option value="uneasy">Uneasy</option><option value="threatened">Threatened</option><option value="dangerous">Dangerous</option>
            </select>
          </label>
          <label className="block text-sm font-semibold" htmlFor="report-period">When did it happen?
            <select id="report-period" className="mt-1 w-full rounded-lg border border-slate-400 bg-white px-3 py-2.5 text-slate-900 dark:bg-slate-950 dark:text-white" value={period} onChange={e=>setPeriod(e.target.value as Period)}><option value="day">Day</option><option value="night">Night</option></select>
          </label>
          <label className="block text-sm font-semibold" htmlFor="report-note">Optional private note
            <textarea id="report-note" className="mt-1 min-h-24 w-full resize-y rounded-lg border border-slate-400 bg-white px-3 py-2.5 text-slate-900 dark:bg-slate-950 dark:text-white" maxLength={500} placeholder="Describe what made the area feel unsafe (do not include names or phone numbers)" value={note} onChange={e=>setNote(e.target.value)}/>
            <span className="text-xs font-normal text-slate-500 dark:text-slate-400">{note.length}/500 characters</span>
          </label>
          <label className="flex items-start gap-3 text-sm"><input type="checkbox" className="mt-1 h-4 w-4 accent-rose-600" checked={anonymous} onChange={e=>setAnonymous(e.target.checked)}/> Mark my report anonymous for any future community display</label>
          <button type="submit" disabled={!canReport || !point || busy} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-rose-700 px-4 py-3 font-bold text-white hover:bg-rose-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600 disabled:cursor-not-allowed disabled:opacity-60"><Send size={18}/>{busy ? "Submitting..." : "Submit private report"}</button>
          {formMessage && <p role="status" aria-live="polite" className="rounded-lg border border-slate-300 p-3 text-sm dark:border-slate-700">{formMessage}</p>}
          <p className="flex items-start gap-2 text-xs leading-5 text-slate-500 dark:text-slate-400"><Info size={16} className="mt-0.5 shrink-0"/> One report per zone every 6 hours. Reports are retained for up to 90 days. The risk map is informational, not an emergency channel.</p>
        </form>
      </section>
    </div>
  );
}
