import React, { useEffect } from 'react';
import { Mail, Sprout } from 'lucide-react';
import { useSchoolInfo, useSiteImage } from '../../content/SiteContentContext';
import './Maintenance.css';

/**
 * Shown to visitors while Maintenance Mode is on (Developer Console →
 * Module Management). The admin panel at /admin keeps working.
 */
export default function Maintenance({ title, message }) {
  const school = useSchoolInfo();
  const logo = useSiteImage('site.logo');

  useEffect(() => {
    const prev = document.title;
    document.title = `${title} · ${school.name}`;
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex';
    document.head.appendChild(meta);
    return () => {
      document.title = prev;
      meta.remove();
    };
  }, [title, school.name]);

  return (
    <main className="mnt-page">
      <span className="mnt-blob mnt-blob-a" aria-hidden="true" />
      <span className="mnt-blob mnt-blob-b" aria-hidden="true" />
      <div className="mnt-card">
        <div className="mnt-brand">
          <img src={logo.src} alt="" />
          <div>
            <strong>RUBBER HILLS</strong>
            <span>KINDERGARTEN</span>
          </div>
        </div>
        <div className="mnt-icon" aria-hidden="true">
          <Sprout size={34} />
        </div>
        <h1>{title}</h1>
        <p>{message}</p>
        {school.email && (
          <a className="mnt-mail" href={`mailto:${school.email}`}>
            <Mail size={17} /> {school.email}
          </a>
        )}
      </div>
    </main>
  );
}
