import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { ORIGINAL_IMAGES } from '../config/images';
import { SCHOOL_INFO } from '../config/schoolInfo';

const SiteContentContext = createContext(null);

export const IMAGE_SLOT_DEFINITIONS = [
  { key: 'campusBuilding', label: 'Home Hero & Campus Main Building', page: 'Home / Campus' },
  { key: 'campusEntrance', label: 'About Hero Main Entrance', page: 'About' },
  { key: 'campusWalkway', label: 'Home Strip: Campus Walkway', page: 'Home / Gallery' },
  { key: 'campusGardenPath', label: 'Campus & Activities Garden Path', page: 'Campus / Activities' },
  { key: 'campusRamp', label: 'About Story: Campus Ramp', page: 'About / Gallery' },
  { key: 'campusCourt', label: 'Outdoor Sports Court', page: 'Campus / Gallery' },
  { key: 'classroomSmartLearning', label: 'Smart Digital Learning Classroom', page: 'Activities / Plans / Classes' },
  { key: 'classroomReading', label: 'Early Reading & Literacy Corner', page: 'Home / Activities / Classes' },
  { key: 'classroomActivity', label: 'Active Learning Classroom', page: 'Activities / Gallery' },
  { key: 'learningWallActivity', label: 'Wall Numbers & Discovery Display', page: 'About / Activities / Classes' },
  { key: 'childPlaySwing', label: 'Creche Swing Activity', page: 'Classes / Gallery' },
  { key: 'crecheSwing', label: 'Creche Play Area (Portrait)', page: 'Classes / Gallery' },
  { key: 'playroomIndoor', label: 'Indoor Play Area (Slide & Swings)', page: 'Home / About / Campus / Classes' },
  { key: 'schoolLogo', label: 'School Crest Logo', page: 'Branding / Contact' },
];

export const DEFAULT_SITE_CONTENT = {
  homeHero: {
    eyebrow: 'A KINDER PLACE TO GROW',
    lead: 'A play-based kindergarten nestled among green hills and rubber trees.',
  },
  brochure: {
    enabled: true,
    label: 'Brochure',
    url: '/Rubber-Hills-Kindergarten-Brochure.pdf',
  },
  schoolInfo: {
    name: SCHOOL_INFO.name,
    tagline: SCHOOL_INFO.tagline,
    email: SCHOOL_INFO.email,
    phone: SCHOOL_INFO.phone || '',
    addressDisplay: SCHOOL_INFO.address.display,
    addressFull: SCHOOL_INFO.address.full,
    facebook: SCHOOL_INFO.social.facebook,
    instagram: SCHOOL_INFO.social.instagram,
    founders: SCHOOL_INFO.founders.map((f, idx) => ({
      id: `founder-${idx + 1}`,
      name: f.name,
      initials: f.initials,
      role: f.role,
      description: f.description,
      photoUrl: '',
    })),
    programmes: SCHOOL_INFO.programmes.map((p) => ({ ...p })),
  },
  teachers: [],
  images: Object.fromEntries(
    Object.entries(ORIGINAL_IMAGES).map(([key, img]) => [
      key,
      {
        src: img.src,
        alt: img.alt,
        title: img.title,
      },
    ])
  ),
  extraGalleryImages: [],
};

function mergeContent(remote) {
  if (!remote || typeof remote !== 'object') return DEFAULT_SITE_CONTENT;

  const mergedImages = { ...DEFAULT_SITE_CONTENT.images };
  if (remote.images && typeof remote.images === 'object') {
    for (const [key, val] of Object.entries(remote.images)) {
      if (val && typeof val === 'object') {
        mergedImages[key] = {
          ...(mergedImages[key] || {}),
          ...val,
        };
      }
    }
  }

  return {
    homeHero: {
      ...DEFAULT_SITE_CONTENT.homeHero,
      ...(remote.homeHero || {}),
    },
    brochure: {
      ...DEFAULT_SITE_CONTENT.brochure,
      ...(remote.brochure || {}),
    },
    schoolInfo: {
      ...DEFAULT_SITE_CONTENT.schoolInfo,
      ...(remote.schoolInfo || {}),
      founders: Array.isArray(remote.schoolInfo?.founders)
        ? remote.schoolInfo.founders
        : DEFAULT_SITE_CONTENT.schoolInfo.founders,
      programmes: Array.isArray(remote.schoolInfo?.programmes)
        ? remote.schoolInfo.programmes
        : DEFAULT_SITE_CONTENT.schoolInfo.programmes,
    },
    teachers: Array.isArray(remote.teachers) ? remote.teachers : [],
    images: mergedImages,
    extraGalleryImages: Array.isArray(remote.extraGalleryImages) ? remote.extraGalleryImages : [],
  };
}

export function SiteContentProvider({ children }) {
  const [content, setContent] = useState(DEFAULT_SITE_CONTENT);
  const [loaded, setLoaded] = useState(false);

  const refreshContent = useCallback(async () => {
    try {
      const res = await fetch('/api/admin?action=content', { cache: 'no-store' });
      if (res.ok) {
        const ct = res.headers.get('content-type') || '';
        if (ct.includes('application/json')) {
          const data = await res.json();
          if (data && data.success && data.content) {
            setContent(mergeContent(data.content));
            return;
          }
        }
      }
      // Fallback to localStorage for localhost Vite dev testing
      const localRaw = localStorage.getItem('rh_local_cms_content');
      if (localRaw) {
        setContent(mergeContent(JSON.parse(localRaw)));
      }
    } catch {
      try {
        const localRaw = localStorage.getItem('rh_local_cms_content');
        if (localRaw) {
          setContent(mergeContent(JSON.parse(localRaw)));
        }
      } catch {
        // Static defaults remain active
      }
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    refreshContent();
  }, [refreshContent]);

  const resolveImage = useCallback(
    (key) => {
      const base = ORIGINAL_IMAGES[key] || { src: '', alt: '', title: '' };
      const override = content.images?.[key];
      if (!override) return base;
      return {
        ...base,
        src: override.src || base.src,
        alt: override.alt ?? base.alt,
        title: override.title ?? base.title,
      };
    },
    [content.images]
  );

  const value = useMemo(
    () => ({
      content,
      loaded,
      setContent,
      refreshContent,
      resolveImage,
    }),
    [content, loaded, refreshContent, resolveImage]
  );

  return <SiteContentContext.Provider value={value}>{children}</SiteContentContext.Provider>;
}

export function useSiteContent() {
  const ctx = useContext(SiteContentContext);
  if (!ctx) {
    throw new Error('useSiteContent must be used inside SiteContentProvider');
  }
  return ctx;
}
