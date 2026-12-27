import { memo, useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import type { Employee } from '../../types';
import type { CardShape } from '../../store/settings';
import { gravatarUrlSized } from '../../utils/gravatar';
import { getFeaturable, initials, splitRows } from '../../utils/wall';
import styles from './Facewall.module.css';

interface Props {
  employees: Employee[];
  featuredDurationSec?: number;
  scrollSpeed?: number;
  highlightColor?: string;
  bgColor?: string;
  numRowsOverride?: number;
  cardSize?: number;
  liftMs?: number;
  dismissMs?: number;
  pauseMs?: number;
  showRole?: boolean;
  tileGap?: number;
  cardShape?: CardShape;
  showClock?: boolean;
  excludedRoles?: string;
  navHidden?: boolean;
}

type Phase = 'highlight' | 'lifting' | 'show' | 'dismiss' | 'pause';

interface Selection {
  employee: Employee;
  src: string;
  tileLeft: number;
  tileTop: number;
}

interface Position {
  left: number;
  top: number;
}

const NAV_H            = 44;
const DEFAULT_COLOR    = '#a855f7';
const HIGHLIGHT_MS     = 1000;
const PHOTO_TIMEOUT_MS = 10_000;
const NO_TILE_RETRY_MS = 1000;
const FAILED_RETRY_MS  = 5000;

function hexToRgba(hex: string, alpha: number): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function calcNumRows(n: number): number {
  if (n <= 12)   return 2;
  if (n <= 24)   return 3;
  if (n <= 40)   return 4;
  if (n <= 60)   return 5;
  if (n <= 84)   return 6;
  if (n <= 200)  return 7;
  if (n <= 600)  return 8;
  if (n <= 2000) return 9;
  return 10;
}

function findTiles(id: number): HTMLElement[] {
  return Array.from(document.querySelectorAll<HTMLElement>(`[data-facewall-id="${id}"]`));
}

/** Position of the on-screen tile closest to the horizontal center, if any. */
function closestTilePos(tiles: HTMLElement[]): Position | null {
  const cx = window.innerWidth / 2;
  let bestDist = Infinity;
  let result: Position | null = null;
  for (const el of tiles) {
    const r = el.getBoundingClientRect();
    if (r.right < 0 || r.left > window.innerWidth) continue;
    const dist = Math.abs(r.left + r.width / 2 - cx);
    if (dist < bestDist) { bestDist = dist; result = { left: r.left, top: r.top }; }
  }
  return result;
}

/** Ids of employees with a tile centered outside the outermost 15% of the viewport. */
function findCentralIds(): Set<number> {
  const margin = window.innerWidth * 0.15;
  const ids = new Set<number>();
  for (const el of document.querySelectorAll<HTMLElement>('[data-facewall-id]')) {
    const r = el.getBoundingClientRect();
    const center = r.left + r.width / 2;
    if (center >= margin && center <= window.innerWidth - margin) ids.add(Number(el.dataset.facewallId));
  }
  return ids;
}

// ── Clock overlay ─────────────────────────────────────────────────
function Clock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  return (
    <div className={styles.clock}>
      <div className={styles.clockTime}>
        {now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
      </div>
      <div className={styles.clockDate}>
        {now.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })}
      </div>
    </div>
  );
}

// ── Tile ──────────────────────────────────────────────────────────
// Memoized: phase changes re-render the wall, which can hold 20,000 tiles.
const Tile = memo(function Tile({
  emp,
  size,
  faded,
  onClick,
}: {
  emp: Employee;
  size: number;
  faded: boolean;
  onClick?: (emp: Employee) => void;
}) {
  const [imgLoaded, setImgLoaded] = useState(false);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const src = emp.gravatar ? gravatarUrlSized(emp.gravatar, size) : null;

  return (
    <div
      data-facewall-id={emp.id}
      className={styles.tile}
      style={{
        width: size,
        height: size,
        opacity: faded ? 0 : 1,
        transition: 'opacity 0.4s ease',
        cursor: onClick ? 'pointer' : 'default',
      }}
      onClick={() => onClick?.(emp)}
    >
      {!src || src === failedSrc ? (
        <div className={styles.tileInitials} style={{ fontSize: size * 0.32 }}>{initials(emp)}</div>
      ) : (
        <img
          src={src}
          alt=""
          loading="lazy"
          style={{ opacity: imgLoaded ? 1 : 0, transition: 'opacity 0.4s' }}
          onLoad={() => setImgLoaded(true)}
          onError={() => setFailedSrc(src)}
        />
      )}
    </div>
  );
});

// ── Highlight ring ────────────────────────────────────────────────
function HighlightRing({
  employeeId,
  tileSize,
  color,
}: {
  employeeId: number;
  tileSize: number;
  color: string;
}) {
  const [pos, setPos] = useState<Position | null>(null);
  const rafRef = useRef<number>(0);

  useEffect(() => {
    const tiles = findTiles(employeeId);
    const update = () => {
      setPos(closestTilePos(tiles));
      rafRef.current = requestAnimationFrame(update);
    };
    rafRef.current = requestAnimationFrame(update);
    return () => cancelAnimationFrame(rafRef.current);
  }, [employeeId]);

  if (!pos) return null;

  return (
    <div
      className={styles.highlightRing}
      style={{
        left: pos.left,
        top:  pos.top,
        width:  tileSize,
        height: tileSize,
        '--ring-color': color,
        '--ring-glow':  hexToRgba(color, 0.35),
      } as React.CSSProperties}
    />
  );
}

// ── Featured card ─────────────────────────────────────────────────
function FeaturedCard({
  sel,
  phase,
  tileSize,
  dismissPos,
  highlightColor,
  cardSize,
  showRole,
  cardShape,
  liftMs,
  dismissMs,
}: {
  sel: Selection;
  phase: 'lifting' | 'show' | 'dismiss';
  tileSize: number;
  dismissPos: Position | null;
  highlightColor: string;
  cardSize: number;
  showRole: boolean;
  cardShape: CardShape;
  liftMs: number;
  dismissMs: number;
}) {
  const [arrived, setArrived] = useState(false);

  useEffect(() => {
    let id2 = 0;
    const id1 = requestAnimationFrame(() => {
      id2 = requestAnimationFrame(() => setArrived(true));
    });
    return () => { cancelAnimationFrame(id1); cancelAnimationFrame(id2); };
  }, []);

  const isLifting = phase === 'lifting';
  const isDismiss = phase === 'dismiss';
  const atStart   = isLifting && !arrived;

  const cx = window.innerWidth  / 2;
  const cy = window.innerHeight / 2;

  const fromX     = (sel.tileLeft + tileSize / 2) - cx;
  const fromY     = (sel.tileTop  + tileSize / 2) - cy;
  const fromScale = tileSize / cardSize;

  const dPos    = dismissPos ?? { left: sel.tileLeft, top: sel.tileTop };
  const toX     = (dPos.left + tileSize / 2) - cx;
  const toY     = (dPos.top  + tileSize / 2) - cy;
  const toScale = tileSize / cardSize;

  let flyTransform: string;
  let opacity: number;
  let flyTransition: string;

  if (atStart) {
    flyTransform  = `translate(${fromX}px, ${fromY}px) scale(${fromScale}) rotateY(-90deg)`;
    opacity       = 0;
    flyTransition = 'none';
  } else if (isDismiss) {
    flyTransform  = `translate(${toX}px, ${toY}px) scale(${toScale}) rotateY(-90deg)`;
    opacity       = 0;
    flyTransition = `transform ${dismissMs}ms cubic-bezier(0.22, 1, 0.36, 1), opacity 0.4s ease`;
  } else {
    flyTransform  = 'translate(0,0) scale(1) rotateY(0deg)';
    opacity       = 1;
    flyTransition = `transform ${liftMs}ms cubic-bezier(0.22, 1, 0.36, 1), opacity 0.3s ease`;
  }

  const showMeta   = !atStart && !isDismiss;
  const showWobble = arrived && !isDismiss;
  const backdropBg = `radial-gradient(ellipse at center, ${hexToRgba(highlightColor, 0.28)} 0%, rgba(0,0,0,0.62) 68%)`;
  const isCircle   = cardShape === 'circle';

  return (
    <>
      <div
        className={styles.backdrop}
        style={{ opacity: atStart || isDismiss ? 0 : 1, background: backdropBg }}
      />
      <div className={styles.cardWrapper}>
        <div style={{ transform: flyTransform, opacity, transition: flyTransition }}>
          <div
            className={showWobble ? styles.cardWobble : undefined}
            style={{
              '--card-glow':      highlightColor,
              '--card-glow-soft': hexToRgba(highlightColor, 0.45),
              '--card-size':      `${cardSize}px`,
            } as React.CSSProperties}
          >
            <div className={`${styles.card} ${isCircle ? styles.cardCircle : ''}`}>
              {/* Photo / initials — wrapped for circle glow */}
              <div className={isCircle ? styles.circlePhotoWrapper : undefined}>
                {sel.src ? (
                  <img
                    className={`${styles.cardPhoto} ${isCircle ? styles.cardPhotoCircle : ''}`}
                    src={sel.src}
                    alt=""
                  />
                ) : (
                  <div className={`${styles.cardInitials} ${isCircle ? styles.cardInitialsCircle : ''}`}>
                    {initials(sel.employee)}
                  </div>
                )}
              </div>

              {/* Name / role */}
              <div
                className={styles.cardBody}
                style={{
                  opacity:    showMeta ? 1 : 0,
                  transform:  showMeta ? 'translateY(0)' : 'translateY(8px)',
                  transition: 'opacity 0.4s ease 0.2s, transform 0.4s ease 0.2s',
                }}
              >
                <div className={styles.cardName}>
                  {sel.employee.firstName} {sel.employee.lastName}
                </div>
                {showRole && sel.employee.role && (
                  <div className={styles.cardRole}>{sel.employee.role}</div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

// ── Main component ────────────────────────────────────────────────
function Facewall({
  employees,
  featuredDurationSec = 5,
  scrollSpeed = 8,
  highlightColor = DEFAULT_COLOR,
  bgColor = '#1a2535',
  numRowsOverride = 0,
  cardSize = 300,
  liftMs = 800,
  dismissMs = 1200,
  pauseMs = 700,
  showRole = true,
  tileGap = 0,
  cardShape = 'rounded',
  showClock = false,
  excludedRoles = '',
  navHidden = false,
}: Props) {
  const [vh, setVh] = useState(window.innerHeight);
  const [vw, setVw] = useState(window.innerWidth);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [phase, setPhase]         = useState<Phase>('pause');
  const [fadedId, setFadedId]        = useState<number | null>(null);
  const [dismissPos, setDismissPos]  = useState<Position | null>(null);
  const [isPaused, setIsPaused]      = useState(false);

  const timerRef      = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Bumped whenever the current cycle is cancelled, so late photo probes are ignored
  const cycleRef      = useRef(0);
  const seenRef       = useRef(new Set<number>());
  const failedRef     = useRef(new Set<number>());
  const durationRef   = useRef(featuredDurationSec * 1000);
  const tileSizeRef   = useRef(150);
  const isPausedRef   = useRef(false);
  const resumeFnRef   = useRef<(() => void) | null>(null);

  durationRef.current   = featuredDurationSec * 1000;
  isPausedRef.current   = isPaused;

  // Timing refs so callbacks always see latest values without re-creating them
  const liftMsRef    = useRef(liftMs);    liftMsRef.current    = liftMs;
  const dismissMsRef = useRef(dismissMs); dismissMsRef.current = dismissMs;
  const pauseMsRef   = useRef(pauseMs);   pauseMsRef.current   = pauseMs;

  useEffect(() => {
    const h = () => { setVh(window.innerHeight); setVw(window.innerWidth); };
    window.addEventListener('resize', h);
    return () => window.removeEventListener('resize', h);
  }, []);

  // Spacebar → pause / resume
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.code === 'Space' &&
        !e.repeat &&
        !(e.target instanceof Element && e.target.closest('a, button, input, textarea'))
      ) {
        e.preventDefault();
        setIsPaused(prev => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // When unpausing, fire any stored resume callback
  useEffect(() => {
    if (!isPaused && resumeFnRef.current) {
      const fn = resumeFnRef.current;
      resumeFnRef.current = null;
      fn();
    }
  }, [isPaused]);

  const { numRows, rowData } = useMemo(() => {
    if (!employees.length) return { numRows: 0, rowData: [] as Employee[][] };
    const n  = employees.length;
    const nr = numRowsOverride > 0
      ? Math.min(numRowsOverride, n)
      : Math.min(calcNumRows(n), n);
    return { numRows: nr, rowData: splitRows(shuffle(employees), nr) };
  }, [employees, numRowsOverride]);

  const tileSize      = numRows > 0 ? Math.floor((vh - (navHidden ? 0 : NAV_H)) / numRows) : 150;
  tileSizeRef.current = tileSize;

  const featurableIds = useMemo(
    () => new Set(getFeaturable(employees, excludedRoles).map((e) => e.id)),
    [employees, excludedRoles]
  );

  // Prefer the middle rows, where the highlight ring is never cut off
  const pool = useMemo(() => {
    const featurable = (rows: Employee[][]) => rows.flat().filter((e) => featurableIds.has(e.id));
    const middle = featurable(rowData.slice(1, -1));
    return middle.length ? middle : featurable(rowData);
  }, [rowData, featurableIds]);

  // ── Sequence controller ──────────────────────────────────────────
  const clear = useCallback(() => {
    cycleRef.current++;
    resumeFnRef.current = null;
    if (timerRef.current) clearTimeout(timerRef.current);
  }, []);

  const showNext = useCallback(function next(forceEmp?: Employee) {
    clear();
    const cycle = cycleRef.current;
    const schedule = (fn: () => void, ms: number) => {
      timerRef.current = setTimeout(fn, ms);
    };

    if (!forceEmp && isPausedRef.current) {
      resumeFnRef.current = () => next();
      return;
    }

    let emp = forceEmp;
    if (!emp) {
      const central    = findCentralIds();
      const candidates = pool.filter((e) => central.has(e.id) && !failedRef.current.has(e.id));
      if (!candidates.length) {
        // Failed photos may be a temporary outage, so give them another chance
        const hadFailures = failedRef.current.size > 0;
        failedRef.current.clear();
        schedule(() => next(), hadFailures ? FAILED_RETRY_MS : NO_TILE_RETRY_MS);
        return;
      }
      let unseen = candidates.filter((e) => !seenRef.current.has(e.id));
      if (!unseen.length) {
        candidates.forEach((e) => seenRef.current.delete(e.id));
        unseen = candidates;
      }
      emp = unseen[Math.floor(Math.random() * unseen.length)];
    }
    const employee = emp;
    seenRef.current.add(employee.id);

    const tilePos = () => closestTilePos(findTiles(employee.id));
    const tilePosOrCenter = () => tilePos() ?? {
      left: window.innerWidth  / 2 - tileSizeRef.current / 2,
      top:  window.innerHeight / 2 - tileSizeRef.current / 2,
    };

    const dismiss = () => {
      setDismissPos(tilePosOrCenter());
      setFadedId(null);
      setPhase('dismiss');

      schedule(() => {
        setSelection(null);
        setDismissPos(null);
        setPhase('pause');
        schedule(() => next(), pauseMsRef.current);
      }, dismissMsRef.current);
    };

    const src   = gravatarUrlSized(employee.gravatar!, cardSize);
    const probe = new Image();

    const fail = () => {
      if (cycleRef.current !== cycle) return;
      failedRef.current.add(employee.id);
      next();
    };

    probe.onload = () => {
      if (cycleRef.current !== cycle) return;
      if (timerRef.current) clearTimeout(timerRef.current);

      // The tile may have scrolled away while its photo was loading
      if (!forceEmp && !tilePos()) {
        next();
        return;
      }

      // Phase 1: highlight
      const initialPos = tilePosOrCenter();
      setFadedId(null);
      setDismissPos(null);
      setSelection({ employee, src, tileLeft: initialPos.left, tileTop: initialPos.top });
      setPhase('highlight');

      schedule(() => {
        // Phase 2: lifting
        const liftPos = tilePosOrCenter();
        setFadedId(employee.id);
        setSelection({ employee, src, tileLeft: liftPos.left, tileTop: liftPos.top });
        setPhase('lifting');

        schedule(() => {
          // Phase 3: show
          setPhase('show');

          schedule(() => {
            // Phase 4: dismiss (or store for resume if paused)
            if (isPausedRef.current) resumeFnRef.current = dismiss;
            else dismiss();
          }, durationRef.current);
        }, liftMsRef.current);
      }, HIGHLIGHT_MS);
    };

    probe.onerror = fail;
    schedule(fail, PHOTO_TIMEOUT_MS);
    probe.src = src;
  }, [clear, pool, cardSize]);

  // Click a tile to feature it immediately
  const handleTileClick = useCallback((emp: Employee) => {
    clear();
    isPausedRef.current = false;
    setIsPaused(false);
    setSelection(null);
    setFadedId(null);
    setDismissPos(null);
    setPhase('pause');
    timerRef.current = setTimeout(() => showNext(emp), 50);
  }, [clear, showNext]);

  useEffect(() => {
    if (!pool.length) return;
    timerRef.current = setTimeout(() => showNext(), 800);
    return clear;
  }, [pool, showNext, clear]);

  if (!rowData.length) {
    return (
      <div className={styles.root} style={{ background: bgColor }}>
        <div className={styles.empty} role="status">
          No employees found. Check the data source in <Link to="/settings">Settings</Link>.
        </div>
      </div>
    );
  }

  return (
    <div className={styles.root} style={{ background: bgColor }}>
      {/* ── Scrolling rows ───────────────────────────────── */}
      <div
        className={styles.rowsContainer}
        style={{ top: navHidden ? 0 : NAV_H }}
      >
        {rowData.map((row, ri) => {
          const goLeft = ri % 2 === 0;
          // Repeat short rows until one loop fills the viewport, so no gap scrolls into view.
          // One loop width includes trailing gap so -50% lands exactly at second copy
          const rowWidth = row.length * (tileSize + tileGap);
          const repeats  = Math.max(1, Math.ceil(vw / rowWidth));
          const oneLoop  = rowWidth * repeats;
          const duration = oneLoop / scrollSpeed;

          return (
            <div key={ri} className={styles.row} style={{ height: tileSize }}>
              <div
                className={styles.rowStrip}
                style={{
                  width:     oneLoop * 2,
                  height:    tileSize,
                  gap:       tileGap,
                  animation: `${goLeft ? 'facewallScrollLeft' : 'facewallScrollRight'} ${duration}s linear infinite`,
                }}
              >
                {Array.from({ length: repeats * 2 }, () => row).flat().map((emp, i) => (
                  <Tile
                    key={`${ri}-${i}`}
                    emp={emp}
                    size={tileSize}
                    faded={emp.id === fadedId}
                    onClick={featurableIds.has(emp.id) ? handleTileClick : undefined}
                  />
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* ── Highlight ring ────────────────────────────────── */}
      {selection && phase === 'highlight' && (
        <HighlightRing
          employeeId={selection.employee.id}
          tileSize={tileSize}
          color={highlightColor}
        />
      )}

      {/* ── Featured card ────────────────────────────────── */}
      {selection && (phase === 'lifting' || phase === 'show' || phase === 'dismiss') && (
        <FeaturedCard
          sel={selection}
          phase={phase as 'lifting' | 'show' | 'dismiss'}
          tileSize={tileSize}
          dismissPos={dismissPos}
          highlightColor={highlightColor}
          cardSize={cardSize}
          showRole={showRole}
          cardShape={cardShape}
          liftMs={liftMs}
          dismissMs={dismissMs}
        />
      )}

      {/* ── Clock ────────────────────────────────────────── */}
      {showClock && <Clock />}

      {/* ── Pause indicator ──────────────────────────────── */}
      {isPaused && (
        <div className={styles.pauseBadge}>
          ⏸ Paused — press Space to resume
        </div>
      )}
    </div>
  );
}

export default Facewall;
