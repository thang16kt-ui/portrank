import { useState } from 'react';
import { INCOTERMS, COST_ITEMS, termsForMode } from '../config/incoterms';
import { CARGO_LABEL, CONTAINER_LABEL } from '../config/pricing';
import { PRIORITY_LABEL } from '../config/weights';
import { COUNTRIES, ftasBetween } from '../data/countries';
import { CARRIERS } from '../data/carriers';
import { roadAvailability } from '../data/landBlocks';
import { runPlan } from '../lib/actions';
import { useAppStore } from '../store/useAppStore';
import { usePlannerLayout, type InputPanel } from '../store/usePlannerLayout';
import type { CargoType, ContainerType, Incoterm, Priority } from '../types';
import { deviceTimeZone, minimumDeparture } from '../lib/simulation';
import { useRoadConfig } from '../hooks/useRoadConfig';
import AddressInput from './AddressInput';
import HsInput from './HsInput';
import AisControls from './AisControls';

const CO_LABEL: Record<string, string> = { ACFTA: 'Mẫu E · ACFTA', ATIGA: 'Mẫu D / e-Form D · ATIGA', RCEP: 'Chứng từ xuất xứ RCEP', CPTPP: 'Chứng từ xuất xứ CPTPP', EVFTA: 'Chứng từ xuất xứ EVFTA', UKVFTA: 'Chứng từ xuất xứ UKVFTA', VKFTA: 'Mẫu VK · VKFTA', VJEPA: 'Mẫu VJ · VJEPA' };
function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="input-group"><h2>{title}</h2><div className="space-y-3">{children}</div></section>;
}
function Choice<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return <div className="input-segments" role="group" aria-label={label}>{options.map((o) => <button key={o.value} className={value === o.value ? 'selected' : ''} aria-pressed={value === o.value} onClick={() => onChange(o.value)}>{o.label}</button>)}</div>;
}

export default function Sidebar({ section }: { section: InputPanel }) {
  const f = useAppStore((s) => s.form), setForm = useAppStore((s) => s.setForm), appSet = useAppStore((s) => s.set);
  const setMode = useAppStore((s) => s.setMode), setTerm = useAppStore((s) => s.setTerm);
  const invalid = useAppStore((s) => s.termNeedsSelection), notice = useAppStore((s) => s.notice);
  const planning = useAppStore((s) => s.planning), error = useAppStore((s) => s.planError);
  const [knowsHs, setKnowsHs] = useState(true), [showVia, setShowVia] = useState(!!f.roadVia);
  const seller = f.role === 'seller' ? f.mine : f.partner, buyer = f.role === 'buyer' ? f.mine : f.partner;
  const road = roadAvailability(seller?.country, buyer?.country);
  const { config } = useRoadConfig(section === 'route' && f.mode === 'road');
  const ftas = f.origin && buyer?.country ? ftasBetween(f.origin, buyer.country) : [];
  const coStatus = f.coStatus ?? (f.hasCo ? 'yes' : 'no');
  const terms = termsForMode(f.mode);
  const setOrigin = (origin: string) => setForm({ origin, fta: '', hasCo: false });
  const apply = () => {
    if (f.mine && f.partner) void runPlan();
    else { useAppStore.getState().showToast('Đã giữ thông tin hàng. Tiếp tục chọn tuyến và điều kiện.'); usePlannerLayout.getState().open('route'); }
  };
  return <div className="planner-form">
    <div className="planner-form-scroll">
    {section === 'cargo' ? <>
      <Group title="Thông tin sản phẩm">
        <Choice label="Cách nhập mã HS" value={knowsHs ? 'known' : 'unknown'} onChange={(v) => setKnowsHs(v === 'known')} options={[{ value: 'known', label: 'Đã biết mã HS' }, { value: 'unknown', label: 'Chưa biết mã HS' }]} />
        <div><label className="lbl" htmlFor="goods-description">Mô tả hàng hóa</label><textarea id="goods-description" className="field" rows={2} placeholder="Tên hàng, chất liệu, công dụng…" value={f.hsDesc} onChange={(e) => setForm({ hsDesc: e.target.value })} /></div>
        <div><label className="lbl">{knowsHs ? 'Mã HS theo nước nhập' : 'Tra danh mục HS theo mã hoặc từ khóa tiếng Anh'}</label><HsInput value={f.hs} onChange={(hs) => setForm({ hs })} onPickDesc={(hsDesc) => !f.hsDesc && setForm({ hsDesc })} />
          <p className="input-help">Danh mục gợi ý HS6; cần đối chiếu mã chi tiết và mô tả theo nước nhập. Chưa chọn mã thì chưa tính được thuế.</p></div>
        <div className="input-grid"><div><label className="lbl" htmlFor="cargo-type">Loại hàng</label><select id="cargo-type" className="field" value={f.cargo} onChange={(e) => setForm({ cargo: e.target.value as CargoType })}>{(Object.keys(CARGO_LABEL) as CargoType[]).map((k) => <option key={k} value={k}>{CARGO_LABEL[k]}</option>)}</select></div>
          <div><label className="lbl" htmlFor="goods-condition">Tình trạng hàng</label><select id="goods-condition" className="field" value={f.goodsCondition ?? 'new'} onChange={(e) => setForm({ goodsCondition: e.target.value })}><option value="new">Mới</option><option value="used">Đã qua sử dụng</option><option value="unknown">Chưa rõ</option></select></div></div>
        <div><label className="lbl" htmlFor="origin-country">Nước xuất xứ / sản xuất</label><select id="origin-country" className="field" value={f.origin} onChange={(e) => setOrigin(e.target.value)}><option value="">Chưa rõ</option>{COUNTRIES.map((c) => <option key={c.iso2} value={c.iso2}>{c.name}</option>)}</select></div>
        <div className="input-grid"><div><label className="lbl" htmlFor="product-count">Số lượng sản phẩm</label><input id="product-count" type="number" min={0} className="field" value={f.dutyUnits || ''} onChange={(e) => setForm({ dutyUnits: Math.max(0, +e.target.value) })} /></div><div><label className="lbl" htmlFor="product-unit">Đơn vị</label><select id="product-unit" className="field" value={f.productUnit ?? 'Cái'} onChange={(e) => setForm({ productUnit: e.target.value })}>{['Cái', 'Chiếc', 'Đôi', 'Bộ', 'Kg', 'Lít'].map((x) => <option key={x}>{x}</option>)}</select></div></div>
        <div><label className="lbl" htmlFor="goods-value">Tổng giá trị hàng (USD)</label><input id="goods-value" type="number" min={0} step="any" className="field" value={f.goodsValue || ''} onChange={(e) => setForm({ goodsValue: Math.max(0, +e.target.value || 0) })} /></div>
        <details className="input-details"><summary>Giá đã gồm những khoản nào?</summary><p className="input-help">Không chọn = giá riêng hàng hóa. Chỉ đánh dấu khoản đã nằm trọn trong giá nhập để tránh cộng trùng.</p>
          {f.priceIncludes === undefined && <p className="input-warning">Báo giá đã lưu dùng cơ sở {f.valueTerm}. Chọn lại các khoản đã gồm để cập nhật cách tính.</p>}
          {COST_ITEMS.map((item) => <label key={item.n} className="input-check"><input type="checkbox" checked={f.priceIncludes?.includes(item.n) ?? false} onChange={(e) => setForm({ priceIncludes: e.target.checked ? [...(f.priceIncludes ?? []), item.n] : (f.priceIncludes ?? []).filter((n) => n !== item.n) })} />{item.label[f.mode]}</label>)}
        </details>
        <div className="input-grid"><div><label className="lbl" htmlFor="gross-weight">Khối lượng cả bì (kg)</label><input id="gross-weight" className="field" type="number" min={0} value={f.weightKg || ''} onChange={(e) => setForm({ weightKg: Math.max(0, +e.target.value || 0) })} /></div><div><label className="lbl" htmlFor="cargo-cbm">Thể tích (m³)</label><input id="cargo-cbm" className="field" type="number" min={0} step="any" value={f.cbm || ''} onChange={(e) => setForm({ cbm: Math.max(0, +e.target.value || 0) })} /></div></div>
        <details className="input-details"><summary>Thông tin bổ sung theo loại hàng</summary><div className="input-grid"><div><label className="lbl">Khối lượng tịnh (kg)</label><input className="field" aria-label="Khối lượng tịnh" type="number" min={0} value={f.netKg || ''} onChange={(e) => setForm({ netKg: Math.max(0, +e.target.value || 0) })} /></div><div><label className="lbl">Dung tích (lít)</label><input className="field" aria-label="Dung tích tính thuế" type="number" min={0} value={f.dutyLiters || ''} onChange={(e) => setForm({ dutyLiters: Math.max(0, +e.target.value || 0) })} /></div></div><label className="input-check"><input type="checkbox" checked={f.woodPallet} onChange={(e) => setForm({ woodPallet: e.target.checked })} /> Có pallet / bao bì gỗ</label></details>
      </Group>
      <Group title="Chứng từ xuất xứ (C/O)">
        <Choice label="Chứng từ xuất xứ" value={coStatus} onChange={(coStatus) => setForm({ coStatus, hasCo: coStatus === 'yes' && !!f.fta, ...(coStatus !== 'yes' && { fta: '' }) })} options={[{ value: 'no', label: 'Không có' }, { value: 'unknown', label: 'Chưa rõ' }, { value: 'yes', label: 'Có' }]} />
        {coStatus === 'yes' && <div><label className="lbl" htmlFor="co-form">Mẫu / loại chứng từ</label><select id="co-form" className="field" value={f.fta} onChange={(e) => setForm({ fta: e.target.value, hasCo: !!e.target.value })}><option value="">Chọn chứng từ phù hợp</option>{ftas.map((fta) => <option key={fta} value={fta}>{CO_LABEL[fta] ?? fta}</option>)}</select><p className="input-help">{!f.origin || !buyer ? 'Chọn xuất xứ và nước nhập để lọc lựa chọn.' : ftas.length ? 'Gợi ý theo cặp quốc gia; cần chứng từ hợp lệ và đáp ứng quy tắc xuất xứ.' : 'Chưa có chứng từ phù hợp trong danh mục. Cần tra cứu thêm.'}</p></div>}
        <div><label className="lbl" htmlFor="customs-date">Ngày dự kiến khai hải quan nhập</label><input id="customs-date" type="date" className="field" value={f.customsDate} onChange={(e) => setForm({ customsDate: e.target.value })} /></div>
        <p className="input-help">Trước mắt tạm tính thuế nhập khẩu và VAT/GST nhập khẩu. Thuế phòng vệ, thuế chuyên ngành và phát sinh cần tra riêng; không coi phần chưa biết là 0.</p>
        {!f.origin && <p className="input-warning">Chưa rõ xuất xứ: kết quả chưa thể chốt ưu đãi và các biện pháp áp dụng.</p>}
      </Group>
    </> : <>
      <Group title="Tuyến đường">
        <Choice label="Vai trò của tôi" value={f.role} onChange={(role) => setForm({ role, fta: '', hasCo: false })} options={[{ value: 'buyer', label: 'Người mua' }, { value: 'seller', label: 'Người bán' }]} />
        <AddressInput label="Bên tôi" value={f.mine} onChange={(mine) => setForm({ mine, fta: '', hasCo: false })} color="#2563eb" placeholder="Thành phố, địa chỉ hoặc quốc gia" />
        <AddressInput label="Bên đối tác" value={f.partner} onChange={(partner) => setForm({ partner, fta: '', hasCo: false })} color="#f59e0b" placeholder="Thành phố, địa chỉ hoặc quốc gia" />
        <div><label className="lbl" htmlFor="road-departure">Ngày, giờ khởi hành</label><div className="flex gap-2"><input id="road-departure" className="field min-w-0" type="datetime-local" min={minimumDeparture()} value={f.roadDepartureTime ?? ''} onChange={(e) => setForm({ roadDepartureTime: e.target.value })} /><button className="btn shrink-0" onClick={() => setForm({ roadDepartureTime: '' })}>Đi ngay</button></div><p className="input-help">Múi giờ {deviceTimeZone()}. Để trống = đi ngay.</p></div>
      </Group>
      <Group title="Phương thức vận chuyển">
        <div className="input-segments"><button className={f.mode === 'sea' ? 'selected' : ''} aria-pressed={f.mode === 'sea'} onClick={() => setMode('sea')}>🚢 Đường biển</button><button className={f.mode === 'road' ? 'selected' : ''} aria-pressed={f.mode === 'road'} disabled={!road.ok} title={road.reason} onClick={() => setMode('road')}>🚚 Đường bộ</button></div>
        {!road.ok && f.mine && f.partner && <p className="input-help">{road.reason}</p>}
        {f.mode === 'sea' ? <>
          <Choice label="Hình thức vận chuyển" value={f.shipMode} onChange={(shipMode) => setForm({ shipMode })} options={[{ value: 'FCL', label: 'FCL · Nguyên container' }, { value: 'LCL', label: 'LCL · Hàng lẻ' }]} />
          {f.shipMode === 'FCL' && <div className="input-grid"><div><label className="lbl">Container</label><select className="field" aria-label="Loại container" value={f.container} onChange={(e) => setForm({ container: e.target.value as ContainerType })}>{(Object.keys(CONTAINER_LABEL) as ContainerType[]).map((k) => <option key={k} value={k}>{CONTAINER_LABEL[k]}</option>)}</select></div><div><label className="lbl">Số container</label><input className="field" aria-label="Số container" type="number" min={1} max={200} value={f.quantity} onChange={(e) => setForm({ quantity: Math.max(1, Math.min(200, +e.target.value || 1)) })} /></div></div>}
          <div><label className="lbl" htmlFor="carrier-select">Hãng tàu</label><select id="carrier-select" className="field" value={f.carriers[0] ?? ''} onChange={(e) => setForm({ carriers: e.target.value ? [e.target.value] : [] })}><option value="">Tất cả hãng</option>{CARRIERS.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
          <AisControls />
        </> : <>
          <p className="input-help">{config?.provider === 'tomtom' || config?.provider === 'google' ? 'Thời gian tuyến có xét giao thông; giờ tương lai là dự báo.' : 'Nguồn đường bộ đang được kiểm tra hoặc chưa có dự báo giao thông.'} Tuyến ô tô chưa xác nhận hạn chế xe tải/container.</p>
          <button className="btn" onClick={() => { setShowVia(!showVia); if (showVia) setForm({ roadVia: null }); }}>{showVia ? 'Bỏ điểm đi qua' : 'Thêm điểm đi qua'}</button>
          {showVia && <AddressInput label="Đi qua" value={f.roadVia ?? null} onChange={(roadVia) => setForm({ roadVia })} color="#2563eb" placeholder="Thành phố / địa chỉ trung gian" />}
        </>}
      </Group>
      <Group title="Điều kiện giao hàng">
        <p className="input-help">Incoterms® 2020 · {terms.length} điều kiện phù hợp</p>
        {(['any', 'sea'] as const).map((group) => { const list = terms.filter((t) => INCOTERMS[t].group === group); return !!list.length && <div key={group}><label className="lbl">{group === 'any' ? 'Mọi phương thức' : 'Riêng đường biển / thủy nội địa'}</label><div className="incoterm-choices">{list.map((t) => <button key={t} className={`btn ${!invalid && f.term === t ? 'btn-on' : ''}`} aria-pressed={!invalid && f.term === t} title={INCOTERMS[t].nameVi} onClick={() => setTerm(t as Incoterm, { silent: true })}>{t}</button>)}</div></div>; })}
        {notice && <p role="status" className="input-warning">{notice}</p>}
        <div><label className="lbl" htmlFor="named-delivery">Địa điểm giao hàng thỏa thuận</label><input id="named-delivery" className="field" placeholder="Địa chỉ / cảng / bãi cụ thể" value={f.namedDeliveryPlace ?? ''} onChange={(e) => setForm({ namedDeliveryPlace: e.target.value })} /><p className="input-help">{invalid ? 'Chọn lại Incoterm trước khi tính.' : INCOTERMS[f.term].nameVi} · Địa điểm này ghi kèm điều kiện; tuyến vận chuyển vẫn lấy theo hai đầu đã nhập.</p></div>
      </Group>
      <details className="input-details"><summary>Tùy chọn tuyến & xếp hạng</summary><label className="lbl">Ưu tiên</label><select className="field" value={f.priority} onChange={(e) => useAppStore.getState().setPriority(e.target.value as Priority)}>{(Object.keys(PRIORITY_LABEL) as Priority[]).map((k) => <option key={k} value={k}>{PRIORITY_LABEL[k]}</option>)}</select><label className="lbl mt-3">Ngày hàng sẵn sàng</label><input type="date" className="field" value={f.readyDate} onChange={(e) => setForm({ readyDate: e.target.value })} />{f.mode === 'sea' && <><label className="input-check"><input type="checkbox" checked={f.avoidRedSea} onChange={(e) => setForm({ avoidRedSea: e.target.checked })} /> Tránh Biển Đỏ</label><label className="input-check"><input type="checkbox" checked={f.avoidPanama} onChange={(e) => setForm({ avoidPanama: e.target.checked })} /> Tránh kênh Panama</label><label className="lbl">Bán kính tìm cảng: {f.radiusKm} km</label><input aria-label="Bán kính tìm cảng" type="range" min={100} max={1000} step={50} value={f.radiusKm} onChange={(e) => setForm({ radiusKm: +e.target.value })} /></>}</details>
    </>}
    {error && <p role="alert" className="input-warning">{error}</p>}
    </div>
    <footer><button className="btn-primary w-full rounded-xl px-4 py-3 font-semibold" disabled={!!planning || (section === 'route' && invalid)} onClick={section === 'cargo' ? apply : () => { appSet({ portView: null }); void runPlan(); }}>{planning ? 'Đang tìm tuyến…' : section === 'cargo' ? 'Áp dụng thông tin' : 'Tìm tuyến tối ưu'}</button></footer>
  </div>;
}
