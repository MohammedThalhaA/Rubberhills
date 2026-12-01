import React from 'react';
import { Anchor, GraduationCap, Heart, Sparkles, BookOpen } from 'lucide-react';
import { safeHref } from '../../content/SiteContentContext';
import './PersonCard.css';

/**
 * Person card used for the founders (About page) and teachers (Classes page).
 * Matches the original "Meet Our Founders" card design.
 *
 * person: { name, role, description, badge, theme: navy|educator|peach|lavender, photo }
 */
const THEMES = {
  navy: { card: 'card-ajin', avatar: 'avatar-navy', divider: 'founder-divider-navy', tag: 'tag-navy', dot: 'navy-dot' },
  educator: { card: 'card-luie', avatar: 'avatar-educator', divider: 'founder-divider-educator', tag: 'tag-educator', dot: 'green-dot' },
  peach: { card: 'card-peach', avatar: 'avatar-peach', divider: 'founder-divider-peach', tag: 'tag-peach', dot: 'peach-dot' },
  lavender: { card: 'card-lavender', avatar: 'avatar-lavender', divider: 'founder-divider-lavender', tag: 'tag-lavender', dot: 'lavender-dot' },
};

const ICONS = {
  founder: { navy: Anchor, educator: GraduationCap, peach: Heart, lavender: Sparkles },
  teacher: { navy: BookOpen, educator: GraduationCap, peach: Heart, lavender: Sparkles },
};

export function initialsOf(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

export default function PersonCard({ person, kind = 'founder' }) {
  const themeKey = THEMES[person.theme] ? person.theme : 'educator';
  const t = THEMES[themeKey];
  const Icon = ICONS[kind][themeKey];
  const photo = safeHref(person.photo, '');

  return (
    <div className={`founder-card ${t.card}`}>
      <div className="founder-avatar-col">
        <div className="founder-avatar-wrap">
          <div className={`founder-avatar ${t.avatar} ${photo ? 'has-photo' : ''}`}>
            {photo ? (
              <img src={photo} alt={person.name} className="founder-avatar-photo" loading="lazy" />
            ) : (
              <span className="founder-initials">{initialsOf(person.name)}</span>
            )}
          </div>
          <div className="founder-sub-badge" title={person.role}>
            <Icon size={13} />
          </div>
        </div>
      </div>

      <div className="founder-content-col">
        <div className="founder-header-row">
          <div>
            <h3 className="founder-name">{person.name}</h3>
            <div className={t.divider} />
          </div>
          {person.role && <span className={`founder-role-tag ${t.tag}`}>{person.role}</span>}
        </div>

        {person.description && <p className="founder-description">{person.description}</p>}

        {person.badge && (
          <div className="founder-card-footer">
            <span className="founder-card-badge">
              <span className={`founder-card-dot ${t.dot}`} />
              {person.badge}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
