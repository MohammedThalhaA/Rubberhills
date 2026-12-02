import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Briefcase,
  MapPin,
  Clock,
  ChevronDown,
  Heart,
  Trees,
  Sprout,
  User,
  Mail,
  Phone,
  FileUp,
  FileText,
  X,
  CheckCircle,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import PillBadge from '../../components/Shared/PillBadge';
import DoodleUnderline from '../../components/Shared/DoodleUnderline';
import FloatingLeaves from '../../components/Shared/FloatingLeaves';
import { useSection, useSchoolInfo, useModules } from '../../content/SiteContentContext';
import { submitApplication } from '../../content/cmsApi';
import './Careers.css';

const GENERAL = 'General application';
const MAX_CV = 4 * 1024 * 1024;
const PERK_ICONS = [Heart, Trees, Sprout];
const EMPTY_FORM = { name: '', email: '', phone: '', position: '', message: '', consent: false, website: '' };

function JobCard({ job, onApply }) {
  const [open, setOpen] = useState(false);
  const responsibilities = (job.responsibilities || []).filter((x) => String(x).trim());
  const requirements = (job.requirements || []).filter((x) => String(x).trim());
  const hasDetails = responsibilities.length > 0 || requirements.length > 0;

  return (
    <article className={`crs-job ${open ? 'is-open' : ''}`}>
      <div className="crs-job-head">
        <div className="crs-job-icon">
          <Briefcase size={22} />
        </div>
        <div className="crs-job-main">
          <h3 className="crs-job-title">{job.title}</h3>
          <div className="crs-job-tags">
            {job.type && (
              <span>
                <Clock size={14} /> {job.type}
              </span>
            )}
            {job.location && (
              <span>
                <MapPin size={14} /> {job.location}
              </span>
            )}
          </div>
        </div>
      </div>
      {job.summary && <p className="crs-job-summary">{job.summary}</p>}

      {hasDetails && open && (
        <div className="crs-job-details">
          {responsibilities.length > 0 && (
            <div>
              <h4>What you’ll do</h4>
              <ul>
                {responsibilities.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            </div>
          )}
          {requirements.length > 0 && (
            <div>
              <h4>What we’re looking for</h4>
              <ul>
                {requirements.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      <div className="crs-job-actions">
        {onApply && (
          <button type="button" className="crs-btn crs-btn-primary" onClick={() => onApply(job.title)}>
            Apply for this role <ArrowRight size={16} />
          </button>
        )}
        {hasDetails && (
          <button type="button" className="crs-btn crs-btn-ghost" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
            {open ? 'Hide details' : 'View details'} <ChevronDown size={16} className="crs-chevron" />
          </button>
        )}
      </div>
    </article>
  );
}

export default function Careers() {
  const on = useModules(); // developer module switches
  const careers = useSection('careers');
  const school = useSchoolInfo();
  const jobs = (careers.jobs || []).filter((j) => j && j.title && (j.status || 'open') === 'open');
  const positions = [...jobs.map((j) => j.title), ...(careers.generalApplications || jobs.length === 0 ? [GENERAL] : [])];

  const [form, setForm] = useState({ ...EMPTY_FORM, position: positions[0] || GENERAL });
  const [cv, setCv] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const formRef = useRef(null);
  const fileRef = useRef(null);

  const set = (key) => (e) => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setForm((f) => ({ ...f, [key]: value }));
    if (error) setError('');
  };

  const applyFor = (title) => {
    setForm((f) => ({ ...f, position: title }));
    setDone(false);
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const pickFile = (file) => {
    if (!file) return;
    if (!/\.(pdf|docx?)$/i.test(file.name)) return setError('Please choose a PDF or Word document for your CV.');
    if (file.size > MAX_CV) return setError('Your CV must be 4 MB or smaller.');
    setError('');
    setCv(file);
  };

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.name.trim().length < 2) return setError('Please enter your full name.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) return setError('Please enter a valid email address.');
    if (form.phone.replace(/\D/g, '').length < 10) return setError('Please enter a valid phone number (at least 10 digits).');
    if (!cv) return setError('Please attach your CV (PDF or Word, up to 4 MB).');
    if (!form.consent) return setError('Please agree to the privacy notice.');

    setBusy(true);
    try {
      const data = new FormData();
      Object.entries(form).forEach(([k, v]) => data.append(k, k === 'consent' ? (v ? '1' : '') : v));
      data.append('cv', cv);
      await submitApplication(data);

      // Best-effort email alert to the school (the CV itself stays on the server)
      fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          access_key: '2b841c1d-172d-4d8d-96d6-bc7070adf43c',
          subject: `New Job Application: ${form.name.trim()} (${form.position})`,
          from_name: 'Rubber Hills Kindergarten – Careers',
          'Applicant Name': form.name.trim(),
          'Position': form.position,
          'Email': form.email.trim(),
          'Phone': form.phone.trim(),
          'Message': form.message.trim() || '(No message)',
          'CV': 'Download it from the website admin panel → Applications',
        }),
      }).catch(() => {});

      setDone(true);
      setForm({ ...EMPTY_FORM, position: positions[0] || GENERAL });
      setCv(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page-careers">
      <FloatingLeaves />

      <section className="crs-hero">
        <div className="container crs-hero-inner">
          <PillBadge text={careers.pill} />
          <h1 className="crs-hero-title">
            <span className="crs-highlight">
              {careers.title}
              <DoodleUnderline className="crs-underline" />
            </span>
          </h1>
          {careers.intro && <p className="crs-hero-intro">{careers.intro}</p>}
          <div className="crs-perks">
            {careers.perks.map((perk, i) => {
              const Icon = PERK_ICONS[i] || Heart;
              return (
                <div className="crs-perk" key={i}>
                  <span className="crs-perk-icon">
                    <Icon size={20} />
                  </span>
                  <div>
                    <h3>{perk.title}</h3>
                    <p>{perk.description}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="crs-jobs-section">
        <div className="container">
          <div className="crs-section-head">
            <h2>Open positions</h2>
            <span className="crs-count">{jobs.length} {jobs.length === 1 ? 'role' : 'roles'}</span>
          </div>
          {jobs.length === 0 ? (
            <div className="crs-empty">
              <Briefcase size={34} />
              <p>{careers.noOpenings}</p>
            </div>
          ) : (
            <div className="crs-jobs">
              {jobs.map((job) => (
                <JobCard key={job.id || job.title} job={job} onApply={on('careers.applications') ? applyFor : null} />
              ))}
            </div>
          )}
        </div>
      </section>

      {on('careers.applications') && (
      <section className="crs-apply-section" id="apply" ref={formRef}>
        <div className="container">
          <div className="crs-apply-card">
            <div className="crs-apply-intro">
              <PillBadge text="APPLY NOW" />
              <h2>Send us your application</h2>
              <p>Fill in your details and attach your CV. Our team reads every application and will contact shortlisted candidates.</p>
              <ul className="crs-apply-points">
                <li>
                  <CheckCircle size={17} /> Takes about two minutes
                </li>
                <li>
                  <CheckCircle size={17} /> PDF or Word CV, up to 4 MB
                </li>
                <li>
                  <CheckCircle size={17} /> Your details are kept private
                </li>
              </ul>
              {school.email && (
                <p className="crs-apply-contact">
                  Questions? Email <a href={`mailto:${school.email}`}>{school.email}</a>
                </p>
              )}
            </div>

            {done ? (
              <div className="crs-success" role="status">
                <CheckCircle size={46} />
                <h3>Thank you for applying!</h3>
                <p>We have received your application and CV. If your profile matches what we are looking for, we will be in touch.</p>
                <button type="button" className="crs-btn crs-btn-ghost" onClick={() => setDone(false)}>
                  Send another application
                </button>
              </div>
            ) : (
              <form className="crs-form" onSubmit={submit} noValidate>
                {error && (
                  <div className="crs-alert" role="alert">
                    <AlertCircle size={18} /> <span>{error}</span>
                  </div>
                )}
                <input type="text" name="website" value={form.website} onChange={set('website')} className="crs-hp" tabIndex={-1} autoComplete="off" aria-hidden="true" />

                <label className="crs-field">
                  <span>Full name*</span>
                  <div className="crs-input">
                    <User size={17} />
                    <input value={form.name} onChange={set('name')} maxLength={100} autoComplete="name" disabled={busy} />
                  </div>
                </label>
                <div className="crs-row">
                  <label className="crs-field">
                    <span>Email*</span>
                    <div className="crs-input">
                      <Mail size={17} />
                      <input type="email" value={form.email} onChange={set('email')} maxLength={160} autoComplete="email" disabled={busy} />
                    </div>
                  </label>
                  <label className="crs-field">
                    <span>Phone*</span>
                    <div className="crs-input">
                      <Phone size={17} />
                      <input type="tel" value={form.phone} onChange={set('phone')} maxLength={30} autoComplete="tel" disabled={busy} />
                    </div>
                  </label>
                </div>
                <label className="crs-field">
                  <span>Position*</span>
                  <div className="crs-input">
                    <Briefcase size={17} />
                    <select value={form.position} onChange={set('position')} disabled={busy}>
                      {positions.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>
                </label>
                <label className="crs-field">
                  <span>Message (optional)</span>
                  <textarea
                    className="crs-textarea"
                    rows={3}
                    value={form.message}
                    onChange={set('message')}
                    maxLength={3000}
                    placeholder="Tell us a little about yourself and your experience"
                    disabled={busy}
                  />
                </label>

                <div className="crs-field">
                  <span>CV / Résumé*</span>
                  {cv ? (
                    <div className="crs-file">
                      <FileText size={22} />
                      <div>
                        <strong>{cv.name}</strong>
                        <small>{(cv.size / 1024 / 1024).toFixed(2)} MB</small>
                      </div>
                      <button type="button" onClick={() => setCv(null)} aria-label="Remove file" disabled={busy}>
                        <X size={18} />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="crs-drop"
                      onClick={() => fileRef.current?.click()}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        pickFile(e.dataTransfer.files?.[0]);
                      }}
                    >
                      <FileUp size={26} />
                      <span>
                        <strong>Click to upload</strong> or drag your CV here
                      </span>
                      <small>PDF, DOC or DOCX · up to 4 MB</small>
                    </button>
                  )}
                  <input
                    ref={fileRef}
                    type="file"
                    accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                    hidden
                    onChange={(e) => {
                      pickFile(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                </div>

                <label className="crs-consent">
                  <input type="checkbox" checked={form.consent} onChange={set('consent')} disabled={busy} />
                  <span>
                    I agree that Rubber Hills Kindergarten may store my details and CV to consider my application. See our{' '}
                    <Link to="/privacy">Privacy Policy</Link>.*
                  </span>
                </label>

                <button type="submit" className="crs-btn crs-btn-submit" disabled={busy}>
                  {busy ? <Loader2 size={18} className="crs-spin" /> : null}
                  {busy ? 'Sending…' : 'Submit application'}
                  {!busy && <ArrowRight size={18} />}
                </button>
              </form>
            )}
          </div>
        </div>
      </section>
      )}
    </div>
  );
}
