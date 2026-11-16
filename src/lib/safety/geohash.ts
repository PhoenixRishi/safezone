/** Fixed six-character geohash zones (~0.6 x 1.2 km near the equator).
 * Never expose the original coordinate to a community API response.
 */
const ALPHABET = "0123456789bcdefghjkmnpqrstuvwxyz";

export function encodeZone(latitude: number, longitude: number): string {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) ||
      latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
    throw new RangeError("Invalid latitude/longitude");
  }
  const latRange: [number, number] = [-90, 90];
  const lonRange: [number, number] = [-180, 180];
  let value = 0;
  let bit = 0;
  let result = "";
  let longitudeBit = true;
  while (result.length < 6) {
    const range = longitudeBit ? lonRange : latRange;
    const mid = (range[0] + range[1]) / 2;
    const coordinate = longitudeBit ? longitude : latitude;
    value = (value << 1) | (coordinate >= mid ? 1 : 0);
    if (coordinate >= mid) range[0] = mid;
    else range[1] = mid;
    longitudeBit = !longitudeBit;
    bit++;
    if (bit === 5) {
      result += ALPHABET[value];
      bit = 0;
      value = 0;
    }
  }
  return result;
}

export function decodeZoneBounds(geohash: string) {
  if (!/^[0123456789bcdefghjkmnpqrstuvwxyz]{6}$/.test(geohash)) {
    throw new RangeError("Invalid six-character geohash");
  }
  const lat: [number, number] = [-90, 90];
  const lon: [number, number] = [-180, 180];
  let longitudeBit = true;
  for (const char of geohash) {
    const index = ALPHABET.indexOf(char);
    for (let bit = 4; bit >= 0; bit--) {
      const range = longitudeBit ? lon : lat;
      const mid = (range[0] + range[1]) / 2;
      if (index & (1 << bit)) range[0] = mid;
      else range[1] = mid;
      longitudeBit = !longitudeBit;
    }
  }
  return { west: lon[0], east: lon[1], south: lat[0], north: lat[1] };
}
