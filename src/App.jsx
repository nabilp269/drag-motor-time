import { useState, useEffect, useRef } from 'react';
import { DISTANCES, getDistanceMeters, styles } from './dragUtils';

export default function App() {
  const [selectedDist, setSelectedDist] = useState(DISTANCES[2]);
  const [status, setStatus] = useState('IDLE');
  const [elapsedTime, setElapsedTime] = useState(0);
  const [currentDist, setCurrentDist] = useState(0);
  const [speedKmh, setSpeedKmh] = useState(0);
  const [topSpeedKmh, setTopSpeedKmh] = useState(0);
  const [gpsAccuracy, setGpsAccuracy] = useState(null);
  const [splits, setSplits] = useState({ sixtyFt: null, hundredM: null });
  const [history, setHistory] = useState([]);
  const [sensitivity, setSensitivity] = useState(2.2);

  const statusRef = useRef(status);
  const latestGpsRef = useRef(null);
  const startPosRef = useRef(null);
  const fusedDistRef = useRef(0);
  const currentSpeedMsRef = useRef(0);
  const lastDistRef = useRef(0);
  const lastTimeMsRef = useRef(0);
  const startTimePerfRef = useRef(0);
  const timerIntervalRef = useRef(null);
  const fusionIntervalRef = useRef(null);
  const simIntervalRef = useRef(null);
  const wakeLockRef = useRef(null);
  const targetMetersRef = useRef(selectedDist.meters);
  const splitsRef = useRef({ sixtyFt: null, hundredM: null });
  const topSpeedRef = useRef(0);

  useEffect(() => { statusRef.current = status; }, [status]);
  useEffect(() => { targetMetersRef.current = selectedDist.meters; }, [selectedDist]);

  // 1. Pantau GPS + Filter Akurasi Sinyal
  useEffect(() => {
    if (!('geolocation' in navigator)) return;
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const acc = Math.round(pos.coords.accuracy);
        setGpsAccuracy(acc);

        // Tolak titik GPS jika akurasi buruk (> 15 meter) agar jarak tidak melompat
        if (acc > 15) return;

        latestGpsRef.current = { lat: pos.coords.latitude, lon: pos.coords.longitude };
        const rawSpeedMs = pos.coords.speed && pos.coords.speed > 0 ? pos.coords.speed : 0;
        currentSpeedMsRef.current = rawSpeedMs;

        const kmh = rawSpeedMs * 3.6;
        setSpeedKmh(kmh);

        if (statusRef.current === 'ARMED') {
          startPosRef.current = latestGpsRef.current;
        } else if (statusRef.current === 'RUNNING' && startPosRef.current) {
          if (kmh > topSpeedRef.current) {
            topSpeedRef.current = kmh;
            setTopSpeedKmh(kmh);
          }
          const gpsDist = getDistanceMeters(
            startPosRef.current.lat, startPosRef.current.lon,
            pos.coords.latitude, pos.coords.longitude
          );
          // Koreksi jarak fusion dengan posisi GPS asli (80% GPS + 20% prediksi)
          fusedDistRef.current = gpsDist * 0.8 + fusedDistRef.current * 0.2;
          processDistanceUpdate(fusedDistRef.current, performance.now() - startTimePerfRef.current);
        }
      },
      (err) => console.warn('GPS standby:', err.message),
      { enableHighAccuracy: true, maximumAge: 0, timeout: 5000 }
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, []);

  // 2. Sensor Akselerometer untuk Auto-Start Instan
  useEffect(() => {
    const handleMotion = (event) => {
      if (statusRef.current !== 'ARMED' || !event.acceleration) return;
      const { x, y, z } = event.acceleration;
      const magnitude = Math.sqrt((x || 0) ** 2 + (y || 0) ** 2 + (z || 0) ** 2);
      if (magnitude > sensitivity) startRace();
    };
    window.addEventListener('devicemotion', handleMotion);
    return () => window.removeEventListener('devicemotion', handleMotion);
  }, [sensitivity]);

  const requestWakeLock = async () => {
    try {
      if ('wakeLock' in navigator) {
        wakeLockRef.current = await navigator.wakeLock.request('screen');
      }
    } catch (e) { console.warn('WakeLock:', e); }
  };

  const processDistanceUpdate = (dist, nowMs) => {
    const nowSec = nowMs / 1000;
    if (dist >= 18.288 && splitsRef.current.sixtyFt === null) {
      splitsRef.current.sixtyFt = nowSec.toFixed(2);
      setSplits({ ...splitsRef.current });
    }
    if (dist >= 100 && splitsRef.current.hundredM === null) {
      splitsRef.current.hundredM = nowSec.toFixed(2);
      setSplits({ ...splitsRef.current });
    }
    if (dist >= targetMetersRef.current) {
      const distSeg = dist - lastDistRef.current;
      const timeSeg = (nowMs - lastTimeMsRef.current) / 1000;
      const remDist = targetMetersRef.current - lastDistRef.current;
      const exactTime = distSeg > 0
        ? lastTimeMsRef.current / 1000 + (remDist / distSeg) * timeSeg
        : nowSec;
      finishRace(exactTime);
    } else {
      setCurrentDist(dist);
      lastDistRef.current = dist;
      lastTimeMsRef.current = nowMs;
    }
  };

  const armSystem = async () => {
    if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
      try { await DeviceMotionEvent.requestPermission(); } catch (e) { console.error(e); }
    }
    await requestWakeLock();
    resetMetrics();
    if (latestGpsRef.current) startPosRef.current = latestGpsRef.current;
    setStatus('ARMED');
  };

  const startRace = () => {
    startTimePerfRef.current = performance.now();
    setStatus('RUNNING');

    timerIntervalRef.current = setInterval(() => {
      setElapsedTime((performance.now() - startTimePerfRef.current) / 1000);
    }, 20);

    // Dead Reckoning: Isi jeda update GPS 1 detik dengan prediksi kecepatan tiap 50ms
    fusionIntervalRef.current = setInterval(() => {
      if (statusRef.current !== 'RUNNING') return;
      if (currentSpeedMsRef.current > 0.5) {
        fusedDistRef.current += currentSpeedMsRef.current * 0.05;
        processDistanceUpdate(fusedDistRef.current, performance.now() - startTimePerfRef.current);
      }
    }, 50);
  };

  const finishRace = (finalTime) => {
    clearInterval(timerIntervalRef.current);
    clearInterval(fusionIntervalRef.current);
    clearInterval(simIntervalRef.current);
    setStatus('FINISHED');
    setElapsedTime(finalTime);
    setCurrentDist(targetMetersRef.current);
    setHistory((prev) => [{
      id: Date.now(),
      distance: selectedDist.label,
      time: finalTime.toFixed(2),
      topSpeed: Math.round(topSpeedRef.current),
      sixtyFt: splitsRef.current.sixtyFt || '-',
    }, ...prev]);
  };

  const resetMetrics = () => {
    clearInterval(timerIntervalRef.current);
    clearInterval(fusionIntervalRef.current);
    clearInterval(simIntervalRef.current);
    setElapsedTime(0);
    setCurrentDist(0);
    setSpeedKmh(0);
    setTopSpeedKmh(0);
    fusedDistRef.current = 0;
    topSpeedRef.current = 0;
    lastDistRef.current = 0;
    lastTimeMsRef.current = 0;
    splitsRef.current = { sixtyFt: null, hundredM: null };
    setSplits({ sixtyFt: null, hundredM: null });
  };

  const resetSystem = () => {
    resetMetrics();
    setStatus('IDLE');
  };

  const runSimulation = () => {
    resetMetrics();
    startRace();
    clearInterval(fusionIntervalRef.current);
    let simDist = 0;
    let simSpeedMs = 0;
    simIntervalRef.current = setInterval(() => {
      simSpeedMs = Math.min(simSpeedMs + 0.45, 38);
      simDist += simSpeedMs * 0.05;
      const kmh = simSpeedMs * 3.6;
      setSpeedKmh(kmh);
      if (kmh > topSpeedRef.current) {
        topSpeedRef.current = kmh;
        setTopSpeedKmh(kmh);
      }
      processDistanceUpdate(simDist, performance.now() - startTimePerfRef.current);
    }, 50);
  };

  const gpsBadge = gpsAccuracy === null
    ? { bg: '#ca8a04', text: 'GPS STANDBY' }
    : gpsAccuracy <= 10
    ? { bg: '#16a34a', text: `GPS KUAT (±${gpsAccuracy}m)` }
    : { bg: '#ea580c', text: `GPS LEMAH (±${gpsAccuracy}m)` };

  const badge = status === 'ARMED'
    ? { color: '#fbbf24', text: 'SIAP! MAJU UNTUK START...' }
    : status === 'RUNNING'
    ? { color: '#34d399', text: 'GAS POL! BERJALAN...' }
    : status === 'FINISHED'
    ? { color: '#38bdf8', text: `FINISH (${selectedDist.label})` }
    : { color: '#9ca3af', text: 'PILIH JARAK & KLIK SIAP' };

  return (
    <div style={styles.container}>
      <header style={styles.header}>
        <div style={styles.brand}>
          <img src="/dm-logo.svg" alt="DM" style={styles.logo} />
          <div>
            <h1 style={styles.title}>drag-meter</h1>
            <span style={styles.subTitle}>Sensor Fusion + Filter GPS</span>
          </div>
        </div>
        <span style={{ ...styles.gpsDot, backgroundColor: gpsBadge.bg }}>
          {gpsBadge.text}
        </span>
      </header>

      <div style={styles.chipRow}>
        {DISTANCES.map((item) => {
          const active = selectedDist.label === item.label;
          return (
            <button
              key={item.label}
              disabled={status === 'RUNNING'}
              onClick={() => setSelectedDist(item)}
              style={{
                ...styles.chip,
                backgroundColor: active ? '#ef4444' : '#262626',
                borderColor: active ? '#ef4444' : '#404040',
              }}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      <div style={styles.timerBox}>
        <div style={{ ...styles.statusBadge, borderColor: badge.color, color: badge.color }}>
          {badge.text}
        </div>
        <div style={styles.timeText}>{elapsedTime.toFixed(2)}</div>
        <div style={styles.unitText}>DETIK</div>
      </div>

      <div style={styles.card}>
        <div style={styles.metricsRow}>
          <div style={styles.metricItem}>
            <span style={styles.metricLabel}>JARAK</span>
            <span style={styles.metricValue}>{currentDist.toFixed(1)} m</span>
          </div>
          <div style={styles.metricItem}>
            <span style={styles.metricLabel}>SPEED</span>
            <span style={styles.metricValue}>{Math.round(speedKmh)} km/j</span>
          </div>
          <div style={styles.metricItem}>
            <span style={styles.metricLabel}>TOP SPEED</span>
            <span style={styles.metricValue}>{Math.round(topSpeedKmh)} km/j</span>
          </div>
        </div>
        
        <div style={styles.splitRow}>
          <div style={styles.metricItem}>
            <span style={styles.metricLabel}>60 FT</span>
            <span style={styles.metricValue}>{splits.sixtyFt || '-'}</span>
          </div>
          <div style={styles.metricItem}>
            <span style={styles.metricLabel}>100 M</span>
            <span style={styles.metricValue}>{splits.hundredM || '-'}</span>
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', marginTop: '16px' }}>
        {status === 'IDLE' && (
          <button onClick={armSystem} style={{ ...styles.chip, backgroundColor: '#fbbf24', borderColor: '#fbbf24' }}>
            SIAPKAN
          </button>
        )}
        {status === 'ARMED' && (
          <button onClick={resetSystem} style={{ ...styles.chip, backgroundColor: '#ef4444', borderColor: '#ef4444' }}>
            BATALKAN
          </button>
        )}
        {status === 'RUNNING' && (
          <button onClick={resetSystem} style={{ ...styles.chip, backgroundColor: '#ef4444', borderColor: '#ef4444' }}>
            RESET
          </button>
        )}
        {status === 'FINISHED' && (
          <button onClick={resetSystem} style={{ ...styles.chip, backgroundColor: '#fbbf24', borderColor: '#fbbf24' }}>
            ULANGI
          </button>
        )}
      </div>

      <div style={{ marginTop: '20px', textAlign: 'center' }}>
        <button onClick={runSimulation} style={{ ...styles.chip, backgroundColor: '#3b82f6', borderColor: '#3b82f6' }}>
          SIMULASI
        </button>
      </div>

      <div style={{ marginTop: '30px', textAlign: 'center' }}>
        <h2 style={{ fontSize: '16px', marginBottom: '10px' }}>HISTORY</h2>
        {history.length === 0 ? (
          <div style={{ color: '#9ca3af' }}>Belum ada catatan.</div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', color: '#fff' }}>
            <thead>
              <tr>
                <th style={{ borderBottom: '1px solid #404040', padding: '8px' }}>Waktu</th>
                <th style={{ borderBottom: '1px solid #404040', padding: '8px' }}>Jarak</th>
                <th style={{ borderBottom: '1px solid #404040', padding: '8px' }}>Top Speed</th>
                <th style={{ borderBottom: '1px solid #404040', padding: '8px' }}>60 FT</th>
              </tr>
            </thead>
            <tbody>
              {history.map((item) => (
                <tr key={item.id}>
                  <td style={{ borderBottom: '1px solid #404040', padding: '8px' }}>{item.time}</td>
                  <td style={{ borderBottom: '1px solid #404040', padding: '8px' }}>{item.distance}</td>
                  <td style={{ borderBottom: '1px solid #404040', padding: '8px' }}>{item.topSpeed} km/j</td>
                  <td style={{ borderBottom: '1px solid #404040', padding: '8px' }}>{item.sixtyFt}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div style={{ marginTop: '30px', textAlign: 'center', fontSize: '12px', color: '#9ca3af' }}>
        drag-meter - Sensor Fusion + Filter GPS | By OpenAI ChatGPT
      </div>
    </div>
  );
}
