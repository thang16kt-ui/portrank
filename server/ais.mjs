import WebSocket from 'ws';
const records = new Map(), watched = new Map(), snapshots = new Map();
let socket, socketKey, subscriptionTimer, lastSubscription = 0, streamError = '';
const coverage = 'Digitraffic: vùng biển Phần Lan; AISStream: theo vùng phủ các trạm thu. Không bảo đảm tín hiệu liên tục ngoài khơi.';
const clean = s => typeof s === 'string' ? s.replace(/[@\u0000]/g, '').trim().slice(0, 120) : '';
const finite = (v, min, max) => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
export function rememberPosition(v) {
  if (!/^\d{9}$/.test(v.mmsi) || !v.coord || !finite(v.coord[0], -180, 180) || !finite(v.coord[1], -90, 90) || !Number.isFinite(Date.parse(v.timestamp))) return null;
  const old = records.get(v.mmsi);
  if (old?.timestamp && Date.parse(old.timestamp) > Date.parse(v.timestamp)) return old;
  const trail = old?.trail ?? [];
  if (trail.at(-1)?.timestamp !== v.timestamp) trail.push({ coord: v.coord, timestamp: v.timestamp });
  const record = { ...old, ...v, trail: trail.filter(p => Date.parse(p.timestamp) >= Date.now() - 86400000).slice(-500) };
  records.set(v.mmsi, record);
  if (records.size > 250) records.delete(records.keys().next().value);
  return record;
}
export function acceptAisMessage(data, receivedAt = new Date().toISOString()) {
  const meta = data.MetaData, mmsi = String(meta?.MMSI ?? ''), msg = data.Message?.[data.MessageType];
  if (!meta || !msg || !/^\d{9}$/.test(mmsi) || !watched.has(mmsi)) return;
  if (data.MessageType === 'ShipStaticData') {
    const old = records.get(mmsi) ?? { mmsi, source: 'aisstream', trail: [] };
    records.set(mmsi, { ...old, name: clean(msg.Name ?? meta.ShipName) || old.name, imo: msg.ImoNumber ? String(msg.ImoNumber) : old.imo, shipType: msg.Type, destination: clean(msg.Destination) || old.destination }); return;
  }
  if (!['PositionReport', 'StandardClassBPositionReport', 'ExtendedClassBPositionReport'].includes(data.MessageType) || msg.Valid === false) return;
  const raw = String(meta.time_utc ?? '').replace(/\s*\+0000 UTC$/, 'Z').replace(' ', 'T'), at = Date.parse(raw);
  return rememberPosition({ mmsi, coord: [msg.Longitude ?? meta.longitude ?? meta.Longitude, msg.Latitude ?? meta.latitude ?? meta.Latitude], timestamp: Number.isFinite(at) ? new Date(at).toISOString() : receivedAt, receivedAt, source: 'aisstream', name: clean(meta.ShipName) || records.get(mmsi)?.name, ...(finite(msg.Sog, 0, 102.2) && { speedKnots: msg.Sog }), ...(finite(msg.Cog, 0, 359.9) && { course: msg.Cog }) });
}
function subscription(key) {
  for (const [id, at] of watched) if (Date.now() - at > 300000) watched.delete(id);
  if (!watched.size) { socket?.close(); return; }
  if (socket?.readyState !== WebSocket.OPEN) return;
  socket.send(JSON.stringify({ APIKey: key, BoundingBoxes: [[[-90, -180], [90, 180]]], FiltersShipMMSI: [...watched.keys()], FilterMessageTypes: ['PositionReport', 'StandardClassBPositionReport', 'ExtendedClassBPositionReport', 'ShipStaticData'] }));
  lastSubscription = Date.now();
}
function watch(id, key) {
  for (const [m, at] of watched) if (Date.now() - at > 300000) watched.delete(m);
  if (watched.size >= 100 && !watched.has(id)) return false;
  const added = !watched.has(id); watched.set(id, Date.now());
  if (socketKey !== key) { socket?.close(); socket = undefined; socketKey = key; }
  if (!socket || socket.readyState >= WebSocket.CLOSING) {
    streamError = '';
    const connection = new WebSocket('wss://stream.aisstream.io/v0/stream', { perMessageDeflate: true, handshakeTimeout: 10000, maxPayload: 1048576 }); socket = connection;
    connection.on('open', () => { if (socket === connection) subscription(key); });
    connection.on('message', bytes => { try { const data = JSON.parse(bytes.toString()); if (data.error || data.Error) { streamError = 'Nguồn AIS toàn cầu chưa chấp nhận kết nối.'; connection.close(); } else acceptAisMessage(data); } catch {} });
    connection.on('error', () => { streamError = 'Chưa kết nối được nguồn AIS toàn cầu.'; });
    connection.on('close', () => { if (socket === connection) socket = undefined; });
  } else if (added && socket.readyState === WebSocket.OPEN) {
    clearTimeout(subscriptionTimer); subscriptionTimer = setTimeout(() => subscription(key), Math.max(1100 - (Date.now() - lastSubscription), 0)); subscriptionTimer.unref?.();
  }
  return true;
}
const reaper = setInterval(() => { for (const [id, at] of watched) if (Date.now() - at > 300000) watched.delete(id); if (!watched.size) socket?.close(); }, 60000); reaper.unref();
async function snapshot(type, ttl) {
  const cache = snapshots.get(type);
  if (cache?.value && Date.now() - cache.at < ttl) return cache.value;
  if (cache?.pending) return cache.pending;
  const pending = (async () => {
    const r = await fetch('https://meri.digitraffic.fi/api/ais/v1/' + type, { headers: { 'Digitraffic-User': 'PortRank/vessel-tracking' }, signal: AbortSignal.timeout(12000) });
    if (!r.ok) throw new Error('Nguồn AIS công khai tạm thời không phản hồi.');
    const value = await r.json(); snapshots.set(type, { value, at: Date.now() }); return value;
  })().catch(e => { snapshots.delete(type); throw e; });
  snapshots.set(type, { pending }); return pending;
}
export async function handleAis(url, env = process.env) {
  const globalConfigured = !!env.AISSTREAM_API_KEY?.trim();
  const respond = (status, body) => ({ status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, body: JSON.stringify(body) });
  if (url.pathname === '/api/ais/config') return respond(200, { globalConfigured, publicAvailable: true, coverage });
  if (url.pathname !== '/api/ais/vessel') return respond(404, { error: 'Không có API AIS này.' });
  const id = (url.searchParams.get('id') ?? '').trim();
  if (!/^\d{9}$|^\d{7}$/.test(id)) return respond(400, { error: 'MMSI phải có 9 chữ số; IMO phải có 7 chữ số.' });
  let mmsi = id.length === 9 ? id : undefined, meta;
  try { const vessels = await snapshot('vessels', 21600000); meta = Array.isArray(vessels) ? vessels.find(v => mmsi ? String(v.mmsi) === mmsi : String(v.imo) === id) : undefined; if (meta) mmsi = String(meta.mmsi); } catch {}
  if (!mmsi) return respond(200, { status: 'unavailable', globalConfigured, coverage, message: 'Chưa tìm được MMSI tương ứng với IMO này trong nguồn đã kết nối. Hãy nhập MMSI 9 chữ số.' });
  if (globalConfigured && !watch(mmsi, env.AISSTREAM_API_KEY.trim())) return respond(429, { error: 'Đang theo dõi quá nhiều tàu. Thử lại sau.' });
  let vessel = records.get(mmsi);
  if (!vessel?.coord || vessel.source === 'digitraffic') {
    try {
      const locations = await snapshot('locations', 60000), p = locations.features?.find(f => String(f.mmsi ?? f.properties?.mmsi) === mmsi);
      if (p) vessel = rememberPosition({ mmsi, coord: p.geometry.coordinates.slice(0, 2), timestamp: new Date(p.properties.timestampExternal).toISOString(), receivedAt: new Date().toISOString(), source: 'digitraffic', ...(meta && { name: clean(meta.name), imo: meta.imo ? String(meta.imo) : undefined, destination: clean(meta.destination), shipType: meta.shipType }), ...(finite(p.properties.sog, 0, 102.2) && { speedKnots: p.properties.sog }), ...(finite(p.properties.cog, 0, 359.9) && { course: p.properties.cog }) });
    } catch {}
  }
  const result = { globalConfigured, coverage, ...(vessel && { vessel }) };
  if (vessel?.coord) return respond(200, { ...result, status: 'ok', message: 'Vị trí ghi nhận từ ' + (vessel.source === 'aisstream' ? 'AISStream' : 'Digitraffic / Fintraffic') + '. Vệt đường chỉ gồm các điểm nhận được từ khi theo dõi.' });
  return respond(200, { ...result, status: globalConfigured ? 'waiting' : 'unavailable', message: globalConfigured ? streamError || 'Đang chờ bản tin AIS của tàu. Chưa có vị trí để hiển thị.' : 'Chưa có vị trí trong nguồn công khai Phần Lan. Nguồn AIS toàn cầu chưa được kết nối; mã tàu không tự cung cấp vị trí.' });
}
