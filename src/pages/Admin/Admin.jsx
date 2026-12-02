import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  LayoutDashboard,
  Settings,
  FileText,
  Images,
  Home,
  Info,
  Building2,
  GraduationCap,
  Palette,
  CalendarClock,
  KeyRound,
  LogOut,
  ExternalLink,
  Save,
  Undo2,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Menu,
  X,
  Lock,
  User,
  Eye,
  EyeOff,
  ShieldCheck,
  Users,
  ArrowRight,
  Newspaper,
  Briefcase,
  Inbox,
} from 'lucide-react';
import { DEFAULT_CONTENT, mergeContent } from '../../content/defaultContent';
import { cms, getToken, setToken } from '../../content/cmsApi';
import { useReplaceSavedContent, useSiteImage, useModules } from '../../content/SiteContentContext';
import { BlogSection, CareersSection, ApplicationsSection } from './sectionsExtra';
import DevMode, { useDevShortcut } from './DevMode';
import {
  GeneralSection,
  BrochureSection,
  ImagesSection,
  HomeSection,
  AboutSection,
  CampusSection,
  ClassesSection,
  LearningSection,
  TimetableSection,
  AccountSection,
} from './sections';
import './Admin.css';
import './AdminExtra.css';

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const clone = (v) => JSON.parse(JSON.stringify(v));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);

/** Only store what differs from the built-in defaults. */
function diffContent(defaults, value) {
  if (isObj(defaults) && isObj(value)) {
    const out = {};
    for (const key of Object.keys(defaults)) {
      if (!(key in value)) continue;
      const d = diffContent(defaults[key], value[key]);
      if (d !== undefined) out[key] = d;
    }
    return Object.keys(out).length ? out : undefined;
  }
  return same(defaults, value) ? undefined : value;
}

/** Every /uploads/… file referenced anywhere in the content. */
function collectUploads(value, set = new Set()) {
  if (typeof value === 'string') {
    if (value.startsWith('/uploads/')) set.add(value);
  } else if (value && typeof value === 'object') {
    Object.values(value).forEach((v) => collectUploads(v, set));
  }
  return set;
}

const SECTIONS = [
  { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'general', label: 'School & Contact', icon: Settings, group: 'Website', module: 'general' },
  { id: 'brochure', label: 'Brochure', icon: FileText, group: 'Website', module: 'brochure' },
  { id: 'images', label: 'Photos', icon: Images, group: 'Website', module: 'photos' },
  { id: 'home', label: 'Home', icon: Home, group: 'Pages', module: 'home' },
  { id: 'about', label: 'About & Founders', icon: Info, group: 'Pages', module: 'about' },
  { id: 'campus', label: 'Campus', icon: Building2, group: 'Pages', module: 'campus' },
  { id: 'classes', label: 'Classes & Teachers', icon: GraduationCap, group: 'Pages', module: 'classes' },
  { id: 'learning', label: 'Activities', icon: Palette, group: 'Pages', module: 'learning' },
  { id: 'timetable', label: 'Plans & Events', icon: CalendarClock, group: 'Pages', module: 'timetable' },
  // Every section follows its "Owner admin" switch in the Developer Console
  { id: 'blog', label: 'Blog', icon: Newspaper, group: 'Pages', module: 'blog' },
  { id: 'careers', label: 'Careers', icon: Briefcase, group: 'Pages', module: 'careers' },
  { id: 'applications', label: 'Applications', icon: Inbox, group: 'Pages', module: 'careers.applications' },
  { id: 'account', label: 'Password', icon: KeyRound, group: 'Account', module: 'account' },
];

const SECTION_LINKS = {
  general: '/contact',
  brochure: '/',
  images: '/',
  home: '/',
  about: '/about',
  campus: '/campus',
  classes: '/classes',
  learning: '/learning',
  timetable: '/time-table',
  blog: '/blog',
  careers: '/careers',
};

/* ------------------------------------------------------------------ */
/* Toasts                                                              */
/* ------------------------------------------------------------------ */

function useToasts() {
  const [toasts, setToasts] = useState([]);
  const notify = useCallback((type, text) => {
    const id = Math.random().toString(36).slice(2);
    setToasts((t) => [...t.slice(-3), { id, type, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), type === 'error' ? 6500 : 3800);
  }, []);
  const view = (
    <div className="adm-toasts" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`adm-toast is-${t.type}`}>
          {t.type === 'error' ? <AlertCircle size={18} /> : <CheckCircle2 size={18} />}
          <span>{t.text}</span>
        </div>
      ))}
    </div>
  );
  return [notify, view];
}

/* ------------------------------------------------------------------ */
/* Login & first-time setup                                            */
/* ------------------------------------------------------------------ */

function AuthScreen({ mode, setupEnabled, keysHelp, onAuthed }) {
  const logo = useSiteImage('site.logo');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [setupKey, setSetupKey] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const isSetup = mode === 'setup';

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (isSetup) {
      if (password !== confirm) return setError('The passwords do not match.');
      if (password.length < 8 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
        return setError('Use at least 8 characters with both letters and numbers.');
      }
    }
    setBusy(true);
    try {
      const res = isSetup ? await cms.setup(setupKey, username, password) : await cms.login(username, password);
      setToken(res.token);
      onAuthed(res.username);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="adm-auth">
      <div className="adm-auth-card">
        <aside className="adm-auth-side" aria-hidden="true">
          <div className="adm-auth-leaf leaf-a" />
          <div className="adm-auth-leaf leaf-b" />
          <div className="adm-auth-brand">
            <img src={logo.src} alt="" className="adm-auth-logo" />
            <div>
              <span className="adm-brand-name">RUBBER HILLS</span>
              <span className="adm-brand-sub">KINDERGARTEN</span>
            </div>
          </div>
          <h2 className="adm-auth-side-title">
            Little steps.
            <br />
            <span>Big updates.</span>
          </h2>
          <p className="adm-auth-side-text">Update photos, teachers, timings and the brochure, and they appear on the website straight away.</p>
          <ul className="adm-auth-points">
            <li>
              <ShieldCheck size={16} /> Private, password-protected area
            </li>
            <li>
              <Images size={16} /> Upload photos & brochure
            </li>
            <li>
              <Users size={16} /> Manage founders & teachers
            </li>
          </ul>
        </aside>

        <form className="adm-auth-form" onSubmit={submit} noValidate>
          <span className="adm-pill">{isSetup ? 'First-time setup' : 'Admin panel'}</span>
          <h1 className="adm-auth-title">{isSetup ? 'Create the admin account' : 'Welcome back'}</h1>
          <p className="adm-auth-sub">
            {isSetup
              ? 'This only happens once. Choose the username and password that will manage the website.'
              : 'Sign in to manage the Rubber Hills Kindergarten website.'}
          </p>

          {isSetup && !setupEnabled && (
            <div className="adm-alert is-warn">
              <AlertCircle size={18} />
              <span>
                Setup is locked on this server. Set <code>ADMIN_SETUP_KEY</code> (8 or more characters) in {keysHelp} first (see
                ADMIN_GUIDE.md).
              </span>
            </div>
          )}

          {error && (
            <div className="adm-alert is-error" role="alert">
              <AlertCircle size={18} />
              <span>{error}</span>
            </div>
          )}

          {isSetup && (
            <label className="adm-auth-field">
              <span>Setup key</span>
              <div className="adm-auth-input">
                <KeyRound size={17} />
                <input type="password" value={setupKey} onChange={(e) => setSetupKey(e.target.value)} placeholder="ADMIN_SETUP_KEY" autoComplete="off" required />
              </div>
            </label>
          )}

          <label className="adm-auth-field">
            <span>Username</span>
            <div className="adm-auth-input">
              <User size={17} />
              <input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                autoFocus
                placeholder={isSetup ? 'e.g. admin' : ''}
                required
              />
            </div>
          </label>

          <label className="adm-auth-field">
            <span>Password</span>
            <div className="adm-auth-input">
              <Lock size={17} />
              <input
                type={show ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={isSetup ? 'new-password' : 'current-password'}
                required
              />
              <button type="button" className="adm-eye" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'}>
                {show ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </label>

          {isSetup && (
            <label className="adm-auth-field">
              <span>Confirm password</span>
              <div className="adm-auth-input">
                <Lock size={17} />
                <input type={show ? 'text' : 'password'} value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" required />
              </div>
              <small>At least 8 characters, with letters and numbers.</small>
            </label>
          )}

          <button type="submit" className="adm-auth-submit" disabled={busy || !username || !password || (isSetup && (!setupKey || !confirm))}>
            {busy ? <Loader2 size={18} className="adm-spin" /> : null}
            {isSetup ? 'Create account & sign in' : 'Sign in'}
            {!busy && <ArrowRight size={18} />}
          </button>

          <a className="adm-auth-back" href="/">
            ← Back to the website
          </a>
        </form>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Dashboard overview                                                  */
/* ------------------------------------------------------------------ */

function Overview({ draft, go, savedAt }) {
  const customImages = Object.entries(draft.images).filter(([k, v]) => v.src !== DEFAULT_CONTENT.images[k]?.src).length;
  const cards = [
    { label: 'Teachers on the Classes page', value: draft.classes.teachers.length, hint: draft.classes.teachers.length ? 'Shown on the Classes page' : 'Section hidden until you add one', go: 'classes' },
    { label: 'Founders', value: draft.about.founders.length, hint: 'About page', go: 'about' },
    { label: 'Campus carousel photos', value: draft.campus.slides.length, hint: 'Campus page', go: 'campus' },
    { label: 'Photos replaced', value: customImages, hint: 'Out of all website photos', go: 'images' },
  ];
  return (
    <>
      <div className="adm-welcome">
        <div>
          <h2>Hello! What would you like to update today?</h2>
          <p>Choose a section from the menu, make your changes, then press <strong>Save changes</strong> at the bottom of the screen.</p>
        </div>
        <a className="adm-btn adm-btn-primary" href="/" target="_blank" rel="noopener noreferrer">
          View website <ExternalLink size={15} />
        </a>
      </div>
      <div className="adm-stats">
        {cards.map((c) => (
          <button type="button" key={c.label} className="adm-stat" onClick={() => go(c.go)}>
            <span className="adm-stat-value">{c.value}</span>
            <span className="adm-stat-label">{c.label}</span>
            <span className="adm-stat-hint">{c.hint}</span>
          </button>
        ))}
      </div>
      <div className="adm-quick">
        <h3>Quick actions</h3>
        <div className="adm-quick-grid">
          <button type="button" onClick={() => go('classes')}>
            <Users size={20} /> Add a teacher
          </button>
          <button type="button" onClick={() => go('brochure')}>
            <FileText size={20} /> {draft.brochure.url ? 'Replace the brochure' : 'Upload a brochure'}
          </button>
          <button type="button" onClick={() => go('images')}>
            <Images size={20} /> Change website photos
          </button>
          <button type="button" onClick={() => go('timetable')}>
            <CalendarClock size={20} /> Edit daily timings
          </button>
          <button type="button" onClick={() => go('general')}>
            <Settings size={20} /> Update contact details
          </button>
        </div>
      </div>
      {savedAt && <p className="adm-hint adm-center">Last saved {savedAt.toLocaleString()}</p>}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Admin root                                                          */
/* ------------------------------------------------------------------ */

/** Admin root: the normal admin screens + developer mode (Ctrl+Shift+D). */
export default function Admin() {
  const [devOpen, setDevOpen] = useState(false);
  useDevShortcut(useCallback(() => setDevOpen(true), []));
  return (
    <>
      <AdminScreens />
      {devOpen && <DevMode onClose={() => setDevOpen(false)} />}
    </>
  );
}

function AdminScreens() {
  const [phase, setPhase] = useState('loading'); // loading | setup | login | ready | offline
  const [setupEnabled, setSetupEnabled] = useState(true);
  const [keysHelp, setKeysHelp] = useState('');
  const [offlineReason, setOfflineReason] = useState('');
  const [username, setUsername] = useState('');
  const [notify, toastView] = useToasts();

  // noindex + page title while the admin is open
  useEffect(() => {
    const prevTitle = document.title;
    document.title = 'Admin · Rubber Hills Kindergarten';
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.appendChild(meta);
    return () => {
      document.title = prevTitle;
      meta.remove();
    };
  }, []);

  const boot = useCallback(async () => {
    setPhase('loading');
    try {
      if (getToken()) {
        try {
          const v = await cms.verify();
          setUsername(v.username);
          setPhase('ready');
          return;
        } catch (err) {
          if (err.status !== 401) throw err; // keep the session if only the server is unavailable
          setToken('');
        }
      }
      const s = await cms.status();
      setSetupEnabled(s.setupEnabled !== false);
      setKeysHelp(s.keysHelp || 'api/config.php');
      setPhase(s.setupRequired ? 'setup' : 'login');
    } catch (err) {
      setOfflineReason(err.message);
      setPhase('offline');
    }
  }, []);

  useEffect(() => {
    boot();
  }, [boot]);

  const logout = useCallback(async () => {
    await cms.logout();
    setToken('');
    setUsername('');
    setPhase('login');
  }, []);

  if (phase === 'loading') {
    return (
      <div className="adm-auth">
        <Loader2 size={34} className="adm-spin adm-loading" />
      </div>
    );
  }
  if (phase === 'offline') {
    return (
      <div className="adm-auth">
        <div className="adm-offline">
          <AlertCircle size={32} />
          <h1>The admin isn’t available</h1>
          <p>{offlineReason}</p>
          <button type="button" className="adm-btn adm-btn-primary" onClick={boot}>
            Try again
          </button>
        </div>
      </div>
    );
  }
  if (phase === 'setup' || phase === 'login') {
    return (
      <>
        <AuthScreen
          mode={phase}
          setupEnabled={setupEnabled}
          keysHelp={keysHelp}
          onAuthed={(name) => {
            setUsername(name);
            setPhase('ready');
          }}
        />
        {toastView}
      </>
    );
  }
  return <Dashboard username={username} onLogout={logout} notify={notify} toastView={toastView} />;
}

function Dashboard({ username, onLogout, notify, toastView }) {
  const replaceSaved = useReplaceSavedContent();
  const logo = useSiteImage('site.logo');
  const [saved, setSaved] = useState(null); // merged content as on the server
  const [draft, setDraft] = useState(null);
  const [section, setSection] = useState(() => (window.location.hash.slice(1) || 'overview'));
  const [navOpen, setNavOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState(null);
  const sessionUploads = useRef(new Set());
  const mainRef = useRef(null);
  const on = useModules();
  const [newApplications, setNewApplications] = useState(0);
  const visibleSections = SECTIONS.filter((s) => !s.module || on(s.module, 'admin'));
  const applicationsOn = on('careers.applications', 'admin');

  // Count new job applications for the sidebar badge
  useEffect(() => {
    if (!applicationsOn) return;
    cms
      .applications()
      .then((res) => setNewApplications((res.applications || []).filter((a) => a.status === 'new').length))
      .catch(() => {});
  }, [applicationsOn]);

  // If a developer switches a feature off while its section is open, go back to the dashboard
  useEffect(() => {
    if (!visibleSections.some((s) => s.id === section)) setSection('overview');
  }, [visibleSections, section]);

  // Load the latest saved content
  useEffect(() => {
    let alive = true;
    cms
      .getContent()
      .then((res) => {
        if (!alive) return;
        const merged = mergeContent(DEFAULT_CONTENT, res.content || {});
        setSaved(merged);
        setDraft(clone(merged));
      })
      .catch((err) => notify('error', err.message));
    return () => {
      alive = false;
    };
  }, [notify]);

  const dirty = useMemo(() => saved && draft && !same(saved, draft), [saved, draft]);

  // Warn before leaving with unsaved changes
  useEffect(() => {
    if (!dirty) return undefined;
    const handler = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);

  const go = (id) => {
    setSection(id);
    setNavOpen(false);
    window.history.replaceState(null, '', `#${id}`);
    mainRef.current?.scrollTo({ top: 0 });
    window.scrollTo({ top: 0 });
  };

  const update = useCallback((key, value) => setDraft((d) => ({ ...d, [key]: value })), []);
  const onUploaded = useCallback((url) => sessionUploads.current.add(url), []);

  const validate = () => {
    const problems = [];
    if (!draft.general.schoolName.trim()) problems.push('School name is empty (School & Contact).');
    if (draft.general.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.general.email.trim())) problems.push('Email address looks wrong (School & Contact).');
    draft.about.founders.forEach((p, i) => !p.name.trim() && problems.push(`Founder ${i + 1} needs a name (About & Founders).`));
    draft.classes.teachers.forEach((p, i) => {
      if (!p.name.trim()) problems.push(`Teacher ${i + 1} needs a name (Classes & Teachers).`);
      if (!p.role.trim()) problems.push(`Teacher ${i + 1} needs a position (Classes & Teachers).`);
    });
    draft.campus.slides.forEach((s, i) => !s.src && problems.push(`Carousel photo ${i + 1} has no image (Campus).`));
    const slugs = new Set();
    (draft.blog.posts || []).forEach((p, i) => {
      const name = p.title?.trim() ? `"${p.title.trim()}"` : `Article ${i + 1}`;
      if (!p.title?.trim()) problems.push(`${name} needs a title (Blog).`);
      if (!p.slug?.trim()) problems.push(`${name} needs a web address (Blog).`);
      else if (slugs.has(p.slug)) problems.push(`Two articles use the web address "${p.slug}" (Blog).`);
      slugs.add(p.slug);
    });
    (draft.careers.jobs || []).forEach((j, i) => !j.title?.trim() && problems.push(`Job ${i + 1} needs a title (Careers).`));
    return problems;
  };

  const save = async () => {
    const problems = validate();
    if (problems.length) {
      notify('error', problems[0] + (problems.length > 1 ? ` (+${problems.length - 1} more)` : ''));
      return;
    }
    setSaving(true);
    try {
      const overrides = diffContent(DEFAULT_CONTENT, draft) || {};
      const res = await cms.saveContent(overrides);
      const merged = mergeContent(DEFAULT_CONTENT, res.content || {});

      // Delete uploaded files that are no longer used anywhere
      const before = new Set([...collectUploads(saved), ...sessionUploads.current]);
      const after = collectUploads(merged);
      const unused = [...before].filter((u) => !after.has(u));
      sessionUploads.current = new Set();
      await Promise.all(unused.map((u) => cms.deleteFile(u).catch(() => null)));

      setSaved(merged);
      setDraft(clone(merged));
      replaceSaved(res.content || {});
      setSavedAt(new Date());
      notify('success', 'Saved! Your changes are now live on the website.');
    } catch (err) {
      if (err.status === 401) {
        notify('error', 'Your session expired. Please sign in again — your changes were not saved.');
      } else {
        notify('error', err.message);
      }
    } finally {
      setSaving(false);
    }
  };

  const discard = async () => {
    if (!window.confirm('Discard all unsaved changes?')) return;
    const keep = collectUploads(saved);
    const orphaned = [...sessionUploads.current].filter((u) => !keep.has(u));
    sessionUploads.current = new Set();
    orphaned.forEach((u) => cms.deleteFile(u).catch(() => null));
    setDraft(clone(saved));
    notify('success', 'Changes discarded.');
  };

  const handleLogout = () => {
    if (dirty && !window.confirm('You have unsaved changes. Sign out anyway?')) return;
    onLogout();
  };

  const current = visibleSections.find((s) => s.id === section) || SECTIONS[0];
  const props = { draft, update, notify, onUploaded };
  const groups = ['', 'Website', 'Pages', 'Account'];

  return (
    <div className={`adm-shell ${navOpen ? 'nav-open' : ''}`}>
      <aside className="adm-sidebar">
        <div className="adm-side-brand">
          <img src={logo.src} alt="" />
          <div>
            <span className="adm-brand-name">RUBBER HILLS</span>
            <span className="adm-brand-sub">ADMIN PANEL</span>
          </div>
          <button type="button" className="adm-nav-close" onClick={() => setNavOpen(false)} aria-label="Close menu">
            <X size={22} />
          </button>
        </div>
        <nav className="adm-nav" aria-label="Admin sections">
          {groups.map((g) => (
            <div key={g || 'main'} className="adm-nav-group">
              {g && <span className="adm-nav-heading">{g}</span>}
              {visibleSections.filter((s) => (s.group || '') === g).map((s) => (
                <button key={s.id} type="button" className={`adm-nav-link ${section === s.id ? 'active' : ''}`} onClick={() => go(s.id)}>
                  <s.icon size={18} />
                  <span>{s.label}</span>
                  {s.id === 'applications' && newApplications > 0 && <span className="adm-nav-badge">{newApplications}</span>}
                </button>
              ))}
            </div>
          ))}
        </nav>
        <div className="adm-side-foot">
          <a href="/" target="_blank" rel="noopener noreferrer" className="adm-side-link">
            <ExternalLink size={16} /> View website
          </a>
          <button type="button" className="adm-side-link" onClick={handleLogout}>
            <LogOut size={16} /> Sign out
          </button>
        </div>
      </aside>
      <div className="adm-backdrop" onClick={() => setNavOpen(false)} aria-hidden="true" />

      <div className="adm-main" ref={mainRef}>
        <header className="adm-topbar">
          <button type="button" className="adm-nav-toggle" onClick={() => setNavOpen(true)} aria-label="Open menu">
            <Menu size={22} />
          </button>
          <div className="adm-topbar-title">
            <current.icon size={22} />
            <h1>{current.label}</h1>
          </div>
          <div className="adm-topbar-right">
            {SECTION_LINKS[section] && (
              <a className="adm-btn adm-btn-ghost adm-hide-sm" href={SECTION_LINKS[section]} target="_blank" rel="noopener noreferrer">
                Preview page <ExternalLink size={14} />
              </a>
            )}
            <span className="adm-user">
              <span className="adm-user-dot">{username.slice(0, 1).toUpperCase()}</span>
              <span className="adm-hide-sm">{username}</span>
            </span>
          </div>
        </header>

        <div className="adm-content">
          {!draft ? (
            <div className="adm-center adm-pad">
              <Loader2 size={30} className="adm-spin" />
            </div>
          ) : (
            <>
              {section === 'overview' && <Overview draft={draft} go={go} savedAt={savedAt} />}
              {section === 'general' && <GeneralSection {...props} />}
              {section === 'brochure' && <BrochureSection {...props} />}
              {section === 'images' && <ImagesSection {...props} />}
              {section === 'home' && <HomeSection {...props} />}
              {section === 'about' && <AboutSection {...props} />}
              {section === 'campus' && <CampusSection {...props} />}
              {section === 'classes' && <ClassesSection {...props} />}
              {section === 'learning' && <LearningSection {...props} />}
              {section === 'timetable' && <TimetableSection {...props} />}
              {section === 'blog' && on('blog', 'admin') && <BlogSection {...props} />}
              {section === 'careers' && on('careers', 'admin') && <CareersSection {...props} />}
              {section === 'applications' && applicationsOn && (
                <ApplicationsSection notify={notify} onCountChange={setNewApplications} />
              )}
              {section === 'account' && <AccountSection username={username} notify={notify} />}
            </>
          )}
        </div>

        <div className={`adm-savebar ${dirty ? 'is-visible' : ''}`} aria-hidden={!dirty}>
          <span className="adm-savebar-text">
            <span className="adm-savebar-dot" /> You have unsaved changes
          </span>
          <div className="adm-btn-row">
            <button type="button" className="adm-btn adm-btn-ghost-light" onClick={discard} disabled={saving}>
              <Undo2 size={16} /> Discard
            </button>
            <button type="button" className="adm-btn adm-btn-yellow" onClick={save} disabled={saving}>
              {saving ? <Loader2 size={16} className="adm-spin" /> : <Save size={16} />}
              {saving ? 'Saving…' : 'Save changes'}
            </button>
          </div>
        </div>
      </div>
      {toastView}
    </div>
  );
}
