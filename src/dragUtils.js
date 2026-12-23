export const DISTANCES = [
  { label: '60 FT (18.3m)', meters: 18.288 },
  { label: '100 M', meters: 100 },
  { label: '201 M', meters: 201 },
  { label: '402 M', meters: 402 },
];

export function getDistanceMeters(lat1, lon1, lat2, lon2) {
  const R = 6371e3;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export const styles = {
  container: {
    minHeight: '100vh',
    maxWidth: '480px',
    margin: '0 auto',
    backgroundColor: '#121212',
    color: '#ffffff',
    fontFamily: 'system-ui, -apple-system, sans-serif',
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
    padding: '20px',
    boxSizing: 'border-box',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  brand: { display: 'flex', alignItems: 'center', gap: '10px' },
  logo: { width: '42px', height: '42px', borderRadius: '11px' },
  title: { fontSize: '20px', fontWeight: '900', margin: 0 },
  subTitle: { fontSize: '11px', color: '#9ca3af' },
  gpsDot: {
    fontSize: '11px',
    fontWeight: 'bold',
    padding: '5px 10px',
    borderRadius: '12px',
    color: '#fff',
  },
  chipRow: { display: 'flex', flexWrap: 'wrap', gap: '8px', justifyContent: 'center' },
  chip: {
    padding: '8px 12px',
    borderRadius: '20px',
    border: '1px solid',
    color: '#fff',
    fontWeight: 'bold',
    fontSize: '12px',
    cursor: 'pointer',
  },
  timerBox: { textAlign: 'center', padding: '10px 0' },
  statusBadge: {
    display: 'inline-block',
    padding: '6px 16px',
    borderRadius: '20px',
    border: '1px solid',
    fontSize: '12px',
    fontWeight: 'bold',
    marginBottom: '10px',
  },
  timeText: {
    fontSize: '82px',
    fontWeight: '900',
    lineHeight: 1,
    fontVariantNumeric: 'tabular-nums',
  },
  unitText: { color: '#9ca3af', letterSpacing: '3px', fontSize: '12px', marginTop: '6px' },
  card: { backgroundColor: '#1e1e1e', borderRadius: '14px', padding: '14px' },
  metricsRow: {
    display: 'flex',
    justifyContent: 'space-around',
    paddingBottom: '12px',
    borderBottom: '1px solid #2e2e2e',
  },
  metricItem: { display: 'flex', flexDirection: 'column', alignItems: 'center' },
  metricLabel: { fontSize: '11px', color: '#9ca3af', marginBottom: '4px' },
  metricValue: { fontSize: '19px', fontWeight: 'bold' },
  splitRow: {
    display: 'flex',
    justifyContent: 'space-around',
    paddingTop: '10px',
    fontSize: '13px',
    color: '#d4d4d4',
  },
  sliderBox: { backgroundColor: '#1e1e1e', padding: '12px 14px', borderRadius: '12px' },
  sliderHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: '12px',
    color: '#a3a3a3',
  },
  sliderInput: { width: '100%', accentColor: '#ef4444', marginTop: '6px' },
  controlGroup: { display: 'flex', flexDirection: 'column', gap: '10px' },
  mainBtn: {
    width: '100%',
    height: '60px',
    border: 'none',
    borderRadius: '14px',
    color: '#ffffff',
    fontSize: '19px',
    fontWeight: 'bold',
    cursor: 'pointer',
  },
  simBtn: {
    width: '100%',
    height: '42px',
    backgroundColor: 'transparent',
    border: '1px dashed #525252',
    borderRadius: '12px',
    color: '#a3a3a3',
    fontSize: '12px',
    fontWeight: 'bold',
    cursor: 'pointer',
  },
  historyBox: { backgroundColor: '#1e1e1e', padding: '12px 14px', borderRadius: '12px' },
  historyTitle: { fontSize: '12px', color: '#9ca3af', marginBottom: '8px', fontWeight: 'bold' },
  historyItem: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: '13px',
    padding: '6px 0',
    borderBottom: '1px solid #2a2a2a',
  },
  historyHighlight: { color: '#38bdf8', fontWeight: 'bold' },
};
