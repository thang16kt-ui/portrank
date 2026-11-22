import { useEffect, useState, type CSSProperties } from 'react';
import { useDataStore } from './store/useDataStore';
import AllIncotermsModal from './components/AllIncotermsModal';
import DetailDrawer from './components/DetailDrawer';
import Header from './components/Header';
import IncotermExplainer from './components/IncotermExplainer';
import PortCard from './components/PortCard';
import ResultPanel from './components/ResultPanel';
import Sidebar from './components/Sidebar';
import PlannerRail from './components/PlannerRail';
import { clamp, usePlannerLayout } from './store/usePlannerLayout';
import MapBoundary from './components/map/MapBoundary';
import RoadMap from './components/map/RoadMap';
import JourneyMap from './components/map/JourneyMap';
import PortCatalogPage from './pages/PortCatalogPage';
import RateTablePage from './pages/RateTablePage';
import SavedPage from './pages/SavedPage';
import SchedulePage from './pages/SchedulePage';
import TariffTablePage from './pages/TariffTablePage';
import { useAppStore } from './store/useAppStore';

function Planner() {
  const portView = useAppStore((s) => s.portView);
  const mode = useAppStore((s) => s.plan?.input.mode === 'road' ? 'road' : s.form.mode);
  const layout = usePlannerLayout();
  const [viewport, setViewport] = useState({ width: window.innerWidth, height: window.innerHeight });
  useEffect(() => {
    const resize = () => setViewport({ width: window.innerWidth, height: window.innerHeight });
    window.addEventListener('resize', resize); return () => window.removeEventListener('resize', resize);
  }, []);
  const paneWidth = clamp(layout.panelWidth, 300, Math.max(300, viewport.width - 500));
  const resultHeight = clamp(layout.resultHeight, 180, Math.max(180, viewport.height - 330));
  return <div className={`planner-workspace ${layout.panel ? 'has-input' : ''}`} style={{ '--input-width': `${paneWidth}px`, '--result-height': `${resultHeight}px` } as CSSProperties}>
    <PlannerRail />
    {layout.panel && <aside className="planner-input" aria-label={layout.panel === 'cargo' ? 'Nhập thông tin hàng hóa' : 'Tuyến và điều kiện'}>
      <header><h1>{layout.panel === 'cargo' ? 'Thông tin hàng hóa' : 'Tuyến & điều kiện'}</h1><button className="btn" aria-label="Đóng khung nhập" onClick={() => layout.open(null)}>✕</button></header>
      <Sidebar section={layout.panel} />
      <div className="planner-divider-vertical" role="separator" tabIndex={0} aria-label="Chiều rộng khung nhập" aria-orientation="vertical" aria-valuemin={300} aria-valuemax={Math.max(300, viewport.width - 500)} aria-valuenow={Math.round(paneWidth)}
        onKeyDown={(e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); layout.resizePanel(paneWidth + (e.key === 'ArrowLeft' ? -20 : 20)); } }}
        onPointerDown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) layout.resizePanel(clamp(e.clientX - (e.currentTarget.parentElement?.getBoundingClientRect().left ?? 60), 300, Math.max(300, viewport.width - 500))); }}
        onPointerUp={(e) => e.currentTarget.releasePointerCapture(e.pointerId)} title="Kéo để chỉnh chiều rộng"><span /></div>
    </aside>}
    <main className="planner-main">
      <div className="planner-map">
        {mode === 'road' ? <RoadMap /> : <MapBoundary key="journey" webgl={false}><JourneyMap /></MapBoundary>}
        <div className="pointer-events-none absolute inset-0"><IncotermExplainer /><PortCard /><div className="pointer-events-auto"><DetailDrawer /></div></div>
      </div>
      {!portView && <>
        <div className="planner-divider-horizontal" role="separator" tabIndex={0} aria-label="Chiều cao bảng kết quả" aria-orientation="horizontal" aria-valuemin={180} aria-valuemax={Math.max(180, viewport.height - 330)} aria-valuenow={Math.round(resultHeight)}
          onKeyDown={(e) => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); layout.resizeResults(resultHeight + (e.key === 'ArrowUp' ? 20 : -20)); } }}
          onPointerDown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); }}
          onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) layout.resizeResults(clamp((e.currentTarget.parentElement?.getBoundingClientRect().bottom ?? viewport.height) - e.clientY, 180, Math.max(180, viewport.height - 330))); }}
          onPointerUp={(e) => e.currentTarget.releasePointerCapture(e.pointerId)} title="Kéo để chỉnh chiều cao bảng kết quả"><span /></div>
        <div className="planner-results"><ResultPanel /></div>
      </>}
    </main>
  </div>;
}

export default function App() {
  const page = useAppStore((s) => s.page);
  const ui = useDataStore((s) => s.uiTheme);
  useEffect(() => {
    document.documentElement.dataset.ui = ui;
  }, [ui]);
  return (
    <div className="flex h-full flex-col">
      <Header />
      {page === 'plan' && <Planner />}
      {page !== 'plan' && (
        <div className="min-h-0 flex-1">
          {page === 'rates' && <RateTablePage />}
          {page === 'tariffs' && <TariffTablePage />}
          {page === 'schedules' && <SchedulePage />}
          {page === 'ports' && <PortCatalogPage />}
          {page === 'saved' && <SavedPage />}
        </div>
      )}
      <AllIncotermsModal />
      <PageToast />
    </div>
  );
}

/** Toast cho các trang không có bản đồ */
function PageToast() {
  const toast = useAppStore((s) => s.toast);
  const page = useAppStore((s) => s.page);
  if (!toast || page === 'plan') return null;
  return <div className="toast-pop fixed top-14 left-1/2 z-[70] -translate-x-1/2 rounded-full border border-line bg-panel px-4 py-2 text-xs text-fg shadow-lg">{toast}</div>;
}
