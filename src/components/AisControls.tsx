import { useAisStore } from '../store/useAisStore';
import { aisAge } from '../lib/ais';

export default function AisControls() {
  const a = useAisStore();
  const vessel = a.result?.vessel;
  const stale = aisAge(vessel?.timestamp) > 15 * 60000;
  return <section className="ais-input" aria-label="Theo dõi tàu thực tế">
    <h3>Theo dõi tàu thực tế <span>· Tùy chọn</span></h3>
    <label className="lbl" htmlFor="ais-id">MMSI hoặc IMO</label>
    <div className="flex gap-2"><input id="ais-id" className="field" inputMode="numeric" placeholder="VD: 636026627" value={a.query} onChange={(e) => a.setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void a.track(); } }} />
      <button className="btn shrink-0" disabled={a.loading} onClick={() => void a.track()}>{a.loading ? 'Đang tra…' : 'Tra tàu'}</button></div>
    {a.error && <p role="alert" className="text-red-200">{a.error}</p>}
    {a.result && <div className="ais-vessel-info" role="status">
      {vessel && <><strong>🚢 {vessel.name || `MMSI ${vessel.mmsi}`}</strong><p>MMSI {vessel.mmsi}{vessel.imo ? ` · IMO ${vessel.imo}` : ''}</p></>}
      <p>{a.result.message}</p>
      {vessel?.timestamp && <p className={stale ? 'text-amber-200' : ''}>Ghi nhận: {new Date(vessel.timestamp).toLocaleString('vi-VN')}{stale ? ' · Vị trí cũ' : ''}</p>}
      {vessel?.speedKnots != null && <p>Tốc độ ghi nhận: {vessel.speedKnots} hải lý/giờ</p>}
      {vessel?.destination && <p>Điểm đến tàu khai báo: {vessel.destination}</p>}
      <small>{a.result.coverage}</small>
      <div className="flex flex-wrap gap-2 mt-2">{vessel?.coord && <button className="btn" onClick={() => a.locate('vessel')}>Đến vị trí tàu</button>}{vessel?.coord && <button className="btn" onClick={() => a.locate('both')}>Xem cả hai</button>}<button className="btn" onClick={() => void a.refresh()} disabled={a.loading}>Cập nhật</button><button className="btn" onClick={a.clear}>Bỏ theo dõi</button></div>
    </div>}
    <label className="flex items-center gap-2"><input type="checkbox" checked={a.visible} onChange={(e) => a.show(e.target.checked)} /> Hiện tàu AIS trên bản đồ</label>
    <small>AIS theo giờ ghi nhận thực tế. Tăng tốc mô phỏng không làm tàu AIS chạy nhanh hơn. Theo dõi tàu không xác nhận container đã ở trên tàu.</small>
  </section>;
}
