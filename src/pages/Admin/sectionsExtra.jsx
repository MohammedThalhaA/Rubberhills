import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  ArrowLeft,
  ExternalLink,
  Type,
  Heading2,
  Quote,
  List,
  ImageIcon,
  Download,
  Mail,
  Phone,
  Loader2,
  RefreshCw,
  FileText,
  Inbox,
} from 'lucide-react';
import { SectionCard, FieldGrid, TextField, TextArea, SelectField, ImageField, ListEditor, SwitchField, LinesField } from './fields';
import { newId, slugify } from '../../content/defaultContent';
import { cms, downloadApplicationCv } from '../../content/cmsApi';

const today = () => new Date().toISOString().slice(0, 10);

/* ================================================================== */
/* Blog / articles                                                     */
/* ================================================================== */

const BLOCK_TYPES = [
  { type: 'paragraph', label: 'Paragraph', icon: Type },
  { type: 'heading', label: 'Heading', icon: Heading2 },
  { type: 'list', label: 'Bullet list', icon: List },
  { type: 'quote', label: 'Quote', icon: Quote },
  { type: 'image', label: 'Image', icon: ImageIcon },
];
const blockLabel = (t) => BLOCK_TYPES.find((b) => b.type === t)?.label || 'Block';
const newBlock = (type) => ({ id: newId(), type, text: '', items: [], src: '', alt: '', caption: '' });

function BlockFields({ block, set, notify, onUploaded }) {
  const f = (key) => (value) => set({ ...block, [key]: value });
  switch (block.type) {
    case 'heading':
      return <TextField label="Heading" value={block.text} onChange={f('text')} maxLength={120} />;
    case 'quote':
      return (
        <>
          <TextArea label="Quote" value={block.text} onChange={f('text')} rows={2} maxLength={500} />
          <TextField label="Said by (optional)" value={block.caption} onChange={f('caption')} maxLength={80} />
        </>
      );
    case 'list':
      return <LinesField label="List items" value={block.items} onChange={f('items')} rows={4} />;
    case 'image':
      return (
        <>
          <ImageField
            compact
            value={{ src: block.src, alt: block.alt, objectPosition: '' }}
            onChange={(v) => set({ ...block, src: v.src, alt: v.alt })}
            notify={notify}
            onUploaded={onUploaded}
            showPosition={false}
          />
          <TextField label="Caption (optional)" value={block.caption} onChange={f('caption')} maxLength={140} />
        </>
      );
    default:
      return (
        <TextArea
          label="Paragraph"
          value={block.text}
          onChange={f('text')}
          rows={5}
          maxLength={4000}
          hint="Leave an empty line between paragraphs to start a new one."
        />
      );
  }
}

function PostEditor({ post, onChange, onBack, notify, onUploaded, allSlugs }) {
  const [slugTouched, setSlugTouched] = useState(Boolean(post.slug) && post.slug !== slugify(post.title));
  const f = (key) => (value) => onChange({ ...post, [key]: value });
  const slugTaken = post.slug && allSlugs.filter((s) => s === post.slug).length > 1;

  return (
    <>
      <div className="adm-editor-bar">
        <button type="button" className="adm-btn adm-btn-ghost" onClick={onBack}>
          <ArrowLeft size={15} /> All articles
        </button>
        <span className={`adm-status-chip is-${post.status}`}>{post.status === 'published' ? 'Published' : 'Draft'}</span>
        {post.status === 'published' && post.slug && (
          <a className="adm-btn adm-btn-ghost" href={`/blog/${post.slug}`} target="_blank" rel="noopener noreferrer">
            View on website <ExternalLink size={14} />
          </a>
        )}
      </div>

      <SectionCard title="Article details">
        <TextField
          label="Title"
          required
          value={post.title}
          maxLength={140}
          onChange={(title) => onChange({ ...post, title, slug: slugTouched ? post.slug : slugify(title) })}
        />
        <FieldGrid>
          <TextField
            label="Web address"
            value={post.slug}
            maxLength={80}
            onChange={(v) => {
              setSlugTouched(true);
              f('slug')(slugify(v) || v.toLowerCase());
            }}
            hint={slugTaken ? '⚠ Another article already uses this address.' : `Shown as /blog/${post.slug || '…'}`}
          />
          <SelectField
            label="Status"
            value={post.status}
            onChange={f('status')}
            options={[
              { value: 'draft', label: 'Draft – only visible here' },
              { value: 'published', label: 'Published – visible on the website' },
            ]}
          />
          <TextField label="Author" value={post.author} onChange={f('author')} maxLength={80} placeholder="e.g. Rubber Hills Team" />
          <TextField label="Date" type="date" value={post.date} onChange={f('date')} maxLength={10} />
        </FieldGrid>
        <TextArea label="Short summary" value={post.excerpt} onChange={f('excerpt')} rows={2} maxLength={300} hint="Shown on the article card and at the top of the article." />
      </SectionCard>

      <SectionCard title="Cover photo">
        <ImageField
          value={post.cover || { src: '', alt: '' }}
          onChange={(v) => onChange({ ...post, cover: { src: v.src, alt: v.alt } })}
          notify={notify}
          onUploaded={onUploaded}
          showPosition={false}
          allowRemove
          hint="Landscape photo works best (for example 1600 × 900 px)."
        />
      </SectionCard>

      <SectionCard title="Article content" description="Build the article from blocks. Reorder them with the arrows.">
        <ListEditor
          items={post.blocks || []}
          onChange={f('blocks')}
          itemTitle={(b) => blockLabel(b.type)}
          hideAdd
          emptyText="No content yet — add your first block below."
          renderItem={(b, set) => <BlockFields block={b} set={set} notify={notify} onUploaded={onUploaded} />}
        />
        <div className="adm-block-add">
          <span>Add:</span>
          {BLOCK_TYPES.map(({ type, label, icon: Icon }) => (
            <button key={type} type="button" className="adm-btn adm-btn-soft" onClick={() => f('blocks')([...(post.blocks || []), newBlock(type)])}>
              <Icon size={15} /> {label}
            </button>
          ))}
        </div>
      </SectionCard>
    </>
  );
}

export function BlogSection({ draft, update, notify, onUploaded }) {
  const blog = draft.blog;
  const [editingId, setEditingId] = useState(null);
  const posts = blog.posts || [];
  const setPosts = (next) => update('blog', { ...blog, posts: next });
  const editing = posts.find((p) => p.id === editingId);
  const sorted = useMemo(() => [...posts].sort((a, b) => String(b.date || '').localeCompare(String(a.date || ''))), [posts]);

  if (editing) {
    return (
      <PostEditor
        post={editing}
        allSlugs={posts.map((p) => p.slug)}
        onChange={(next) => setPosts(posts.map((p) => (p.id === editing.id ? next : p)))}
        onBack={() => setEditingId(null)}
        notify={notify}
        onUploaded={onUploaded}
      />
    );
  }

  const create = () => {
    const post = {
      id: newId(),
      slug: '',
      title: '',
      excerpt: '',
      cover: { src: '', alt: '' },
      author: 'Rubber Hills Team',
      date: today(),
      status: 'draft',
      blocks: [newBlock('paragraph')],
    };
    setPosts([post, ...posts]);
    setEditingId(post.id);
  };

  return (
    <>
      <SectionCard
        title="Articles"
        description="Drafts are only visible here. Publish an article to show it on the Blog page."
        actions={
          <button type="button" className="adm-btn adm-btn-primary" onClick={create}>
            <Plus size={16} /> New article
          </button>
        }
      >
        {sorted.length === 0 ? (
          <div className="adm-list-empty">No articles yet. Click “New article” to write the first one.</div>
        ) : (
          <div className="adm-rows">
            {sorted.map((p) => (
              <div className="adm-row" key={p.id}>
                <div className="adm-row-thumb">{p.cover?.src ? <img src={p.cover.src} alt="" /> : <FileText size={22} />}</div>
                <div className="adm-row-main">
                  <strong>{p.title || 'Untitled article'}</strong>
                  <span>
                    {p.date || 'No date'} · {(p.blocks || []).length} blocks
                  </span>
                </div>
                <span className={`adm-status-chip is-${p.status}`}>{p.status === 'published' ? 'Published' : 'Draft'}</span>
                <div className="adm-row-tools">
                  <button type="button" className="adm-btn adm-btn-soft" onClick={() => setEditingId(p.id)}>
                    <Pencil size={14} /> Edit
                  </button>
                  <button
                    type="button"
                    className="adm-icon-btn adm-danger"
                    aria-label="Delete article"
                    title="Delete article"
                    onClick={() => {
                      if (window.confirm(`Delete "${p.title || 'Untitled article'}"? You can still discard this before saving.`)) {
                        setPosts(posts.filter((x) => x.id !== p.id));
                      }
                    }}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </SectionCard>

      <SectionCard title="Blog page heading">
        <FieldGrid>
          <TextField label="Small label" value={blog.pill} onChange={(v) => update('blog', { ...blog, pill: v })} maxLength={40} />
          <TextField label="Heading" value={blog.title} onChange={(v) => update('blog', { ...blog, title: v })} maxLength={60} />
        </FieldGrid>
        <TextArea label="Intro sentence" value={blog.intro} onChange={(v) => update('blog', { ...blog, intro: v })} rows={2} maxLength={260} />
      </SectionCard>
    </>
  );
}

/* ================================================================== */
/* Careers – jobs and page text                                        */
/* ================================================================== */

const JOB_TYPES = ['Full-time', 'Part-time', 'Contract', 'Internship', 'Volunteer'].map((v) => ({ value: v, label: v }));

export function CareersSection({ draft, update }) {
  const c = draft.careers;
  const f = (key) => (value) => update('careers', { ...c, [key]: value });

  return (
    <>
      <SectionCard title="Job openings" description="Open jobs appear on the Careers page. Close a job to hide it without deleting it.">
        <ListEditor
          items={c.jobs || []}
          onChange={f('jobs')}
          itemTitle={(j, i) => `${j.title || `Job ${i + 1}`}${j.status === 'closed' ? ' (closed)' : ''}`}
          newItem={() => ({
            id: newId(),
            title: '',
            type: 'Full-time',
            location: 'Manjalumoodu',
            summary: '',
            responsibilities: [],
            requirements: [],
            status: 'open',
            postedDate: today(),
          })}
          addLabel="Add job"
          maxItems={30}
          emptyText="No jobs yet. Add one below — or leave it empty to only accept general applications."
          renderItem={(j, set) => (
            <>
              <FieldGrid>
                <TextField label="Job title" value={j.title} onChange={(v) => set({ ...j, title: v })} maxLength={100} required />
                <SelectField
                  label="Status"
                  value={j.status || 'open'}
                  onChange={(v) => set({ ...j, status: v })}
                  options={[
                    { value: 'open', label: 'Open – shown on the website' },
                    { value: 'closed', label: 'Closed – hidden' },
                  ]}
                />
                <SelectField label="Job type" value={j.type} onChange={(v) => set({ ...j, type: v })} options={JOB_TYPES} />
                <TextField label="Location" value={j.location} onChange={(v) => set({ ...j, location: v })} maxLength={80} />
              </FieldGrid>
              <TextArea label="Short summary" value={j.summary} onChange={(v) => set({ ...j, summary: v })} rows={2} maxLength={400} />
              <FieldGrid>
                <LinesField label="What you’ll do" value={j.responsibilities} onChange={(v) => set({ ...j, responsibilities: v })} />
                <LinesField label="What we’re looking for" value={j.requirements} onChange={(v) => set({ ...j, requirements: v })} />
              </FieldGrid>
            </>
          )}
        />
      </SectionCard>

      <SectionCard title="Careers page text">
        <FieldGrid>
          <TextField label="Small label" value={c.pill} onChange={f('pill')} maxLength={40} />
          <TextField label="Heading" value={c.title} onChange={f('title')} maxLength={60} />
        </FieldGrid>
        <TextArea label="Intro sentence" value={c.intro} onChange={f('intro')} rows={3} maxLength={320} />
        <TextArea label="Message when there are no open jobs" value={c.noOpenings} onChange={f('noOpenings')} rows={2} maxLength={240} />
        <SwitchField
          label="Accept general applications"
          hint="Adds a “General application” choice to the form, for people who want to apply without a specific job."
          checked={c.generalApplications}
          onChange={f('generalApplications')}
        />
        <ListEditor
          fixed
          items={c.perks}
          onChange={f('perks')}
          itemTitle={(p, i) => p.title || `Reason ${i + 1}`}
          renderItem={(p, set) => (
            <FieldGrid>
              <TextField label="Title" value={p.title} onChange={(v) => set({ ...p, title: v })} maxLength={40} />
              <TextField label="Description" value={p.description} onChange={(v) => set({ ...p, description: v })} maxLength={120} />
            </FieldGrid>
          )}
        />
      </SectionCard>
    </>
  );
}

/* ================================================================== */
/* Applications (live from the server, not part of "Save changes")     */
/* ================================================================== */

const APP_STATUSES = [
  { value: 'new', label: 'New' },
  { value: 'reviewed', label: 'Reviewed' },
  { value: 'shortlisted', label: 'Shortlisted' },
  { value: 'rejected', label: 'Not selected' },
];

export function ApplicationsSection({ notify, onCountChange }) {
  const [apps, setApps] = useState(null);
  const [filter, setFilter] = useState('all');
  const [busyId, setBusyId] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await cms.applications();
      const list = Array.isArray(res.applications) ? res.applications : [];
      setApps(list);
      onCountChange?.(list.filter((a) => a.status === 'new').length);
    } catch (err) {
      setApps([]);
      notify('error', err.message);
    }
  }, [notify, onCountChange]);

  useEffect(() => {
    load();
  }, [load]);

  const setStatus = async (app, status) => {
    setBusyId(app.id);
    try {
      await cms.updateApplication(app.id, status);
      const next = apps.map((a) => (a.id === app.id ? { ...a, status } : a));
      setApps(next);
      onCountChange?.(next.filter((a) => a.status === 'new').length);
    } catch (err) {
      notify('error', err.message);
    } finally {
      setBusyId('');
    }
  };

  const remove = async (app) => {
    if (!window.confirm(`Permanently delete ${app.name}'s application and CV? This cannot be undone.`)) return;
    setBusyId(app.id);
    try {
      await cms.deleteApplication(app.id);
      const next = apps.filter((a) => a.id !== app.id);
      setApps(next);
      onCountChange?.(next.filter((a) => a.status === 'new').length);
      notify('success', 'Application deleted.');
    } catch (err) {
      notify('error', err.message);
    } finally {
      setBusyId('');
    }
  };

  const download = async (app) => {
    setBusyId(app.id);
    try {
      await downloadApplicationCv(app.id, app.cvName);
      if (app.status === 'new') await setStatus(app, 'reviewed');
    } catch (err) {
      notify('error', err.message);
    } finally {
      setBusyId('');
    }
  };

  const shown = (apps || []).filter((a) => filter === 'all' || a.status === filter);

  return (
    <SectionCard
      title="Job applications"
      description="Applications sent from the Careers page. Changes here are saved immediately. CVs are stored privately and can only be downloaded here."
      actions={
        <button type="button" className="adm-btn adm-btn-ghost" onClick={load}>
          <RefreshCw size={15} /> Refresh
        </button>
      }
    >
      <div className="adm-filter">
        {[{ value: 'all', label: 'All' }, ...APP_STATUSES].map((s) => {
          const count = s.value === 'all' ? (apps || []).length : (apps || []).filter((a) => a.status === s.value).length;
          return (
            <button key={s.value} type="button" className={filter === s.value ? 'active' : ''} onClick={() => setFilter(s.value)}>
              {s.label} <span>{count}</span>
            </button>
          );
        })}
      </div>

      {apps === null ? (
        <div className="adm-center adm-pad">
          <Loader2 size={26} className="adm-spin" />
        </div>
      ) : shown.length === 0 ? (
        <div className="adm-list-empty">
          <Inbox size={26} />
          <div>{apps.length === 0 ? 'No applications yet.' : 'No applications with this status.'}</div>
        </div>
      ) : (
        <div className="adm-apps">
          {shown.map((a) => (
            <article key={a.id} className={`adm-app is-${a.status}`}>
              <header className="adm-app-head">
                <div>
                  <h3>{a.name}</h3>
                  <span className="adm-app-position">{a.position}</span>
                </div>
                <span className="adm-app-date">{new Date(a.submittedAt).toLocaleString()}</span>
              </header>
              <div className="adm-app-contact">
                <a href={`mailto:${a.email}`}>
                  <Mail size={14} /> {a.email}
                </a>
                <a href={`tel:${String(a.phone).replace(/\s+/g, '')}`}>
                  <Phone size={14} /> {a.phone}
                </a>
              </div>
              {a.message && <p className="adm-app-message">{a.message}</p>}
              <footer className="adm-app-foot">
                <button type="button" className="adm-btn adm-btn-primary" onClick={() => download(a)} disabled={busyId === a.id}>
                  {busyId === a.id ? <Loader2 size={15} className="adm-spin" /> : <Download size={15} />} Download CV
                </button>
                <select className="adm-input adm-app-status" value={a.status} onChange={(e) => setStatus(a, e.target.value)} disabled={busyId === a.id}>
                  {APP_STATUSES.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
                <button type="button" className="adm-icon-btn adm-danger" onClick={() => remove(a)} disabled={busyId === a.id} aria-label="Delete application" title="Delete application">
                  <Trash2 size={15} />
                </button>
              </footer>
            </article>
          ))}
        </div>
      )}
    </SectionCard>
  );
}
