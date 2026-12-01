import React, { createContext, useContext, useMemo, useState, useCallback } from 'react';
import { DEFAULT_CONTENT, mergeContent } from './defaultContent';
import { normaliseSettings, isOn } from './modules';

/**
 * Provides the website content (built-in defaults + anything saved in /admin)
 * and the developer module settings to every page.
 */
const SiteContentContext = createContext({
  content: DEFAULT_CONTENT,
  settings: normaliseSettings({}),
  replaceSaved: () => {},
  replaceSettings: () => {},
});

export function SiteContentProvider({ initialSaved = {}, initialFeatures = {}, children }) {
  const [saved, setSaved] = useState(initialSaved);
  const [rawSettings, setRawSettings] = useState(initialFeatures);
  const content = useMemo(() => mergeContent(DEFAULT_CONTENT, saved), [saved]);
  const settings = useMemo(() => normaliseSettings(rawSettings), [rawSettings]);
  const replaceSaved = useCallback((next) => setSaved(next || {}), []);
  const replaceSettings = useCallback((next) => setRawSettings(next || {}), []);
  const value = useMemo(
    () => ({ content, settings, replaceSaved, replaceSettings }),
    [content, settings, replaceSaved, replaceSettings]
  );
  return <SiteContentContext.Provider value={value}>{children}</SiteContentContext.Provider>;
}

/** Developer module settings: { modules: { id: { website, admin, menu? } }, maintenance } */
export const useSiteSettings = () => useContext(SiteContentContext).settings;
export const useReplaceSettings = () => useContext(SiteContentContext).replaceSettings;

/**
 * Module switch checker, e.g.
 *   const on = useModules();  on('about.founders')            → shown on the website?
 *                             on('classes.teachers', 'admin') → shown in the owner's admin?
 */
export function useModules() {
  const settings = useContext(SiteContentContext).settings;
  return useCallback((id, column = 'website') => isOn(settings, id, column), [settings]);
}

/** Whole merged content object. */
export const useSiteContent = () => useContext(SiteContentContext).content;

/** One page/section, e.g. useSection('home'). */
export const useSection = (key) => useContext(SiteContentContext).content[key];

/** One image slot, e.g. useSiteImage('home.hero') → { src, alt, objectPosition }. */
export function useSiteImage(slotKey) {
  const { images } = useContext(SiteContentContext).content;
  return images[slotKey] || { src: '', alt: '', objectPosition: '' };
}

/**
 * School contact details in the same shape as config/schoolInfo.js,
 * but using the values edited in /admin → School & Contact.
 */
export function useSchoolInfo() {
  const g = useContext(SiteContentContext).content.general;
  return useMemo(
    () => ({
      name: g.schoolName,
      email: g.email,
      phone: g.phone?.trim() || null,
      address: { display: g.addressShort, full: g.addressFull },
      social: { facebook: g.facebook, instagram: g.instagram },
      footerDescription: g.footerDescription,
    }),
    [g]
  );
}

/** Only allow site-relative paths and http(s) links (blocks javascript: URLs). */
export function safeHref(url, fallback = '#') {
  const v = String(url || '').trim();
  if (/^\/(?!\/)/.test(v) || /^https?:\/\//i.test(v)) return v;
  return fallback;
}

/** Lets the admin push freshly saved content into the running website. */
export const useReplaceSavedContent = () => useContext(SiteContentContext).replaceSaved;
