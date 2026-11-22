import { useEffect, useRef } from 'react';
import type { Map as LeafletMap, LayerGroup } from 'leaflet';
import { useAisStore } from '../../store/useAisStore';
import { aisAge, aisTrailSegments } from '../../lib/ais';
import { SHIP_MODEL_SIZE, shipModelMarkup } from './truckModel';

export default function AisLayer({ map, active, flat = false, plannedPath }: { map: LeafletMap | null; active: boolean; flat?: boolean; plannedPath: [number, number][] }) {
  const { trackedId, visible, result, focus, focusMode } = useAisStore();
  const vessel = result?.vessel;
  const previousFocus = useRef(-1);
  useEffect(() => {
    if (!trackedId || !active || !visible) return;
    const update = () => { if (!document.hidden) void useAisStore.getState().refresh(); };
    const timer = setInterval(update, 20000);
    document.addEventListener('visibilitychange', update);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', update); };
  }, [trackedId, active, visible]);
  useEffect(() => {
    if (!map || !active || !visible || !vessel?.coord) return;
    let alive = true, group: LayerGroup | undefined;
    import('leaflet').then((L) => {
      if (!alive) return;
      group = L.layerGroup().addTo(map);
      for (const segment of aisTrailSegments(vessel.trail)) L.polyline(segment.map(([lng, lat]) => [lat, lng]), { color: '#0d9488', weight: 4 }).addTo(group);
      const marker = L.marker([vessel.coord![1], vessel.coord![0]], { zIndexOffset: 1500, icon: L.divIcon({ className: `ais-ship-marker ${aisAge(vessel.timestamp) > 900000 ? 'ais-stale' : ''}`,
        html: `<div class="ais-marker-model">${flat ? '<span class="ais-flat-ship">▲</span>' : shipModelMarkup()}<span class="ais-marker-label">AIS${aisAge(vessel.timestamp) > 900000 ? ' · Vị trí cũ' : ' thực tế'}</span></div>`, iconSize: [SHIP_MODEL_SIZE, SHIP_MODEL_SIZE], iconAnchor: [SHIP_MODEL_SIZE / 2, SHIP_MODEL_SIZE / 2] }) }).addTo(group);
      const heading = marker.getElement()?.querySelector<HTMLElement>('.vehicle-heading');
      if (heading) heading.style.transform = `rotateX(${flat ? 0 : 48}deg) rotateZ(${vessel.course ?? 0}deg)`;
      const flatShip = marker.getElement()?.querySelector<HTMLElement>('.ais-flat-ship');
      if (flatShip) flatShip.style.transform = `rotate(${vessel.course ?? 0}deg)`;
      const popup = document.createElement('div');
      const title = document.createElement('strong'); title.textContent = vessel.name || `MMSI ${vessel.mmsi}`;
      const detail = document.createElement('p'); detail.textContent = `Ghi nhận: ${vessel.timestamp ? new Date(vessel.timestamp).toLocaleString('vi-VN') : 'Chưa rõ'} · ${vessel.source === 'digitraffic' ? 'Digitraffic' : 'AISStream'}`;
      popup.append(title, detail); marker.bindPopup(popup);
      if (focus !== previousFocus.current) { previousFocus.current = focus; if (focusMode === 'both' && plannedPath.length) map.fitBounds(L.latLngBounds([...plannedPath, vessel.coord!].map(([lng, lat]) => [lat, lng] as [number, number])), { padding: [40, 50], animate: false }); else map.setView([vessel.coord![1], vessel.coord![0]], 8, { animate: false }); }
    });
    return () => { alive = false; group?.remove(); };
  }, [map, active, visible, vessel, focus, focusMode, flat, plannedPath]);
  return null;
}

export function AisReadout({ simulationTime }: { simulationTime?: number }) {
  const { trackedId, visible, result, error } = useAisStore();
  if (!trackedId || !visible) return null;
  const vessel = result?.vessel;
  const differentClock = simulationTime != null && Math.abs(simulationTime - Date.parse(vessel?.timestamp ?? '')) > 120000;
  return <div className="ais-map-readout" aria-label="Thông tin AIS thực tế">
    <strong>🚢 AIS · {vessel?.name || trackedId}</strong>
    <p>{error || (!vessel?.coord ? result?.message || 'Đang tra vị trí tàu…' : `Ghi nhận: ${new Date(vessel.timestamp!).toLocaleString('vi-VN')}${aisAge(vessel.timestamp) > 900000 ? ' · Vị trí cũ' : ''}`)}</p>
    {vessel?.speedKnots != null && <p>Tốc độ ghi nhận: {vessel.speedKnots} hải lý/giờ</p>}
    {differentClock && <p className="ais-clock-warning">Khác mốc thời gian với mô phỏng; chưa kết luận nhanh/chậm.</p>}
    <small>Chưa xác nhận tàu/chuyến này chở lô hàng đã nhập.</small>
  </div>;
}
