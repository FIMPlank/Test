import type { Stop } from '../lib/backend/types'

/**
 * Mirror of supabase/migrations/*_seed_stops.sql (keep in sync!).
 * Used by demo mode and as an offline fallback.
 * Coordinates were sanity-checked against OpenStreetMap positions of each square/market;
 * Isartor was nudged ~45 m west onto the gate itself.
 */
export const SEED_STOPS: Stop[] = [
  { id: 1, order: 1, name: 'Chinesischer Turm', subtitle: 'Weihnachtsmarkt im Englischen Garten', lat: 48.1527, lng: 11.592, radius_m: 75 },
  { id: 2, order: 2, name: 'Mittelaltermarkt', subtitle: 'Wittelsbacherplatz', lat: 48.1437, lng: 11.5769, radius_m: 75 },
  { id: 3, order: 3, name: 'Residenz', subtitle: 'Weihnachtsdorf im Kaiserhof', lat: 48.1416, lng: 11.5792, radius_m: 75 },
  { id: 4, order: 4, name: 'Am Alten Hof', subtitle: 'Advent im Alten Hof', lat: 48.1381, lng: 11.5785, radius_m: 60 },
  { id: 5, order: 5, name: 'Marienplatz', subtitle: 'Münchner Christkindlmarkt', lat: 48.1373, lng: 11.5755, radius_m: 90 },
  { id: 6, order: 6, name: 'Viktualienmarkt', subtitle: 'Weihnachtsmarkt am Viktualienmarkt', lat: 48.1351, lng: 11.5762, radius_m: 75 },
  { id: 7, order: 7, name: 'Isartor', subtitle: 'Wintermarkt am Isartor', lat: 48.135, lng: 11.5821, radius_m: 75 },
  { id: 8, order: 8, name: 'Weißenburger Platz', subtitle: 'Haidhauser Weihnachtsmarkt', lat: 48.129, lng: 11.5955, radius_m: 75 },
  { id: 9, order: 9, name: 'ZIEL: Gans Woanders', subtitle: 'Pilgersheimer Str. 13', lat: 48.1195, lng: 11.5785, radius_m: 50 },
]
