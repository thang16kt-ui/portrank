export interface AisPoint { coord: [number, number]; timestamp: string }
export interface AisVessel {
  mmsi: string; imo?: string; name?: string; shipType?: number;
  coord?: [number, number]; timestamp?: string; receivedAt?: string;
  speedKnots?: number; course?: number; destination?: string;
  source: 'aisstream' | 'digitraffic'; trail: AisPoint[];
}
export interface AisResponse {
  status: 'ok' | 'waiting' | 'unavailable'; vessel?: AisVessel;
  message: string; globalConfigured: boolean; coverage: string;
}
export function aisAge(timestamp?: string, now = Date.now()) {
  const ms = Date.parse(timestamp ?? '');
  return Number.isFinite(ms) ? Math.max(0, now - ms) : Infinity;
}
export function validVesselId(value: string) { return /^\d{9}$/.test(value) || /^\d{7}$/.test(value); }

/** Never join a receiver gap or an implausible jump into a claimed real vessel track. */
export function aisTrailSegments(trail: AisPoint[]): [number, number][][] {
  const out: [number, number][][] = [];
  for (const [index, point] of trail.entries()) {
    const prev = out.at(-1)?.at(-1);
    const previousPoint = trail[index - 1];
    const seconds = previousPoint ? (Date.parse(point.timestamp) - Date.parse(previousPoint.timestamp)) / 1000 : 0;
    const distance = prev ? Math.hypot((((point.coord[0] - prev[0] + 540) % 360) - 180) * Math.cos(point.coord[1] * Math.PI / 180), point.coord[1] - prev[1]) * 111 : 0;
    if (!prev || seconds <= 0 || seconds > 1800 || distance / (seconds / 3600) > 110) out.push([point.coord]);
    else out[out.length - 1].push(point.coord);
  }
  return out.filter((s) => s.length > 1);
}
