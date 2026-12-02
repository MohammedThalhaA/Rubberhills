import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  KeyRound,
  Lock,
  Eye,
  EyeOff,
  Loader2,
  X,
  Check,
  RotateCcw,
  Search,
  Layers,
  Home,
  Info,
  Building2,
  Palette,
  GraduationCap,
  CalendarClock,
  Phone,
  ShieldCheck,
  Newspaper,
  Briefcase,
  FileText,
  Settings,
  Images,
  Wrench,
  LayoutGrid,
  ServerCog,
  LogOut,
  ArrowLeft,
  ExternalLink,
  AlertCircle,
  CornerDownRight,
  Timer,
  Code2,
} from 'lucide-react';
import { devApi, getDevToken, setDevToken } from '../../content/cmsApi';
import { MODULES, MODULE_MAP, TOP_MODULES, childrenOf, normaliseSettings, isOn } from '../../content/modules';
import { useReplaceSettings } from '../../content/SiteContentContext';
import './DevMode.css';

/*
 * Developer Mode – opened with Ctrl+Shift+D (Cmd+Shift+D on Mac) anywhere on /admin.
 *  1. Unlock screen: developer passcode (DEV_ACCESS_KEY in the server settings)
 *  2. Developer Console: Module Management (every page, section and admin area,
 *     plus Maintenance Mode) and System & Security.
 * The session locks itself after 15 minutes without activity.
 */

const IDLE_LIMIT_MS = 15 * 60 * 1000;
const ICONS = { Home, Info, Building2, Palette, GraduationCap, CalendarClock, Phone, ShieldCheck, Newspaper, Briefcase, FileText, Settings, Images, KeyRound };

export function useDevShortcut(onOpen) {
  useEffect(() => {
    const handler = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && !e.altKey && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        e.stopPropagation();
        onOpen();
      }
    };
    window.addEventListener('keydown', handler, true);
    return () => window.removeEventListener('keydown', handler, true);
  }, [onOpen]);
}

/* ------------------------------------------------------------------ */
/* Unlock screen                                                       */
/* ------------------------------------------------------------------ */

function UnlockScreen({ onUnlocked, onCancel }) {
  const [key, setKey] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const inputRef = useRef(null);

  useEffect(() => inputRef.current?.focus(), []);
  useEffect(() => {
    const esc = (e) => e.key === 'Escape' && onCancel();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onCancel]);

  const submit = async (e) => {
    e.preventDefault();
    if (!key) return;
    setBusy(true);
    setError('');
    try {
      const res = await devApi.login(key);
      setDevToken(res.token);
      onUnlocked(res.features);
    } catch (err) {
      setError(err.message);
      setKey('');
      inputRef.current?.focus();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="dvu-overlay" role="dialog" aria-modal="true" aria-labelledby="dvu-title" onMouseDown={(e) => e.target === e.currentTarget && onCancel()}>
      <form className="dvu-card" onSubmit={submit}>
        <span className="dvu-glow" aria-hidden="true" />
        <button type="button" className="dvu-close" onClick={onCancel} aria-label="Close">
          <X size={18} />
        </button>
        <div className="dvu-icon" aria-hidden="true">
          <KeyRound size={30} />
        </div>
        <h2 id="dvu-title" className="dvu-title">
          Developer Mode <span className="dvu-badge">DEVELOPER</span>
        </h2>
        <p className="dvu-sub">Website Module Management, Maintenance &amp; System Configuration</p>

        <label className="dvu-label" htmlFor="dvu-key">
          Developer Access Passcode
        </label>
        <div className={`dvu-field ${error ? 'has-error' : ''}`}>
          <span className="dvu-field-icon">
            <Lock size={18} />
          </span>
          <input
            id="dvu-key"
            ref={inputRef}
            type={show ? 'text' : 'password'}
            value={key}
            onChange={(e) => {
              setKey(e.target.value);
              setError('');
            }}
            placeholder="Enter developer passcode…"
            autoComplete="off"
            spellCheck={false}
          />
          <button type="button" className="dvu-eye" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide passcode' : 'Show passcode'}>
            {show ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
        {error && (
          <p className="dvu-error" role="alert">
            <AlertCircle size={15} /> {error}
          </p>
        )}

        <button type="submit" className="dvu-unlock" disabled={busy || !key}>
          {busy ? <Loader2 size={18} className="dvc-spin" /> : <KeyRound size={18} />}
          {busy ? 'Verifying…' : 'Unlock Developer Access'}
        </button>
        <button type="button" className="dvu-cancel" onClick={onCancel}>
          Cancel
        </button>
        <p className="dvu-note">
          <Lock size={13} /> Session auto-locks after 15 minutes of inactivity
        </p>
      </form>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Console building blocks                                             */
/* ------------------------------------------------------------------ */

function Toggle({ checked, onChange, disabled, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={`dvc-toggle ${checked ? 'is-on' : ''}`}
      onClick={() => !disabled && onChange(!checked)}
      disabled={disabled}
    >
      <span className="dvc-toggle-thumb" />
    </button>
  );
}

function ColumnCell({ module, column, settings, setCol }) {
  const value = settings.modules[module.id]?.[column];
  if (value === null || value === undefined) {
    return <span className="dvc-na" title="Not used here">—</span>;
  }
  const locked = module.locked?.includes(column);
  const parentOff = module.parent && !isOn(settings, module.parent, column);
  const effective = isOn(settings, module.id, column);
  let text = effective ? 'Enabled' : 'Disabled';
  if (locked) text = 'Always on';
  else if (parentOff) text = 'Hidden by parent';

  return (
    <div className={`dvc-cell ${parentOff ? 'is-muted' : ''}`}>
      <Toggle
        checked={locked ? true : value && !parentOff}
        disabled={locked || parentOff}
        onChange={(v) => setCol(module.id, column, v)}
        label={`${module.label} – ${column === 'website' ? 'website' : 'owner admin'}`}
      />
      <span className={`dvc-cell-text ${effective ? 'is-on' : ''}`}>{text}</span>
      {column === 'website' && module.menu && (
        <label className={`dvc-menu-opt ${!effective ? 'is-disabled' : ''}`}>
          <input
            type="checkbox"
            checked={!!settings.modules[module.id]?.menu}
            disabled={!effective}
            onChange={(e) => setCol(module.id, 'menu', e.target.checked)}
          />
          Show in top menu
        </label>
      )}
    </div>
  );
}

function ModuleRow({ module, settings, setCol, depth }) {
  const Icon = depth === 0 ? ICONS[module.icon] || Layers : CornerDownRight;
  return (
    <div className={`dvc-row ${depth ? 'is-sub' : ''}`} style={{ '--depth': depth }}>
      <div className="dvc-mod">
        <span className={`dvc-mod-icon ${depth ? 'is-sub' : ''}`}>
          <Icon size={depth ? 16 : 19} />
        </span>
        <div className="dvc-mod-text">
          <div className="dvc-mod-title">
            <strong>{module.label}</strong>
            <span className="dvc-chip">{depth === 0 ? 'Top-level module' : 'Sub-module'}</span>
          </div>
          <p>{module.description}</p>
        </div>
      </div>
      <ColumnCell module={module} column="website" settings={settings} setCol={setCol} />
      <ColumnCell module={module} column="admin" settings={settings} setCol={setCol} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Developer Console                                                   */
/* ------------------------------------------------------------------ */

const settingsForSave = (settings) => ({
  modules: Object.fromEntries(
    Object.entries(settings.modules).map(([id, cols]) => [
      id,
      Object.fromEntries(Object.entries(cols).filter(([, v]) => typeof v === 'boolean')),
    ])
  ),
  maintenance: settings.maintenance,
});

function Console({ initial, info, onExit, onLock, onSaved }) {
  const [tab, setTab] = useState('modules');
  const [saved, setSaved] = useState(initial);
  const [draft, setDraft] = useState(initial);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);
  const dirty = JSON.stringify(saved) !== JSON.stringify(draft);

  const flash = (type, text) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), type === 'error' ? 6000 : 3200);
  };

  const setCol = useCallback(
    (id, col, value) =>
      setDraft((d) => ({ ...d, modules: { ...d.modules, [id]: { ...d.modules[id], [col]: value } } })),
    []
  );
  const setMaintenance = (patch) => setDraft((d) => ({ ...d, maintenance: { ...d.maintenance, ...patch } }));

  const save = async () => {
    setBusy(true);
    try {
      const res = await devApi.saveFeatures(settingsForSave(draft));
      const next = normaliseSettings(res.features);
      setSaved(next);
      setDraft(next);
      onSaved(res.features);
      flash('success', 'Saved. The website and owner admin are updated.');
    } catch (err) {
      flash('error', err.message);
      if (err.status === 401) onLock('Your developer session expired. Please unlock again.');
    } finally {
      setBusy(false);
    }
  };

  // Rows: top-level modules with their (nested) sub-modules, filtered by search & status
  const anyOn = (m) => ['website', 'admin'].some((c) => draft.modules[m.id]?.[c] !== null && isOn(draft, m.id, c));
  const q = query.trim().toLowerCase();
  const matches = (m) => !q || `${m.label} ${m.description}`.toLowerCase().includes(q);
  const statusOk = (m) => filter === 'all' || (filter === 'enabled' ? anyOn(m) : !anyOn(m));
  const descendants = (id) => childrenOf(id).flatMap((c) => [c, ...descendants(c.id)]);
  const groups = TOP_MODULES.map((top) => {
    const subs = descendants(top.id);
    const visibleSubs = subs.filter((m) => (matches(m) || matches(top)) && statusOk(m));
    const showTop = (matches(top) && statusOk(top)) || visibleSubs.length > 0;
    return showTop ? { top, subs: visibleSubs } : null;
  }).filter(Boolean);
  const counts = {
    all: MODULES.length,
    enabled: MODULES.filter(anyOn).length,
    disabled: MODULES.filter((m) => !anyOn(m)).length,
  };
  const depthOf = (m) => (m.parent ? 1 + depthOf(MODULE_MAP[m.parent]) : 0);
  const mt = draft.maintenance;

  return (
    <div className="dvc-shell" role="dialog" aria-modal="true" aria-label="Developer console">
      <header className="dvc-topbar">
        <div className="dvc-topbar-left">
          <span className="dvc-dev-badge">
            <Code2 size={15} /> Developer Mode
          </span>
          <nav className="dvc-tabs" aria-label="Developer sections">
            <button type="button" className={tab === 'modules' ? 'active' : ''} onClick={() => setTab('modules')}>
              <LayoutGrid size={16} /> Module Management
            </button>
            <button type="button" className={tab === 'system' ? 'active' : ''} onClick={() => setTab('system')}>
              <ServerCog size={16} /> System &amp; Security
            </button>
          </nav>
        </div>
        <div className="dvc-topbar-right">
          <button type="button" className="dvc-btn dvc-btn-ghost" onClick={() => (!dirty || window.confirm('Leave without saving your changes?')) && onExit()}>
            <ArrowLeft size={16} /> Back to admin
          </button>
          <button type="button" className="dvc-btn dvc-btn-ghost" onClick={() => (!dirty || window.confirm('Lock without saving your changes?')) && onLock()}>
            <Lock size={16} /> Lock
          </button>
        </div>
      </header>

      <main className="dvc-main">
        {tab === 'modules' ? (
          <>
            <div className="dvc-page-head">
              <div>
                <h1>Module Management</h1>
                <p>Choose what visitors see on the website and what the school owner sees in the admin panel.</p>
              </div>
              <div className="dvc-head-actions">
                <button type="button" className="dvc-btn dvc-btn-outline" disabled={!dirty || busy} onClick={() => setDraft(saved)}>
                  <RotateCcw size={16} /> Discard changes
                </button>
                <button type="button" className="dvc-btn dvc-btn-primary" disabled={!dirty || busy} onClick={save}>
                  {busy ? <Loader2 size={16} className="dvc-spin" /> : <Check size={16} />} Save changes
                </button>
              </div>
            </div>

            <section className={`dvc-master ${mt.enabled ? 'is-on' : ''}`}>
              <span className="dvc-master-icon">
                <Wrench size={22} />
              </span>
              <div className="dvc-master-text">
                <div className="dvc-master-title">
                  <strong>Maintenance Mode</strong>
                  <span className={`dvc-status ${mt.enabled ? 'is-warn' : 'is-live'}`}>{mt.enabled ? 'MAINTENANCE ON' : 'WEBSITE LIVE'}</span>
                </div>
                <p>Turn ON to take the whole website offline. Visitors see a friendly “back soon” page; the admin panel keeps working.</p>
                {mt.enabled && (
                  <div className="dvc-master-fields">
                    <label>
                      <span>Heading</span>
                      <input value={mt.title} maxLength={120} onChange={(e) => setMaintenance({ title: e.target.value })} />
                    </label>
                    <label>
                      <span>Message</span>
                      <textarea rows={2} value={mt.message} maxLength={600} onChange={(e) => setMaintenance({ message: e.target.value })} />
                    </label>
                  </div>
                )}
              </div>
              <Toggle checked={mt.enabled} onChange={(v) => setMaintenance({ enabled: v })} label="Maintenance mode" />
            </section>

            <section className="dvc-card">
              <div className="dvc-card-head">
                <div>
                  <h2>Module access configuration</h2>
                  <p>Turning off a parent module hides all of its sub-modules in that column.</p>
                </div>
                <div className="dvc-tools">
                  <label className="dvc-search">
                    <Search size={17} />
                    <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search modules…" />
                  </label>
                  <div className="dvc-seg" role="tablist" aria-label="Filter modules">
                    {[
                      ['all', `All (${counts.all})`],
                      ['enabled', `Enabled (${counts.enabled})`],
                      ['disabled', `Disabled (${counts.disabled})`],
                    ].map(([k, label]) => (
                      <button key={k} type="button" role="tab" aria-selected={filter === k} className={filter === k ? 'active' : ''} onClick={() => setFilter(k)}>
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="dvc-table">
                <div className="dvc-thead">
                  <span>Module</span>
                  <span>
                    <i className="dvc-dot" /> Website (visitors)
                  </span>
                  <span>
                    <i className="dvc-dot" /> Owner admin
                  </span>
                </div>
                {groups.length === 0 && <div className="dvc-empty">No modules match your search.</div>}
                {groups.map(({ top, subs }) => (
                  <div className="dvc-group" key={top.id}>
                    <ModuleRow module={top} settings={draft} setCol={setCol} depth={0} />
                    {subs.map((m) => (
                      <ModuleRow key={m.id} module={m} settings={draft} setCol={setCol} depth={depthOf(m)} />
                    ))}
                  </div>
                ))}
              </div>
            </section>
          </>
        ) : (
          <>
            <div className="dvc-page-head">
              <div>
                <h1>System &amp; Security</h1>
                <p>Developer session, server details and where the access keys live.</p>
              </div>
            </div>
            <div className="dvc-sys-grid">
              <section className="dvc-card dvc-sys">
                <Timer size={22} />
                <h2>Developer session</h2>
                <p>Locks automatically after 15 minutes without activity, and always within 4 hours.</p>
                <button type="button" className="dvc-btn dvc-btn-primary" onClick={() => onLock()}>
                  <LogOut size={16} /> Lock now
                </button>
              </section>
              <section className="dvc-card dvc-sys">
                <ServerCog size={22} />
                <h2>Server</h2>
                <dl>
                  <dt>Data storage</dt>
                  <dd>{info.storage || '—'}</dd>
                  <dt>Runtime</dt>
                  <dd>{info.php || '—'}</dd>
                </dl>
              </section>
              <section className="dvc-card dvc-sys">
                <KeyRound size={22} />
                <h2>Access keys</h2>
                <p>
                  Developer passcode: <code>DEV_ACCESS_KEY</code>, set in <code>api/config.php</code> on GoDaddy or in the Environment Variables on Vercel. Changing it signs out every developer
                  session. Leave it empty to turn Developer Mode off completely.
                </p>
              </section>
              <section className="dvc-card dvc-sys">
                <ExternalLink size={22} />
                <h2>Quick links</h2>
                <div className="dvc-links">
                  <a href="/" target="_blank" rel="noopener noreferrer">
                    Open website <ExternalLink size={14} />
                  </a>
                  <button type="button" onClick={onExit}>
                    Back to owner admin <ArrowLeft size={14} />
                  </button>
                </div>
              </section>
            </div>
          </>
        )}
      </main>

      {dirty && tab === 'modules' && (
        <div className="dvc-unsaved">
          <span>You have unsaved module changes</span>
          <button type="button" className="dvc-btn dvc-btn-primary" onClick={save} disabled={busy}>
            {busy ? <Loader2 size={16} className="dvc-spin" /> : <Check size={16} />} Save changes
          </button>
        </div>
      )}
      {toast && (
        <div className={`dvc-toast is-${toast.type}`} role="status">
          {toast.type === 'error' ? <AlertCircle size={17} /> : <Check size={17} />} {toast.text}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Controller: unlock → console, idle auto-lock                        */
/* ------------------------------------------------------------------ */

export default function DevMode({ onClose, notify }) {
  const replaceSettings = useReplaceSettings();
  const [phase, setPhase] = useState(getDevToken() ? 'checking' : 'unlock');
  const [settings, setSettings] = useState(null);
  const [info, setInfo] = useState({});

  const lock = useCallback(
    (message) => {
      setDevToken('');
      notify?.('success', message || 'Developer mode locked.');
      onClose();
    },
    [onClose, notify]
  );

  // Re-use a still-valid developer session
  useEffect(() => {
    if (phase !== 'checking') return;
    devApi
      .verify()
      .then((res) => {
        setSettings(normaliseSettings(res.features));
        setInfo({ storage: res.storage, php: res.php });
        setPhase('console');
      })
      .catch(() => {
        setDevToken('');
        setPhase('unlock');
      });
  }, [phase]);

  // Auto-lock after 15 minutes without activity
  useEffect(() => {
    if (phase !== 'console') return undefined;
    let timer;
    const reset = () => {
      clearTimeout(timer);
      timer = setTimeout(() => lock('Developer mode locked after 15 minutes of inactivity.'), IDLE_LIMIT_MS);
    };
    const events = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart'];
    events.forEach((ev) => window.addEventListener(ev, reset, { passive: true }));
    reset();
    return () => {
      clearTimeout(timer);
      events.forEach((ev) => window.removeEventListener(ev, reset));
    };
  }, [phase, lock]);

  // Keep the page behind from scrolling while the console is open
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  const initial = useMemo(() => settings, [settings]);

  if (phase === 'unlock') {
    return (
      <UnlockScreen
        onCancel={onClose}
        onUnlocked={() => setPhase('checking')}
      />
    );
  }
  if (phase === 'checking' || !initial) {
    return (
      <div className="dvu-overlay">
        <Loader2 size={34} className="dvc-spin dvu-loading" />
      </div>
    );
  }
  return (
    <Console
      initial={initial}
      info={info}
      onExit={onClose}
      onLock={lock}
      onSaved={(raw) => replaceSettings(raw)}
    />
  );
}
