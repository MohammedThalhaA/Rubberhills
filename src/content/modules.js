/**
 * Website module registry – everything a developer can switch on/off in the
 * Developer Console (Ctrl+Shift+D on /admin → Module Management).
 *
 * Each module has two "columns":
 *   website – visible to visitors on the public website
 *   admin   – visible to the school owner in /admin
 * A column is `null` when it doesn't apply (e.g. "Photos" exists only in the admin).
 * `locked` columns are always on (the Home page, the Password screen).
 * Turning a parent off hides all of its sub-modules in that column.
 */

export const MODULES = [
  // ---------------- Pages ----------------
  { id: 'home', label: 'Home page', icon: 'Home', description: 'Hero, values band, photo gallery and feature cards', website: true, admin: true, locked: ['website'] },
  { id: 'home.tagline', parent: 'home', label: 'Play • Learn • Grow • Belong band', description: 'Curved green banner under the hero', website: true, admin: null },
  { id: 'home.gallery', parent: 'home', label: 'Three-photo gallery', description: 'Curved panorama of campus photos', website: true, admin: null },
  { id: 'home.features', parent: 'home', label: '“A world made for little minds” cards', description: 'Three highlight cards', website: true, admin: true },

  { id: 'about', label: 'About page', icon: 'Info', description: 'School story, founders and values', website: true, admin: true },
  { id: 'about.story', parent: 'about', label: 'Our Story', description: 'Story paragraphs with photo and highlights', website: true, admin: true },
  { id: 'about.founders', parent: 'about', label: 'Meet Our Founders', description: 'Founder cards', website: true, admin: true },
  { id: 'about.values', parent: 'about', label: 'Why Families Choose Us', description: 'Four value cards', website: true, admin: true },

  { id: 'campus', label: 'Campus page', icon: 'Building2', description: 'Photo collage, 3D carousel and campus features', website: true, admin: true },
  { id: 'campus.carousel', parent: 'campus', label: '3D photo carousel', description: 'Rotating campus photo showcase', website: true, admin: true },
  { id: 'campus.features', parent: 'campus', label: 'Campus Features & Safety', description: 'Four feature cards', website: true, admin: true },

  { id: 'learning', label: 'Activities page', icon: 'Palette', description: 'Learning approach and the nine activity areas', website: true, admin: true },
  { id: 'learning.approach', parent: 'learning', label: 'Learning approach', description: 'Explore · Create · Discover principles', website: true, admin: null },
  { id: 'learning.categories', parent: 'learning', label: 'Activity areas', description: 'Nine activity cards', website: true, admin: true },
  { id: 'learning.closing', parent: 'learning', label: 'Closing call-to-action', description: 'Green panel linking to Classes', website: true, admin: null },

  { id: 'classes', label: 'Classes page', icon: 'GraduationCap', description: 'Creche, kindergarten classes, teachers and journey', website: true, admin: true },
  { id: 'classes.creche', parent: 'classes', label: 'Creche programme', description: 'Creche card with timings and group size', website: true, admin: true },
  { id: 'classes.kg', parent: 'classes', label: 'Kindergarten classes', description: 'Nursery, Lower KG and Upper KG cards', website: true, admin: true },
  { id: 'classes.teachers', parent: 'classes', label: 'Meet Our Teachers', description: 'Teacher cards (shown once teachers are added)', website: true, admin: true },
  { id: 'classes.journey', parent: 'classes', label: 'Journey at a glance', description: 'Four-step age progression', website: true, admin: null },

  { id: 'timetable', label: 'Plans & Events page', icon: 'CalendarClock', description: 'Daily timeline and Wednesday special', website: true, admin: true },
  { id: 'timetable.timeline', parent: 'timetable', label: 'Daily timeline', description: 'Six daily moments', website: true, admin: true },
  { id: 'timetable.car', parent: 'timetable.timeline', label: 'Toy car animation', description: 'Little red car driving through the moments', website: true, admin: null },
  { id: 'timetable.wednesday', parent: 'timetable', label: 'Wednesday special', description: 'No Book Day section', website: true, admin: true },
  { id: 'timetable.closing', parent: 'timetable', label: 'Closing call-to-action', description: 'Every Day is a New Adventure panel', website: true, admin: null },

  { id: 'contact', label: 'Contact page', icon: 'Phone', description: 'Admission enquiry form', website: true, admin: null },
  { id: 'privacy', label: 'Privacy Policy page', icon: 'ShieldCheck', description: 'Child data & privacy policy', website: true, admin: null },

  { id: 'blog', label: 'Blog / Articles', icon: 'Newspaper', description: 'Articles list and article pages', website: false, admin: false, menu: true },
  { id: 'careers', label: 'Careers', icon: 'Briefcase', description: 'Job openings page', website: false, admin: false, menu: true },
  { id: 'careers.applications', parent: 'careers', label: 'Job applications', description: 'Application form with CV upload · Applications inbox', website: true, admin: true },

  // ---------------- Site-wide ----------------
  { id: 'brochure', label: 'Admission brochure', icon: 'FileText', description: 'Brochure button on Home · Brochure section in admin', website: true, admin: true },
  { id: 'general', label: 'School & contact details', icon: 'Settings', description: 'Name, email, phone, address and social links', website: null, admin: true },
  { id: 'photos', label: 'Website photos', icon: 'Images', description: 'Replace any photo on the website', website: null, admin: true },
  { id: 'account', label: 'Admin password', icon: 'KeyRound', description: 'Owner can change the admin password', website: null, admin: true, locked: ['admin'] },
];

export const MODULE_MAP = Object.fromEntries(MODULES.map((m) => [m.id, m]));
export const TOP_MODULES = MODULES.filter((m) => !m.parent);
export const childrenOf = (id) => MODULES.filter((m) => m.parent === id);

export const DEFAULT_MAINTENANCE = {
  enabled: false,
  title: 'We’ll be back soon!',
  message: 'Our website is getting a little makeover. Please check back shortly — for admissions, email us anytime.',
};

/** Saved settings → complete settings (every module, both columns). */
export function normaliseSettings(saved = {}) {
  const src = saved && typeof saved === 'object' ? saved : {};
  const savedModules = src.modules && typeof src.modules === 'object' ? src.modules : {};
  const modules = {};
  for (const m of MODULES) {
    const s = savedModules[m.id] || {};
    // Backwards compatibility with the first version ({ blog: { enabled, showInMenu } })
    const legacy = src[m.id] && typeof src[m.id] === 'object' ? src[m.id] : null;
    const col = (key) => {
      if (m[key] === null) return null;
      if (m.locked?.includes(key)) return true;
      if (typeof s[key] === 'boolean') return s[key];
      if (legacy && typeof legacy.enabled === 'boolean') return legacy.enabled;
      return m[key];
    };
    modules[m.id] = { website: col('website'), admin: col('admin') };
    if (m.menu) {
      modules[m.id].menu = typeof s.menu === 'boolean' ? s.menu : !!legacy?.showInMenu;
    }
  }
  const mt = src.maintenance && typeof src.maintenance === 'object' ? src.maintenance : {};
  const maintenance = {
    enabled: typeof mt.enabled === 'boolean' ? mt.enabled : DEFAULT_MAINTENANCE.enabled,
    title: typeof mt.title === 'string' && mt.title.trim() ? mt.title : DEFAULT_MAINTENANCE.title,
    message: typeof mt.message === 'string' && mt.message.trim() ? mt.message : DEFAULT_MAINTENANCE.message,
  };
  return { modules, maintenance };
}

/** Is a module visible in a column? (its own switch AND every parent's switch) */
export function isOn(settings, id, column) {
  let m = MODULE_MAP[id];
  while (m) {
    const v = settings.modules[m.id]?.[column];
    if (v === false) return false;
    if (v === null && m.id === id) return false; // column doesn't apply to this module
    m = m.parent ? MODULE_MAP[m.parent] : null;
  }
  return true;
}
