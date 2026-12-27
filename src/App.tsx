import { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Link, useLocation } from 'react-router-dom';
import type { Employee } from './types';
import { loadEmployees } from './services/employees';
import { getSettings } from './store/settings';
import Navigation from './components/Navigation/Navigation';
import Facewall from './components/Facewall/Facewall';
import Settings from './components/Settings/Settings';

interface LoadResult {
  source: string; // the settings this was loaded for; a mismatch means it is out of date
  employees: Employee[];
  error: string | null;
}

function AppShell() {
  const location = useLocation();
  const [result, setResult] = useState<LoadResult | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const isWallRoute = location.pathname === '/';
  const settings = getSettings();
  const { dataSource, customUrl, demoUserCount } = settings;
  const source = JSON.stringify([dataSource, customUrl, demoUserCount]);

  // Only the wall needs employees, so a broken source never blocks the Settings page
  useEffect(() => {
    if (!isWallRoute) return;
    let cancelled = false;
    const finish = (r: Omit<LoadResult, 'source'>) => {
      if (!cancelled) setResult({ source, ...r });
    };
    loadEmployees({ dataSource, customUrl, demoUserCount })
      .then((employees) => finish({ employees, error: null }))
      .catch((e) => finish({ employees: [], error: String(e) }));
    return () => { cancelled = true; };
  }, [isWallRoute, source, dataSource, customUrl, demoUserCount]);

  useEffect(() => {
    const handler = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', handler);
    return () => document.removeEventListener('fullscreenchange', handler);
  }, []);

  const navHidden = (isFullscreen || settings.kioskMode) && isWallRoute;

  if (isWallRoute && result?.source !== source) {
    return (
      <div
        role="status"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          height: '100vh',
          background: '#445560',
          color: '#fff',
          fontSize: '1.2em',
        }}
      >
        Loading…
      </div>
    );
  }

  if (isWallRoute && result?.error) {
    return (
      <div
        role="alert"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          height: '100vh',
          background: '#1a1a1a',
          color: '#ef5350',
          flexDirection: 'column',
          gap: 12,
          padding: 32,
          textAlign: 'center',
        }}
      >
        <strong style={{ fontSize: '1.1em' }}>Failed to load employees</strong>
        <code style={{ fontSize: '0.85em', color: '#aaa', maxWidth: 480 }}>{result.error}</code>
        <Link to="/settings" style={{ color: '#60a5fa', marginTop: 8 }}>
          Go to Settings →
        </Link>
      </div>
    );
  }

  return (
    <>
      <Navigation hidden={navHidden} navColor={settings.navColor} />
      <Routes>
        <Route
          path="/"
          element={
            <Facewall
              employees={result?.employees ?? []}
              featuredDurationSec={settings.featuredDurationSec}
              scrollSpeed={settings.scrollSpeed}
              highlightColor={settings.highlightColor}
              bgColor={settings.bgColor}
              numRowsOverride={settings.numRowsOverride}
              cardSize={settings.cardSize}
              liftMs={settings.liftMs}
              dismissMs={settings.dismissMs}
              pauseMs={settings.pauseMs}
              showRole={settings.showRole}
              tileGap={settings.tileGap}
              cardShape={settings.cardShape}
              showClock={settings.showClock}
              excludedRoles={settings.excludedRoles}
              navHidden={navHidden}
            />
          }
        />
        <Route path="/settings" element={<Settings />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}

function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <AppShell />
    </BrowserRouter>
  );
}

export default App;
