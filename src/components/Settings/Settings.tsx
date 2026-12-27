import { useEffect, useId, useRef, useState } from 'react';
import { loadCustomEmployees } from '../../services/employees';
import { testSlackConnection } from '../../services/slack';
import { DEFAULTS, getSettings, RANGES, saveSettings } from '../../store/settings';
import type { AppSettings, CardShape, DataSource } from '../../store/settings';
import styles from './Settings.module.css';

type TestState = 'idle' | 'pending' | 'ok' | 'err';

// ── Reusable controls ─────────────────────────────────────────────

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      role="switch"
      aria-label={label}
      aria-checked={checked}
      className={`${styles.toggle} ${checked ? styles.toggleOn : ''}`}
      onClick={() => onChange(!checked)}
    >
      <span className={styles.toggleThumb} />
    </button>
  );
}

function ToggleRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className={styles.toggleRow}>
      <div className={styles.toggleInfo}>
        <span className={styles.label}>{label}</span>
        {description && <span className={styles.toggleDesc}>{description}</span>}
      </div>
      <Toggle label={label} checked={checked} onChange={onChange} />
    </div>
  );
}

function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className={styles.segmented} role="group" aria-label={label}>
      {options.map(opt => (
        <button
          key={opt.value}
          aria-pressed={value === opt.value}
          className={`${styles.segBtn} ${value === opt.value ? styles.segBtnActive : ''}`}
          onClick={() => onChange(opt.value)}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

function ColorRow({
  label,
  value,
  defaultValue,
  onChange,
}: {
  label: string;
  value: string;
  defaultValue: string;
  onChange: (v: string) => void;
}) {
  const id = useId();
  return (
    <div className={styles.colorRow}>
      <label htmlFor={id} className={styles.label}>{label}</label>
      <div className={styles.colorPickerRow}>
        <input
          id={id}
          type="color"
          className={styles.colorInput}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
        <span className={styles.colorValue}>{value}</span>
        <button className={styles.testBtn} aria-label={`Reset ${label}`} onClick={() => onChange(defaultValue)}>
          Reset
        </button>
      </div>
    </div>
  );
}

function SliderRow({
  label,
  range: [min, max],
  step,
  value,
  display,
  ticks,
  onChange,
}: {
  label: string;
  range: readonly [number, number];
  step: number;
  value: number;
  display: string;
  ticks: string[];
  onChange: (v: number) => void;
}) {
  const id = useId();
  return (
    <div className={styles.sliderRow}>
      <div className={styles.sliderHeader}>
        <label htmlFor={id} className={styles.label}>{label}</label>
        <span className={styles.sliderValue}>{display}</span>
      </div>
      <input id={id} type="range" className={styles.slider} min={min} max={max} step={step}
        value={value}
        aria-valuetext={display}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <div className={styles.sliderTicks}>{ticks.map((t) => <span key={t}>{t}</span>)}</div>
    </div>
  );
}

function TestStatus({ state, message }: { state: TestState; message: string }) {
  return (
    <div role="status">
      {state !== 'idle' && state !== 'pending' && (
        <div className={`${styles.status} ${state === 'ok' ? styles.ok : styles.err}`}>{message}</div>
      )}
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────

function Settings() {
  const urlId = useId();
  const rolesId = useId();
  const urlTestRef = useRef(0); // ignores results for a URL that has since been edited
  const [s, setS] = useState<AppSettings>(getSettings);
  const [urlTest, setUrlTest]       = useState<TestState>('idle');
  const [urlTestMsg, setUrlTestMsg] = useState('');
  const [slackTest, setSlackTest]       = useState<TestState>('idle');
  const [slackTestMsg, setSlackTestMsg] = useState('');
  const [saveState, setSaveState] = useState<'idle' | 'saved' | 'failed'>('idle');

  useEffect(() => {
    saveSettings(s);
  }, [s]);

  const set = <K extends keyof AppSettings>(key: K, value: AppSettings[K]) =>
    setS((prev) => ({ ...prev, [key]: value }));

  const handleSave = () => {
    if (!saveSettings(s)) {
      setSaveState('failed');
      return;
    }
    setSaveState('saved');
    setTimeout(() => window.location.assign(import.meta.env.BASE_URL), 1200);
  };

  const testCustomUrl = async () => {
    const test = ++urlTestRef.current;
    setUrlTest('pending');
    let state: TestState = 'ok';
    let message: string;
    try {
      const { length } = await loadCustomEmployees(s.customUrl);
      if (!length) throw new Error('Connected, but no users were found');
      message = `✓ Connected — ${length} user${length !== 1 ? 's' : ''} found`;
    } catch (e) {
      state = 'err';
      message = `✗ ${e instanceof Error ? e.message : String(e)}`;
    }
    if (test !== urlTestRef.current) return;
    setUrlTest(state);
    setUrlTestMsg(message);
  };

  const testSlack = async () => {
    setSlackTest('pending');
    try {
      await testSlackConnection();
      setSlackTest('ok');
      setSlackTestMsg('✓ Connected to Slack workspace');
    } catch (e) {
      setSlackTest('err');
      setSlackTestMsg(`✗ ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  const sourceOption = (value: DataSource, name: string, desc: string) => (
    <label className={`${styles.sourceOption} ${s.dataSource === value ? styles.selected : ''}`}>
      <input
        type="radio"
        name="dataSource"
        value={value}
        checked={s.dataSource === value}
        onChange={() => set('dataSource', value)}
      />
      <div className={styles.sourceLabel}>
        <span className={styles.sourceName}>{name}</span>
        <span className={styles.sourceDesc}>{desc}</span>
      </div>
    </label>
  );

  const msToSec = (ms: number) => `${(ms / 1000).toFixed(1)}s`;

  return (
    <div className={styles.page}>
      <div className={styles.container}>
        <div>
          <h1 className={styles.heading}>Settings</h1>
          <p className={styles.subheading}>Saved automatically to this browser.</p>
        </div>

        {/* ── Data source ───────────────────────────────── */}
        <div className={styles.card}>
          <p className={styles.cardTitle}>Profile Data Source</p>

          <div className={styles.sourceOptions}>
            {sourceOption('demo', 'Demo (randomuser.me)', 'Fetch random public profiles with real photos. Good for testing.')}
            {sourceOption('url', 'Custom JSON URL', 'Point to your own endpoint returning { users: [...] }.')}
            {sourceOption('slack', 'Slack Workspace', 'Pull profiles from your Slack workspace via a local proxy.')}
          </div>

          {s.dataSource === 'demo' && (
            <SliderRow label="Number of users" range={RANGES.demoUserCount} step={10}
              value={s.demoUserCount}
              display={String(s.demoUserCount)}
              ticks={['10', '250', '500', '1000']}
              onChange={(v) => set('demoUserCount', v)}
            />
          )}

          {s.dataSource === 'url' && (
            <div className={styles.subField}>
              <label htmlFor={urlId} className={styles.label}>Endpoint URL</label>
              <div className={styles.inputRow}>
                <input
                  className={styles.input}
                  id={urlId}
                  type="url"
                  placeholder="https://your-org.example.com/api/employees"
                  value={s.customUrl}
                  onChange={(e) => { set('customUrl', e.target.value); setUrlTest('idle'); urlTestRef.current++; }}
                />
                <button className={styles.testBtn} onClick={testCustomUrl}
                  disabled={!s.customUrl || urlTest === 'pending'}>
                  {urlTest === 'pending' ? 'Testing…' : 'Test'}
                </button>
              </div>
              <TestStatus state={urlTest} message={urlTestMsg} />
              <div className={styles.info}>
                The endpoint must return JSON in this shape and support CORS:<br />
                <code>{'{ "users": [{ "email": "…", "firstName": "…", "lastName": "…", "role": "…" }] }'}</code>
              </div>
            </div>
          )}

          {s.dataSource === 'slack' && (
            <div className={styles.subField}>
              <div className={styles.inputRow}>
                <button className={styles.testBtn} style={{ flex: 1 }} onClick={testSlack}
                  disabled={slackTest === 'pending'}>
                  {slackTest === 'pending' ? 'Testing…' : 'Test Slack connection'}
                </button>
              </div>
              <TestStatus state={slackTest} message={slackTestMsg} />
              <div className={styles.info}>
                Slack requires a server-side proxy so your token stays private.<br /><br />
                <strong>Setup:</strong><br />
                1. Create a Slack app at <a href="https://api.slack.com/apps" target="_blank" rel="noreferrer">api.slack.com/apps</a><br />
                2. Add OAuth scope: <code>users:read</code><br />
                3. Install to your workspace, copy the <code>xoxb-…</code> Bot Token<br />
                4. Add to <code>.env.local</code> in this project:<br />
                &nbsp;&nbsp;<code>SLACK_TOKEN=xoxb-your-token-here</code><br />
                5. Restart <code>npm run dev</code> — the proxy handles the rest.
              </div>
            </div>
          )}
        </div>

        {/* ── Display ───────────────────────────────────── */}
        <div className={styles.card}>
          <p className={styles.cardTitle}>Display</p>

          <SliderRow label="Featured card duration" range={RANGES.featuredDurationSec} step={1}
            value={s.featuredDurationSec}
            display={`${s.featuredDurationSec}s`}
            ticks={['3s', '9s', '15s']}
            onChange={(v) => set('featuredDurationSec', v)}
          />

          <hr className={styles.divider} />

          <SliderRow label="Scroll speed" range={RANGES.scrollSpeed} step={2}
            value={s.scrollSpeed}
            display={s.scrollSpeed <= 5 ? 'Very slow' : s.scrollSpeed <= 12 ? 'Slow' : s.scrollSpeed <= 20 ? 'Medium' : 'Fast'}
            ticks={['Very slow', 'Medium', 'Fast']}
            onChange={(v) => set('scrollSpeed', v)}
          />

          <hr className={styles.divider} />

          <SliderRow label="Number of rows" range={RANGES.numRowsOverride} step={1}
            value={s.numRowsOverride}
            display={s.numRowsOverride === 0 ? 'Auto' : String(s.numRowsOverride)}
            ticks={['Auto', '10', '25', '50']}
            onChange={(v) => set('numRowsOverride', v)}
          />

          <hr className={styles.divider} />

          <SliderRow label="Tile gap" range={RANGES.tileGap} step={1}
            value={s.tileGap}
            display={`${s.tileGap}px`}
            ticks={['0px', '10px', '20px']}
            onChange={(v) => set('tileGap', v)}
          />

          <hr className={styles.divider} />

          <SliderRow label="Pause between features" range={RANGES.pauseMs} step={100}
            value={s.pauseMs}
            display={msToSec(s.pauseMs)}
            ticks={['0s', '1.5s', '3s']}
            onChange={(v) => set('pauseMs', v)}
          />
        </div>

        {/* ── Card style ────────────────────────────────── */}
        <div className={styles.card}>
          <p className={styles.cardTitle}>Card Style</p>

          <SliderRow label="Card size" range={RANGES.cardSize} step={25}
            value={s.cardSize}
            display={`${s.cardSize}px`}
            ticks={['150px', '325px', '500px']}
            onChange={(v) => set('cardSize', v)}
          />

          <hr className={styles.divider} />

          <div className={styles.settingRow}>
            <span className={styles.label}>Photo shape</span>
            <SegmentedControl<CardShape>
              label="Photo shape"
              options={[
                { value: 'rounded', label: 'Rounded' },
                { value: 'circle',  label: 'Circle'  },
              ]}
              value={s.cardShape}
              onChange={(v) => set('cardShape', v)}
            />
          </div>

          <hr className={styles.divider} />

          <ToggleRow
            label="Show role/title"
            description="Display the person's role beneath their name"
            checked={s.showRole}
            onChange={(v) => set('showRole', v)}
          />
        </div>

        {/* ── Animation ─────────────────────────────────── */}
        <div className={styles.card}>
          <p className={styles.cardTitle}>Animation</p>

          <SliderRow label="Lift speed" range={RANGES.liftMs} step={100}
            value={s.liftMs}
            display={msToSec(s.liftMs)}
            ticks={['0.3s', '1.2s', '2s']}
            onChange={(v) => set('liftMs', v)}
          />

          <hr className={styles.divider} />

          <SliderRow label="Dismiss speed" range={RANGES.dismissMs} step={100}
            value={s.dismissMs}
            display={msToSec(s.dismissMs)}
            ticks={['0.3s', '1.2s', '2s']}
            onChange={(v) => set('dismissMs', v)}
          />
        </div>

        {/* ── Appearance ────────────────────────────────── */}
        <div className={styles.card}>
          <p className={styles.cardTitle}>Appearance</p>

          <ToggleRow
            label="Show clock"
            description="Display the current time and date at the bottom of the wall"
            checked={s.showClock}
            onChange={(v) => set('showClock', v)}
          />

          <hr className={styles.divider} />

          <ToggleRow
            label="Kiosk mode"
            description="Hide the navigation bar without requiring full screen"
            checked={s.kioskMode}
            onChange={(v) => set('kioskMode', v)}
          />
        </div>

        {/* ── Theme ─────────────────────────────────────── */}
        <div className={styles.card}>
          <p className={styles.cardTitle}>Theme</p>

          <ColorRow
            label="Highlight color"
            value={s.highlightColor}
            defaultValue={DEFAULTS.highlightColor}
            onChange={(v) => set('highlightColor', v)}
          />

          <hr className={styles.divider} />

          <ColorRow
            label="Nav bar color"
            value={s.navColor}
            defaultValue={DEFAULTS.navColor}
            onChange={(v) => set('navColor', v)}
          />

          <hr className={styles.divider} />

          <ColorRow
            label="Background color"
            value={s.bgColor}
            defaultValue={DEFAULTS.bgColor}
            onChange={(v) => set('bgColor', v)}
          />
        </div>

        {/* ── Filtering ─────────────────────────────────── */}
        <div className={styles.card}>
          <p className={styles.cardTitle}>Filtering</p>

          <div className={styles.subField}>
            <label htmlFor={rolesId} className={styles.label}>Exclude by role</label>
            <p className={styles.filterDesc}>
              Employees with these roles won't be featured. One role per line, case-insensitive.
            </p>
            <textarea
              id={rolesId}
              className={styles.textarea}
              value={s.excludedRoles}
              onChange={(e) => set('excludedRoles', e.target.value)}
              placeholder={'Engineering\nDesign\nMarketing'}
              rows={5}
              spellCheck={false}
            />
          </div>
        </div>

        {/* ── Actions ───────────────────────────────────── */}
        {saveState === 'failed' && (
          <div role="alert" className={`${styles.status} ${styles.err}`}>
            This browser blocked saving settings. Allow site storage and try again.
          </div>
        )}
        {saveState === 'saved' ? (
          <div role="status" className={styles.savedBanner}>✓ Saved — reloading…</div>
        ) : (
          <button className={styles.saveBtn} onClick={handleSave}>Save &amp; Reload</button>
        )}
      </div>
    </div>
  );
}

export default Settings;
