import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_FORM, useAppStore } from '../src/store/useAppStore';
import { inputFingerprint, planInputOf } from '../src/lib/actions';
import { COST_ITEMS } from '../src/config/incoterms';
import { finalize, type CostItem } from '../src/lib/plan';
import { computeDuty } from '../src/lib/duty';
import type { TariffEntry } from '../src/providers/TariffProvider';

beforeEach(() => useAppStore.setState({ form: { ...DEFAULT_FORM }, termNeedsSelection: false }));
describe('New PortRank input contracts', () => {
  it('requires an explicit valid term after switching FOB to road', () => {
    useAppStore.getState().setTerm('FOB', { silent: true });
    useAppStore.getState().setMode('road');
    expect(useAppStore.getState().form.term).toBe('FOB');
    expect(useAppStore.getState().termNeedsSelection).toBe(true);
    useAppStore.getState().setTerm('FCA', { silent: true });
    expect(useAppStore.getState().termNeedsSelection).toBe(false);
  });
  it('does not apply the cheapest FTA when the C/O form or origin is unknown', () => {
    const place = { kind: 'country' as const, country: 'VN', label: 'Việt Nam', countryName: 'Việt Nam', coord: [106, 10] as [number, number] };
    const f = { ...DEFAULT_FORM, mine: place, partner: { ...place, country: 'CN' }, hasCo: true, fta: '' };
    expect(planInputOf(f)?.hasCo).toBe(false);
    expect(planInputOf({ ...f, fta: 'ACFTA' })?.hasCo).toBe(false);
    expect(planInputOf({ ...f, fta: 'ACFTA', origin: 'CN' })?.hasCo).toBe(true);
  });
  it('marks a quote stale when price inclusions change', () => {
    expect(inputFingerprint(DEFAULT_FORM)).not.toBe(inputFingerprint({ ...DEFAULT_FORM, priceIncludes: [5, 6] }));
  });
  it('subtracts only declared included costs and does not silently use the selected Incoterm as the quoted price basis', () => {
    const place = { kind: 'country' as const, country: 'VN', label: 'Việt Nam', countryName: 'Việt Nam', coord: [106, 10] as [number, number] };
    const f = { ...DEFAULT_FORM, mine: place, partner: { ...place, country: 'JP' }, goodsValue: 10000, hs: '610130', priceIncludes: [5] };
    const items: CostItem[] = COST_ITEMS.map((c) => ({ n: c.n, amount: c.n === 5 ? 800 : 0, estimated: true, lines: [] }));
    const result = finalize(items, planInputOf(f)!, 'JP', null, false);
    expect(result.value.exw).toBe(9200);
    expect(result.value.exw + 800).toBe(10000);
  });
  it('basic tax scope excludes extra taxes but keeps a visible incomplete total', () => {
    const e: TariffEntry = { id: 'fixture', importCountry: 'VN', hs: '61013000', origin: '*', rateType: 'MFN', fta: '', dutyPct: 10, vatPct: 10, otherPct: 5, additionalPct: 20, source: 'fixture', effectiveDate: '2026-01-01', updatedAt: '2026-11-22', verified: false };
    const result = computeDuty('VN', 10000, 9000, e, true, undefined, { basicOnly: true, date: '2026-11-22' });
    expect(result.duty).toBe(1000); expect(result.vat).toBe(1100); expect(result.total).toBe(2100);
    expect(result.additional).toBe(0); expect(result.completeness).toBe('partial');
    expect(result.missing.join(' ')).toContain('Ngoài phạm vi');
  });
});
