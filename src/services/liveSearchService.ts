import { Capacitor } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';

export interface LivePlaceCandidate {
  name: string;
  category: string;
  address: string;
  lat: number;
  lon: number;
  distanceKm?: number;
  mapsUrl: string;
}

export interface LiveGeoContext {
  lat: number;
  lon: number;
  label: string;
  weatherSummary?: string;
  nearbyPlaces: LivePlaceCandidate[];
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function buildGoogleMapsSearchUrl(query: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export function buildGoogleMapsDirectionsUrl(lat: number, lon: number, label?: string): string {
  const dest = label ? `${label} ${lat},${lon}` : `${lat},${lon}`;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dest)}`;
}

export async function getDeviceCoords(): Promise<{ lat: number; lon: number } | null> {
  try {
    if (Capacitor.isNativePlatform()) {
      const perm = await Geolocation.requestPermissions().catch(() => null);
      if (perm?.location === 'denied') return null;
      const pos = await Geolocation.getCurrentPosition({
        enableHighAccuracy: false,
        timeout: 7000,
      });
      return { lat: pos.coords.latitude, lon: pos.coords.longitude };
    }
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      return await new Promise((resolve) => {
        navigator.geolocation.getCurrentPosition(
          (pos) => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
          () => resolve(null),
          { enableHighAccuracy: false, timeout: 6500, maximumAge: 180_000 }
        );
      });
    }
  } catch {}
  return null;
}

export async function geocodePlaceName(
  query: string
): Promise<{ lat: number; lon: number; label: string } | null> {
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(
      query
    )}`;
    const res = await fetch(url, {
      headers: { Accept: 'application/json' },
    });
    const list: any[] = await res.json();
    if (Array.isArray(list) && list[0]?.lat && list[0]?.lon) {
      return {
        lat: Number(list[0].lat),
        lon: Number(list[0].lon),
        label: String(list[0].display_name || query),
      };
    }
  } catch {}
  return null;
}

export async function reverseGeocode(lat: number, lon: number): Promise<string> {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}`;
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    const data: any = await res.json();
    if (data?.display_name) return String(data.display_name);
  } catch {}
  return `${lat.toFixed(4)}, ${lon.toFixed(4)}`;
}

export async function fetchOpenMeteoWeather(lat: number, lon: number): Promise<string | undefined> {
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,precipitation,weather_code&timezone=auto`;
    const res = await fetch(url);
    const data: any = await res.json();
    const c = data?.current;
    if (!c) return undefined;
    const temp = c.temperature_2m;
    const rain = Number(c.precipitation || 0) > 0 ? 'light rain/wet outside' : 'dry/clear';
    return `${temp}°C (${rain})`;
  } catch {
    return undefined;
  }
}

export async function fetchNearbyPlacesOSM(
  lat: number,
  lon: number,
  radiusMeters = 2800
): Promise<LivePlaceCandidate[]> {
  try {
    const query = `[out:json][timeout:8];(node["amenity"~"restaurant|cafe|fast_food|ice_cream|cinema|park"](around:${radiusMeters},${lat},${lon});node["leisure"~"park|garden"](around:${radiusMeters},${lat},${lon});way["amenity"~"restaurant|cafe|park"](around:${radiusMeters},${lat},${lon}););out center 24;`;
    const res = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `data=${encodeURIComponent(query)}`,
    });
    const data: any = await res.json();
    const elements: any[] = data?.elements || [];
    const seen = new Set<string>();
    const results: LivePlaceCandidate[] = [];

    for (const el of elements) {
      const tags = el.tags || {};
      const name = (tags.name || '').trim();
      if (!name) continue;
      const key = name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);

      const pLat = Number(el.lat ?? el.center?.lat);
      const pLon = Number(el.lon ?? el.center?.lon);
      if (Number.isNaN(pLat) || Number.isNaN(pLon)) continue;

      const cat = tags.cuisine || tags.amenity || tags.leisure || 'spot';
      const street = [tags['addr:street'], tags['addr:suburb'] || tags['addr:city']]
        .filter(Boolean)
        .join(', ');
      results.push({
        name,
        category: String(cat).replace(/_/g, ' '),
        address: street || 'Nearby landmark',
        lat: pLat,
        lon: pLon,
        distanceKm: Number(haversineKm(lat, lon, pLat, pLon).toFixed(2)),
        mapsUrl: buildGoogleMapsDirectionsUrl(pLat, pLon, name),
      });
    }

    return results
      .sort((a, b) => (a.distanceKm ?? 99) - (b.distanceKm ?? 99))
      .slice(0, 12);
  } catch {
    return [];
  }
}

export async function fetchLiveWorldHeadlineHint(query: string): Promise<string[]> {
  try {
    const clean = query.trim().slice(0, 100);
    if (!clean) return [];
    const url = `https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(
      clean
    )}&limit=4&namespace=0&format=json&origin=*`;
    const res = await fetch(url);
    const data: any = await res.json();
    const titles: string[] = Array.isArray(data?.[1]) ? data[1] : [];
    const descs: string[] = Array.isArray(data?.[2]) ? data[2] : [];
    return titles
      .map((t, i) => (descs[i] ? `${t}: ${descs[i]}` : t))
      .filter(Boolean)
      .slice(0, 4);
  } catch {
    return [];
  }
}

/**
 * Resolves either a user-mentioned destination (e.g. "Malinta, Valenzuela", "Tagaytay")
 * or the user's live GPS location, plus live weather & real nearby OpenStreetMap spots.
 */
export async function gatherLiveGeoContext(userPrompt: string): Promise<LiveGeoContext | null> {
  const lower = userPrompt.toLowerCase();
  const wantsLocation =
    /(near me|malapit|dito|saan|san |kainan|date spot|puntahan|maligaw|ligaw|lost|directions|papunta|route|sakay|commute|weather|rain|malinta|valenzuela|manila|qc|quezon|makati|bgc|tagaytay|pasig|alabang|marikina|pasay|cebu|davao)/i.test(
      lower
    );
  if (!wantsLocation) return null;

  // Try extracting an explicit destination phrase first
  const placeMatch = userPrompt.match(
    /(?:sa|in|at|near|around|papunta(?:\s+sa)?|punta(?:\s+kami)?\s+sa|to)\s+([A-Za-z0-9\s,'-]{3,38})/i
  );
  const explicitPlace = placeMatch?.[1]
    ?.replace(/\b(ano|masarap|kainan|date|spot|ngayon|today|tomorrow|bukas|mamaya)\b.*/i, '')
    .trim();

  let coords: { lat: number; lon: number } | null = null;
  let label = '';

  if (explicitPlace && explicitPlace.length >= 3 && !/^(me|dito|here)$/i.test(explicitPlace)) {
    const geo = await geocodePlaceName(`${explicitPlace}, Philippines`).then(
      (r) => r || geocodePlaceName(explicitPlace)
    );
    if (geo) {
      coords = { lat: geo.lat, lon: geo.lon };
      label = geo.label;
    }
  }

  if (!coords) {
    const gps = await getDeviceCoords();
    if (gps) {
      coords = gps;
      label = await reverseGeocode(gps.lat, gps.lon);
    }
  }

  if (!coords) return null;

  const [weatherSummary, nearbyPlaces] = await Promise.all([
    fetchOpenMeteoWeather(coords.lat, coords.lon),
    fetchNearbyPlacesOSM(coords.lat, coords.lon),
  ]);

  return {
    lat: coords.lat,
    lon: coords.lon,
    label,
    weatherSummary,
    nearbyPlaces,
  };
}
