import { runPlan, usePlanStale } from '../lib/actions';
import { useAppStore, usePlayback } from '../store/useAppStore';
import { usePlannerLayout } from '../store/usePlannerLayout';

export default function PlannerRail() {
  const layout = usePlannerLayout();
  const plan = useAppStore((s) => s.plan);
  const planning = useAppStore((s) => s.planning);
  const stale = usePlanStale();
  const paths = {
    cargo: <><path d="m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5v5" /></>,
    route: <><path d="M2 5h12v12H2zM14 9h4l4 5v3h-8M3 17h2m4 0h7m4 0h2" /><circle cx="7" cy="18" r="2" /><circle cx="18" cy="18" r="2" /></>,
  };
  return <nav className="planner-rail" aria-label="Công cụ lập kế hoạch">
    {(['cargo', 'route'] as const).map((panel) => <button key={panel} className={`rail-button ${layout.panel === panel ? 'active' : ''}`} aria-label={panel === 'cargo' ? 'Thông tin hàng hóa' : 'Tuyến và điều kiện'} aria-expanded={layout.panel === panel} onClick={() => layout.toggle(panel)}>
      <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round">{paths[panel]}</svg>
      <span className="rail-tooltip">{panel === 'cargo' ? 'Thông tin hàng hóa' : 'Tuyến & điều kiện'}</span>
    </button>)}
    <button className="rail-button rail-play" aria-label="Chạy mô phỏng" disabled={!!planning} onClick={() => {
      if (!plan || stale) { void runPlan(); return; }
      const playback = usePlayback.getState(); if (playback.progress >= 1) playback.setProgress(0); playback.setPlaying(true);
    }}><svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><circle cx="16" cy="16" r="14"/><path d="m13 9 10 7-10 7z" fill="currentColor" stroke="none"/></svg><span className="rail-play-label">{planning ? 'Đang tính…' : 'Mô phỏng'}</span><span className="rail-tooltip">{planning ? 'Đang tìm tuyến…' : 'Chạy mô phỏng'}</span></button>
  </nav>;
}
