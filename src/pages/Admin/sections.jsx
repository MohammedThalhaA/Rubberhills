import React, { useRef, useState } from 'react';
import { FileDown, Upload, Trash2, Loader2, ExternalLink, KeyRound, Eye, EyeOff, RotateCcw } from 'lucide-react';
import { SectionCard, FieldGrid, TextField, TextArea, SelectField, ImageField, ListEditor } from './fields';
import { DEFAULT_CONTENT, IMAGE_SLOTS } from '../../content/defaultContent';
import { cms, setToken } from '../../content/cmsApi';
import { useModules } from '../../content/SiteContentContext';

/* Small helper: produce an updater for one nested object */
const field = (obj, set) => (key) => (value) => set({ ...obj, [key]: value });

const PERSON_THEMES = [
  { value: 'educator', label: 'Green (educator)' },
  { value: 'navy', label: 'Navy (leadership)' },
  { value: 'peach', label: 'Peach (warm)' },
  { value: 'lavender', label: 'Lavender (creative)' },
];

function PersonFields({ person, onChange, notify, onUploaded, kind }) {
  const f = field(person, onChange);
  return (
    <div className="adm-person">
      <ImageField
        compact
        label="Photo (optional)"
        hint="Without a photo, their initials are shown in a coloured circle."
        value={{ src: person.photo || '', alt: person.name, objectPosition: '' }}
        onChange={(v) => onChange({ ...person, photo: v.src })}
        notify={notify}
        onUploaded={onUploaded}
        showAlt={false}
        showPosition={false}
        allowRemove
      />
      <div className="adm-person-fields">
        <FieldGrid>
          <TextField label="Full name" value={person.name} onChange={f('name')} maxLength={80} required />
          <TextField
            label={kind === 'teacher' ? 'Position' : 'Role'}
            value={person.role}
            onChange={f('role')}
            maxLength={80}
            placeholder={kind === 'teacher' ? 'e.g. Nursery Class Teacher' : 'e.g. Founder'}
            required
          />
        </FieldGrid>
        <TextArea label="Short description (optional)" value={person.description} onChange={f('description')} rows={2} maxLength={400} />
        <FieldGrid>
          <TextField
            label="Small badge text (optional)"
            value={person.badge}
            onChange={f('badge')}
            maxLength={40}
            placeholder={kind === 'teacher' ? 'e.g. 8 years experience' : 'e.g. Service & Leadership'}
          />
          <SelectField label="Card colour" value={person.theme || 'educator'} onChange={f('theme')} options={PERSON_THEMES} />
        </FieldGrid>
      </div>
    </div>
  );
}

const personTitle = (p, i) => p.name?.trim() || `Person ${i + 1}`;
const newPerson = (theme = 'educator') => ({ name: '', role: '', description: '', badge: '', theme, photo: '' });

/* ================================================================== */
/* General & contact                                                   */
/* ================================================================== */
export function GeneralSection({ draft, update }) {
  const g = draft.general;
  const f = field(g, (v) => update('general', v));
  return (
    <>
      <SectionCard title="School details" description="Shown in the footer, contact page and privacy policy.">
        <FieldGrid>
          <TextField label="School name" value={g.schoolName} onChange={f('schoolName')} maxLength={80} required />
          <TextField label="Email address" type="email" value={g.email} onChange={f('email')} maxLength={120} required />
          <TextField
            label="Phone number"
            value={g.phone}
            onChange={f('phone')}
            maxLength={30}
            placeholder="e.g. +91 94470 12345"
            hint="Leave empty to hide the phone number on the website."
          />
          <TextField label="Short address (footer)" value={g.addressShort} onChange={f('addressShort')} maxLength={160} />
        </FieldGrid>
        <TextArea label="Full postal address" value={g.addressFull} onChange={f('addressFull')} rows={2} maxLength={300} />
        <TextArea label="Footer description" value={g.footerDescription} onChange={f('footerDescription')} rows={2} maxLength={300} />
      </SectionCard>
      <SectionCard title="Social media" description="Links for the Facebook and Instagram buttons in the footer.">
        <FieldGrid>
          <TextField label="Facebook page link" value={g.facebook} onChange={f('facebook')} maxLength={300} placeholder="https://facebook.com/…" />
          <TextField label="Instagram profile link" value={g.instagram} onChange={f('instagram')} maxLength={300} placeholder="https://instagram.com/…" />
        </FieldGrid>
      </SectionCard>
    </>
  );
}

/* ================================================================== */
/* Brochure                                                            */
/* ================================================================== */
export function BrochureSection({ draft, update, notify, onUploaded }) {
  const b = draft.brochure;
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const isDefault = b.url === DEFAULT_CONTENT.brochure.url;

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.type !== 'application/pdf' && !/\.pdf$/i.test(file.name)) {
      notify('error', 'Please choose a PDF file.');
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      notify('error', 'The brochure must be 25 MB or smaller.');
      return;
    }
    setBusy(true);
    try {
      const res = await cms.upload(file, 'pdf');
      onUploaded(res.url);
      update('brochure', { ...b, url: res.url, fileName: file.name });
      notify('success', 'Brochure uploaded. Save your changes to publish it.');
    } catch (err) {
      notify('error', err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <SectionCard
      title="Admission brochure (PDF)"
      description="Parents download this from the Brochure button on the Home page. Removing it hides the button."
    >
      <div className={`adm-brochure ${b.url ? '' : 'is-empty'}`}>
        <div className="adm-brochure-icon">
          <FileDown size={30} />
        </div>
        <div className="adm-brochure-info">
          {b.url ? (
            <>
              <p className="adm-brochure-name">{b.fileName || 'Brochure.pdf'}</p>
              <p className="adm-hint">{isDefault ? 'Original brochure that came with the website' : 'Uploaded from the admin panel'}</p>
              <a className="adm-link" href={b.url} target="_blank" rel="noopener noreferrer">
                Open PDF <ExternalLink size={13} />
              </a>
            </>
          ) : (
            <>
              <p className="adm-brochure-name">No brochure</p>
              <p className="adm-hint">The Brochure button is hidden on the website until you upload one.</p>
            </>
          )}
        </div>
        <div className="adm-btn-row">
          <button type="button" className="adm-btn adm-btn-primary" onClick={() => inputRef.current?.click()} disabled={busy}>
            {busy ? <Loader2 size={15} className="adm-spin" /> : <Upload size={15} />}
            {b.url ? 'Upload new PDF' : 'Upload PDF'}
          </button>
          {b.url && (
            <button
              type="button"
              className="adm-btn adm-btn-ghost adm-danger"
              disabled={busy}
              onClick={() => {
                if (window.confirm('Remove the brochure? The Brochure button will be hidden on the website after you save.')) {
                  update('brochure', { ...b, url: '', fileName: '' });
                }
              }}
            >
              <Trash2 size={15} /> Remove
            </button>
          )}
          {!isDefault && (
            <button type="button" className="adm-btn adm-btn-ghost" disabled={busy} onClick={() => update('brochure', { ...DEFAULT_CONTENT.brochure, buttonLabel: b.buttonLabel })}>
              <RotateCcw size={15} /> Use original
            </button>
          )}
        </div>
        <input ref={inputRef} type="file" accept="application/pdf,.pdf" hidden onChange={handleFile} />
      </div>
      <FieldGrid>
        <TextField label="Button text" value={b.buttonLabel} onChange={(v) => update('brochure', { ...b, buttonLabel: v })} maxLength={30} />
      </FieldGrid>
    </SectionCard>
  );
}

/* ================================================================== */
/* Images                                                              */
/* ================================================================== */
export function ImagesSection({ draft, update, notify, onUploaded }) {
  const pages = [...new Set(IMAGE_SLOTS.map((s) => s.page))];
  const setSlot = (key, value) => update('images', { ...draft.images, [key]: value });
  return (
    <>
      <p className="adm-intro">
        Replace any photo on the website. Uploads are shown on the live site as soon as you save. “Use original” brings back the photo
        that came with the website. Campus carousel photos are under <strong>Campus</strong>, and founder/teacher photos under{' '}
        <strong>About</strong> and <strong>Classes</strong>.
      </p>
      {pages.map((page) => (
        <SectionCard key={page} title={page === 'Whole website' ? page : `${page} page`}>
          <div className="adm-image-grid">
            {IMAGE_SLOTS.filter((s) => s.page === page).map((slot) => (
              <ImageField
                key={slot.key}
                label={slot.label}
                hint={slot.hint}
                value={draft.images[slot.key]}
                defaultValue={slot.default}
                onChange={(v) => setSlot(slot.key, v)}
                notify={notify}
                onUploaded={onUploaded}
              />
            ))}
          </div>
        </SectionCard>
      ))}
    </>
  );
}

/* ================================================================== */
/* Home                                                                */
/* ================================================================== */
export function HomeSection({ draft, update }) {
  const on = useModules();
  const h = draft.home;
  const f = field(h, (v) => update('home', v));
  return (
    <>
      <SectionCard title="Hero (top of the page)">
        <FieldGrid>
          <TextField label="Small label above the heading" value={h.pill} onChange={f('pill')} maxLength={40} />
        </FieldGrid>
        <TextArea label="Intro sentence" value={h.lead} onChange={f('lead')} rows={2} maxLength={220} />
      </SectionCard>
      {on('home.features', 'admin') && (
      <SectionCard title="“A world made for little minds” cards">
        <TextField label="Section heading" value={h.featuresTitle} onChange={f('featuresTitle')} maxLength={80} />
        <ListEditor
          fixed
          items={h.features}
          onChange={f('features')}
          itemTitle={(it, i) => it.title || `Card ${i + 1}`}
          renderItem={(it, set) => (
            <FieldGrid>
              <TextField label="Title" value={it.title} onChange={(v) => set({ ...it, title: v })} maxLength={50} />
              <TextField label="Description" value={it.description} onChange={(v) => set({ ...it, description: v })} maxLength={120} />
            </FieldGrid>
          )}
        />
      </SectionCard>
      )}
    </>
  );
}

/* ================================================================== */
/* About & founders                                                    */
/* ================================================================== */
export function AboutSection({ draft, update, notify, onUploaded }) {
  const on = useModules();
  const a = draft.about;
  const f = field(a, (v) => update('about', v));
  return (
    <>
      <SectionCard title="Hero & story">
        <TextArea label="Hero intro sentence" value={a.lead} onChange={f('lead')} rows={2} maxLength={300} />
        {a.storyParagraphs.map((p, i) => (
          <TextArea
            key={i}
            label={`Our Story – paragraph ${i + 1}`}
            value={p}
            rows={3}
            maxLength={600}
            onChange={(v) => f('storyParagraphs')(a.storyParagraphs.map((x, j) => (j === i ? v : x)))}
          />
        ))}
        <FieldGrid>
          <TextField label="Photo badge – small text" value={a.storyBadgeTag} onChange={f('storyBadgeTag')} maxLength={40} />
          <TextField label="Photo badge – title" value={a.storyBadgeTitle} onChange={f('storyBadgeTitle')} maxLength={60} />
        </FieldGrid>
      </SectionCard>

      {on('about.founders', 'admin') && (
      <SectionCard title="Founders" description="The “Meet Our Founders” cards on the About page.">
        <TextArea label="Section sentence" value={a.foundersSubtitle} onChange={f('foundersSubtitle')} rows={2} maxLength={240} />
        <ListEditor
          items={a.founders}
          onChange={f('founders')}
          itemTitle={personTitle}
          newItem={() => newPerson('navy')}
          addLabel="Add founder"
          minItems={1}
          maxItems={6}
          renderItem={(p, set) => <PersonFields person={p} onChange={set} notify={notify} onUploaded={onUploaded} kind="founder" />}
        />
      </SectionCard>
      )}

      {on('about.values', 'admin') && (
      <SectionCard title="“Why Families Choose Rubber Hills” cards">
        <ListEditor
          fixed
          items={a.values}
          onChange={f('values')}
          itemTitle={(it, i) => it.title || `Card ${i + 1}`}
          renderItem={(it, set) => (
            <>
              <TextField label="Title" value={it.title} onChange={(v) => set({ ...it, title: v })} maxLength={40} />
              <TextArea label="Description" value={it.description} onChange={(v) => set({ ...it, description: v })} rows={2} maxLength={200} />
            </>
          )}
        />
      </SectionCard>
      )}
    </>
  );
}

/* ================================================================== */
/* Campus                                                              */
/* ================================================================== */
export function CampusSection({ draft, update, notify, onUploaded }) {
  const on = useModules();
  const c = draft.campus;
  const f = field(c, (v) => update('campus', v));
  return (
    <>
      <SectionCard title="Hero">
        <TextArea label="Intro sentence" value={c.lead} onChange={f('lead')} rows={2} maxLength={220} />
        <FieldGrid cols={3}>
          {c.cardCaptions.map((cap, i) => (
            <TextField
              key={i}
              label={`Small card ${i + 1} caption`}
              value={cap}
              maxLength={30}
              onChange={(v) => f('cardCaptions')(c.cardCaptions.map((x, j) => (j === i ? v : x)))}
            />
          ))}
        </FieldGrid>
        <p className="adm-hint">The hero photos themselves are under Images → Campus page.</p>
      </SectionCard>

      {on('campus.carousel', 'admin') && (
      <SectionCard title="Photo carousel" description="The rotating 3D photo showcase. Add, remove and reorder photos (at least 3).">
        <ListEditor
          items={c.slides}
          onChange={f('slides')}
          itemTitle={(s, i) => s.title || `Photo ${i + 1}`}
          newItem={() => ({ src: '', title: '', subtitle: '', alt: '', objectPosition: '' })}
          addLabel="Add photo"
          minItems={3}
          maxItems={20}
          renderItem={(s, set) => (
            <div className="adm-slide">
              <ImageField
                compact
                value={{ src: s.src, alt: s.alt, objectPosition: s.objectPosition }}
                onChange={(v) => set({ ...s, src: v.src, alt: v.alt, objectPosition: v.objectPosition })}
                notify={notify}
                onUploaded={onUploaded}
              />
              <div className="adm-slide-fields">
                <TextField label="Title" value={s.title} onChange={(v) => set({ ...s, title: v })} maxLength={50} required />
                <TextField label="Subtitle" value={s.subtitle} onChange={(v) => set({ ...s, subtitle: v })} maxLength={60} />
              </div>
            </div>
          )}
        />
      </SectionCard>
      )}

      {on('campus.features', 'admin') && (
      <SectionCard title="Campus Features & Safety">
        <ListEditor
          fixed
          items={c.features}
          onChange={f('features')}
          itemTitle={(it, i) => it.title || `Feature ${i + 1}`}
          renderItem={(it, set) => (
            <>
              <TextField label="Title" value={it.title} onChange={(v) => set({ ...it, title: v })} maxLength={50} />
              <TextArea label="Description" value={it.description} onChange={(v) => set({ ...it, description: v })} rows={2} maxLength={220} />
            </>
          )}
        />
      </SectionCard>
      )}
    </>
  );
}

/* ================================================================== */
/* Classes & teachers                                                  */
/* ================================================================== */
export function ClassesSection({ draft, update, notify, onUploaded }) {
  const on = useModules();
  const c = draft.classes;
  const f = field(c, (v) => update('classes', v));
  const sub = (key) => field(c[key], (v) => update('classes', { ...c, [key]: v }));
  const cr = sub('creche');

  return (
    <>
      {on('classes.teachers', 'admin') && (
      <SectionCard
        title="Teachers"
        description="Shown on the Classes page in the same card style as the founders. The section stays hidden until you add at least one teacher."
      >
        <FieldGrid>
          <TextField label="Section heading" value={c.teachersTitle} onChange={f('teachersTitle')} maxLength={60} />
          <TextField label="Section sentence" value={c.teachersSubtitle} onChange={f('teachersSubtitle')} maxLength={160} />
        </FieldGrid>
        <ListEditor
          items={c.teachers}
          onChange={f('teachers')}
          itemTitle={personTitle}
          newItem={() => newPerson('educator')}
          addLabel="Add teacher"
          maxItems={30}
          emptyText="No teachers added yet — the Teachers section is hidden on the website."
          renderItem={(p, set) => <PersonFields person={p} onChange={set} notify={notify} onUploaded={onUploaded} kind="teacher" />}
        />
      </SectionCard>
      )}

      <SectionCard title="Hero">
        <TextArea label="Intro sentence" value={c.lead} onChange={f('lead')} rows={3} maxLength={300} />
      </SectionCard>

      {on('classes.creche', 'admin') && (
      <SectionCard title="Creche programme">
        <FieldGrid>
          <TextField label="Age group" value={c.creche.age} onChange={cr('age')} maxLength={30} />
          <TextField label="Timing" value={c.creche.timing} onChange={cr('timing')} maxLength={40} />
          <TextField label="Weekdays" value={c.creche.weekdays} onChange={cr('weekdays')} maxLength={40} />
          <TextField label="Group size" value={c.creche.groupSize} onChange={cr('groupSize')} maxLength={40} />
        </FieldGrid>
        <TextArea label="Description" value={c.creche.description} onChange={cr('description')} rows={3} maxLength={400} />
      </SectionCard>
      )}

      {on('classes.kg', 'admin') && (
      <SectionCard title="Kindergarten programmes">
        <TextField label="Section sentence" value={c.kgLead} onChange={f('kgLead')} maxLength={120} />
        {[
          ['nursery', 'Nursery'],
          ['lkg', 'Lower KG'],
          ['ukg', 'Upper KG'],
        ].map(([key, name]) => {
          const p = sub(key);
          return (
            <div className="adm-subgroup" key={key}>
              <h3 className="adm-subgroup-title">{name}</h3>
              <FieldGrid>
                <TextField label="Age group" value={c[key].age} onChange={p('age')} maxLength={30} />
                <TextField label="Short description" value={c[key].description} onChange={p('description')} maxLength={140} />
              </FieldGrid>
            </div>
          );
        })}
        <TextArea label="Note under the journey steps" value={c.footNote} onChange={f('footNote')} rows={2} maxLength={200} />
        <p className="adm-hint">Age groups are updated everywhere on the Classes page and in the contact form.</p>
      </SectionCard>
      )}
    </>
  );
}

/* ================================================================== */
/* Activities (learning)                                               */
/* ================================================================== */
export function LearningSection({ draft, update }) {
  const on = useModules();
  if (!on('learning.categories', 'admin')) {
    return <SectionCard title="Activity areas" description="There is nothing to edit on this page right now." />;
  }
  const l = draft.learning;
  return (
    <SectionCard title="Activity areas" description="The nine activity cards on the Activities page. Each card keeps its own illustration.">
      <ListEditor
        fixed
        items={l.categories}
        onChange={(v) => update('learning', { ...l, categories: v })}
        itemTitle={(it, i) => it.title || `Area ${i + 1}`}
        renderItem={(it, set) => (
          <>
            <TextField label="Title" value={it.title} onChange={(v) => set({ ...it, title: v })} maxLength={40} />
            <TextArea label="Description" value={it.description} onChange={(v) => set({ ...it, description: v })} rows={2} maxLength={200} />
          </>
        )}
      />
    </SectionCard>
  );
}

/* ================================================================== */
/* Plans & Events (timetable)                                          */
/* ================================================================== */
export function TimetableSection({ draft, update }) {
  const on = useModules();
  const t = draft.timetable;
  const f = field(t, (v) => update('timetable', v));
  return (
    <>
      {on('timetable.timeline', 'admin') && (
      <SectionCard title="Daily timeline" description="The six moments the little toy car drives through, in order.">
        <ListEditor
          fixed
          items={t.moments}
          onChange={f('moments')}
          itemTitle={(m, i) => `${m.time || '—'} · ${m.title || `Moment ${i + 1}`}`}
          renderItem={(m, set) => (
            <>
              <FieldGrid cols={3}>
                <TextField label="Time" value={m.time} onChange={(v) => set({ ...m, time: v })} maxLength={12} placeholder="9:05 AM" />
                <TextField label="Title" value={m.title} onChange={(v) => set({ ...m, title: v })} maxLength={40} />
              </FieldGrid>
              <TextArea label="Description" value={m.description} onChange={(v) => set({ ...m, description: v })} rows={2} maxLength={160} />
            </>
          )}
        />
      </SectionCard>
      )}
      {on('timetable.wednesday', 'admin') && (
      <SectionCard title="Wednesday special">
        <TextField label="Heading" value={t.wednesdayTitle} onChange={f('wednesdayTitle')} maxLength={60} />
        <TextArea label="Description" value={t.wednesdayDescription} onChange={f('wednesdayDescription')} rows={2} maxLength={200} />
        <ListEditor
          fixed
          items={t.wednesdayActivities}
          onChange={f('wednesdayActivities')}
          itemTitle={(it, i) => it.title || `Activity ${i + 1}`}
          renderItem={(it, set) => (
            <FieldGrid>
              <TextField label="Title" value={it.title} onChange={(v) => set({ ...it, title: v })} maxLength={40} />
              <TextField label="Description" value={it.description} onChange={(v) => set({ ...it, description: v })} maxLength={80} />
            </FieldGrid>
          )}
        />
      </SectionCard>
      )}
    </>
  );
}

/* ================================================================== */
/* Account                                                             */
/* ================================================================== */
export function AccountSection({ username, notify }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (next !== confirm) return notify('error', 'The new passwords do not match.');
    if (next.length < 8 || !/[A-Za-z]/.test(next) || !/[0-9]/.test(next)) {
      return notify('error', 'Use at least 8 characters with both letters and numbers.');
    }
    setBusy(true);
    try {
      const res = await cms.changePassword(current, next);
      setToken(res.token);
      setCurrent('');
      setNext('');
      setConfirm('');
      notify('success', 'Password changed. Other devices have been signed out.');
    } catch (err) {
      notify('error', err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <SectionCard title="Change password" description={`Signed in as ${username}. Changing the password signs out every other device.`}>
      <form className="adm-password-form" onSubmit={submit}>
        <TextField label="Current password" type={show ? 'text' : 'password'} value={current} onChange={setCurrent} maxLength={200} />
        <FieldGrid>
          <TextField label="New password" type={show ? 'text' : 'password'} value={next} onChange={setNext} maxLength={200} hint="At least 8 characters, letters and numbers." />
          <TextField label="Confirm new password" type={show ? 'text' : 'password'} value={confirm} onChange={setConfirm} maxLength={200} />
        </FieldGrid>
        <div className="adm-btn-row">
          <button type="submit" className="adm-btn adm-btn-primary" disabled={busy || !current || !next}>
            {busy ? <Loader2 size={15} className="adm-spin" /> : <KeyRound size={15} />} Update password
          </button>
          <button type="button" className="adm-btn adm-btn-ghost" onClick={() => setShow((s) => !s)}>
            {show ? <EyeOff size={15} /> : <Eye size={15} />} {show ? 'Hide' : 'Show'} passwords
          </button>
        </div>
      </form>
    </SectionCard>
  );
}
