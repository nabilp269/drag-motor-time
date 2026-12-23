import { useState, useEffect, useRef } from 'react';
import { DISTANCES, getDistanceMeters, styles } from './dragUtils';

export default function App() {
  const [selectedDist, setSelectedDist] = useState(DISTANCES[2]);
  const [status, setStatus] = useState('IDLE');
  const [elapsedTime, setElapsedTime] = useState(0);
  const [currentDist, setCurrentDist] = useState(0);
  const [speedKmh, setSpeedKmh] = useState(0);
  const [topSpeedKmh, setTopSpeedKmh] = useState(0);
  const [gpsReady, setGpsReady] = useState(false);
  const [splits, setSplits] = useState({ sixtyFt: null, hundredM: null });
  const [history, setHistory] = useState([]);
  const [sensitivity, setSensitivity] = useState(2.2);

  const statusRef = useRef(status);
  const startPosRef = useRef(null);
  const lastDistRef = useRef(0);
  const lastTimeMsRef = useRef(0);
  const startTimePerfRef = useRef(0);
  const timerIntervalRef = useRef(null);
  const simIntervalRef = useRef(null);
  const targetMetersRef = useRef(selectedDist.meters);
  const splitsRef = useRef({ sixtyFt: null, hundredM: null });
  const topSpeedRef = useRef(0);

  useEffect(() => { statusRef.current = status; }, [status]);
  useEffect(() => { targetMetersRef.current = selectedDist.meters; }, [selectedDist]);

  useEffect(() => {
    if (!('geolocation' in navigator)) return;
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        setGpsReady(true);
        const speed = pos.coords.speed ? pos.coords.speed * 3.6 : 0;
        setSpeedKmh(speed);
        if (statusRef.current === 'ARMED') {
          startPosRef.current = { lat: pos.coords.latitude, lon: pos.coords.longitude };
        } else if (statusRef.current === 'RUNNING' && startPosRef.current) {
          if (speed > topSpeedRef.current) {
            topSpeedRef.current = speed;
            setTopSpeedKmh(speed);
          }
          const nowMs = performance.now() - startTimePerfRef.current;
          const dist = getDistanceMeters(
            startPosRef.current.lat, startPosRef.current.lon,
            pos.coords.latitude, pos.coords.longitude
          );
          processDistanceUpdate(dist, nowMs);
        }
      },
      (err) => console.warn('GPS standby:', err.message),
      { enableHighAccuracy: true, maximumAge: 0, timeout: 5000 }
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, []);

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
    resetMetrics();
    setStatus('ARMED');
  };

  const startRace = () => {
    startTimePerfRef.current = performance.now();
    setStatus('RUNNING');
    timerIntervalRef.current = setInterval(() => {
      setElapsedTime((performance.now() - startTimePerfRef.current) / 1000);
    }, 20);
  };

  const finishRace = (finalTime) => {
    clearInterval(timerIntervalRef.current);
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
    clearInterval(simIntervalRef.current);
    setElapsedTime(0);
    setCurrentDist(0);
    setSpeedKmh(0);
    setTopSpeedKmh(0);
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
          <img src="/logo-dm.svg" alt="Logo drag-meter" style={styles.logo} />
          <div>
            <h1 style={styles.title}>drag-meter</h1>
          <span style={styles.subTitle}>GPS + Launch Sensor</span>
          </div>
        </div>
        <span style={{ ...styles.gpsDot, backgroundColor: gpsReady ? '#16a34a' : '#ca8a04' }}>
          {gpsReady ? 'GPS AKTIF' : 'STANDBY (LOKAL)'}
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
          <span>60 FT: <b>{splits.sixtyFt ? `${splits.sixtyFt}s` : '-'}</b></span>
          <span>100 M: <b>{splits.hundredM ? `${splits.hundredM}s` : '-'}</b></span>
        </div>
      </div>

      <div style={styles.sliderBox}>
        <div style={styles.sliderHeader}>
          <span>Sensitivitas Start (Getaran Mesin)</span>
          <span>{sensitivity.toFixed(1)} m/s²</span>
        </div>
        <input
          type="range"
          min="1.0"
          max="5.0"
          step="0.2"
          value={sensitivity}
          onChange={(e) => setSensitivity(parseFloat(e.target.value))}
          style={styles.sliderInput}
        />
      </div>

      <div style={styles.controlGroup}>
        <button
          onClick={status === 'IDLE' ? armSystem : resetSystem}
          style={{ ...styles.mainBtn, backgroundColor: status === 'IDLE' ? '#16a34a' : '#dc2626' }}
        >
          {status === 'IDLE' ? 'KLIK SIAP (ARM)' : 'RESET'}
        </button>

        {status === 'IDLE' && (
          <button onClick={runSimulation} style={styles.simBtn}>
            TES SIMULASI MOTOR JALAN (DEMO)
          </button>
        )}
      </div>

      {history.length > 0 && (
        <div style={styles.historyBox}>
          <div style={styles.historyTitle}>RIWAYAT RUN TERAKHIR</div>
          {history.map((item, idx) => (
            <div key={item.id} style={styles.historyItem}>
              <span>#{history.length - idx} ({item.distance})</span>
              <span>60ft: {item.sixtyFt}s</span>
              <span style={styles.historyHighlight}>{item.time}s ({item.topSpeed} km/j)</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
