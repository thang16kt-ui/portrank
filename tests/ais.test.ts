import { afterEach, describe, expect, it, vi } from 'vitest';
import { aisAge, aisTrailSegments, validVesselId, type AisVessel } from '../src/lib/ais';
import { handleAis, rememberPosition } from '../server/ais.mjs';

afterEach(() => { vi.unstubAllGlobals(); });
describe('AIS identity and real data boundaries', () => {
  it('accepts only exact MMSI / IMO lengths', () => {
    expect(validVesselId('636026627')).toBe(true);
    expect(validVesselId('9811000')).toBe(true);
    for (const id of ['1', '636026627x', '../foo', '1234567890']) expect(validVesselId(id)).toBe(false);
  });
  it('does not join gaps or impossible jumps into a real track', () => {
    const at = (minutes: number) => new Date(Date.UTC(2026, 10, 22, 10, minutes)).toISOString();
    const trail = [{ coord: [106, 10] as [number, number], timestamp: at(0) }, { coord: [106.01, 10], timestamp: at(1) }, { coord: [120, 20], timestamp: at(2) }, { coord: [120.01, 20], timestamp: at(40) }];
    expect(aisTrailSegments(trail as Parameters<typeof aisTrailSegments>[0])).toHaveLength(1);
    expect(aisTrailSegments(trail as Parameters<typeof aisTrailSegments>[0])[0]).toHaveLength(2);
    expect(aisAge(undefined)).toBe(Infinity);
  });
  it('retains latest recorded timestamp and rejects AIS unavailable coordinates', () => {
    const v: AisVessel = { mmsi: '636026627', coord: [110, 15], timestamp: new Date().toISOString(), source: 'aisstream', trail: [] };
    expect(rememberPosition(v)?.coord).toEqual([110, 15]);
    expect(rememberPosition({ ...v, coord: [181, 91] })).toBeNull();
    expect(rememberPosition({ ...v, coord: [111, 15], timestamp: '2025-01-01T00:00:00Z' })?.coord).toEqual([110, 15]);
  });
  it('never exposes the API key in configuration', async () => {
    const r = await handleAis(new URL('http://x/api/ais/config'), { AISSTREAM_API_KEY: 'fixture-secret' });
    expect(JSON.parse(r.body).globalConfigured).toBe(true);
    expect(r.body).not.toContain('fixture-secret');
  });
  it('does not manufacture a position for an absent vessel', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => ({ ok: true, json: async () => url.endsWith('vessels') ? [] : { features: [] } })));
    const r = await handleAis(new URL('http://x/api/ais/vessel?id=123456789'), {});
    expect(JSON.parse(r.body)).toMatchObject({ status: 'unavailable', globalConfigured: false });
    expect(JSON.parse(r.body).vessel).toBeUndefined();
  });
});
