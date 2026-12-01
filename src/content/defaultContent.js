/**
 * Default (built-in) website content for Rubber Hills Kindergarten.
 *
 * Everything an admin can change in /admin lives here with its current
 * value. When nothing has been saved in the admin yet, the website shows
 * exactly these values, so the site looks the same as before the CMS.
 *
 * Saved admin content is merged on top of this object (see mergeContent).
 */
import { SCHOOL_INFO } from '../config/schoolInfo';
import {
  ORIGINAL_IMAGES,
  HERO_IMAGE_CONFIG,
  ABOUT_IMAGES,
  CAMPUS_IMAGES,
  LEARNING_HERO_IMAGES,
  CLASSES_HERO_IMAGES,
} from '../config/images';
import { CAMPUS_SLIDES } from '../components/Campus/campusSlides';

// objectPosition stays empty by default so each page keeps its own CSS
// cropping; it is only applied when an admin picks a "Focus of the photo".
const img = (image) => ({
  src: image.src,
  alt: image.alt || '',
  objectPosition: '',
});

/**
 * Every replaceable image on the website, grouped by page for the admin.
 * key → { label, page, hint, default }
 */
export const IMAGE_SLOTS = [
  { key: 'site.logo', page: 'Whole website', label: 'School logo (navbar, footer, contact)', hint: 'Square image, at least 300 × 300 px', default: img(ORIGINAL_IMAGES.schoolLogo) },

  { key: 'home.hero', page: 'Home', label: 'Hero campus photo', hint: 'Wide landscape photo, 1920 × 900 px or bigger', default: img(HERO_IMAGE_CONFIG.slots.heroCampus) },
  { key: 'home.gallery1', page: 'Home', label: 'Gallery – left photo', hint: 'Portrait or square photo', default: img(HERO_IMAGE_CONFIG.slots.galleryWalkway) },
  { key: 'home.gallery2', page: 'Home', label: 'Gallery – centre photo', hint: 'Landscape photo', default: img(HERO_IMAGE_CONFIG.slots.galleryClassroom) },
  { key: 'home.gallery3', page: 'Home', label: 'Gallery – right photo', hint: 'Portrait or square photo', default: img(HERO_IMAGE_CONFIG.slots.galleryPlayground) },

  { key: 'about.heroMain', page: 'About', label: 'Hero – large top photo', hint: 'Landscape photo', default: img(ABOUT_IMAGES.heroMain) },
  { key: 'about.heroSmall1', page: 'About', label: 'Hero – small left photo', hint: 'Square photo', default: img(ABOUT_IMAGES.heroStudent) },
  { key: 'about.heroSmall2', page: 'About', label: 'Hero – small right photo', hint: 'Square photo', default: img(ABOUT_IMAGES.heroPlayground) },
  { key: 'about.story', page: 'About', label: 'Our Story photo', hint: 'Landscape photo', default: img(ABOUT_IMAGES.storyVisual) },

  { key: 'campus.heroMain', page: 'Campus', label: 'Hero – large top photo', hint: 'Wide landscape photo', default: img(CAMPUS_IMAGES.topMain) },
  { key: 'campus.card1', page: 'Campus', label: 'Hero – small card 1', hint: 'Portrait or square photo', default: img(CAMPUS_IMAGES.walkway) },
  { key: 'campus.card2', page: 'Campus', label: 'Hero – small card 2', hint: 'Portrait or square photo', default: img(CAMPUS_IMAGES.classroom) },
  { key: 'campus.card3', page: 'Campus', label: 'Hero – small card 3', hint: 'Portrait or square photo', default: img(CAMPUS_IMAGES.court) },

  { key: 'learning.hero1', page: 'Activities', label: 'Hero – main photo', hint: 'Landscape photo', default: img(LEARNING_HERO_IMAGES.main) },
  { key: 'learning.hero2', page: 'Activities', label: 'Hero – second photo', hint: 'Portrait or square photo', default: img(LEARNING_HERO_IMAGES.creative) },
  { key: 'learning.hero3', page: 'Activities', label: 'Hero – third photo', hint: 'Portrait or square photo', default: img(LEARNING_HERO_IMAGES.activity) },

  { key: 'classes.hero1', page: 'Classes', label: 'Polaroid – big front photo', hint: 'Landscape photo', default: img(CLASSES_HERO_IMAGES.main) },
  { key: 'classes.hero2', page: 'Classes', label: 'Polaroid – back-left photo', hint: 'Portrait photo', default: img(CLASSES_HERO_IMAGES.second) },
  { key: 'classes.hero3', page: 'Classes', label: 'Polaroid – right photo', hint: 'Portrait photo', default: img(CLASSES_HERO_IMAGES.third) },
];

export const DEFAULT_IMAGES = Object.fromEntries(IMAGE_SLOTS.map((s) => [s.key, s.default]));

const DEFAULT_BROCHURE_URL = '/Rubber-Hills-Kindergarten-Brochure.pdf';

export const DEFAULT_CONTENT = {
  general: {
    schoolName: SCHOOL_INFO.name,
    email: SCHOOL_INFO.email,
    phone: SCHOOL_INFO.phone || '',
    addressShort: SCHOOL_INFO.address.display,
    addressFull: SCHOOL_INFO.address.full,
    facebook: SCHOOL_INFO.social.facebook,
    instagram: SCHOOL_INFO.social.instagram,
    footerDescription:
      'A nurturing kindergarten where every child learns, plays and grows among green hills and rubber trees.',
  },

  brochure: {
    url: DEFAULT_BROCHURE_URL,
    fileName: 'Rubber-Hills-Kindergarten-Brochure.pdf',
    buttonLabel: 'Brochure',
  },

  // Image overrides (only images changed in the admin are stored on the server)
  images: DEFAULT_IMAGES,

  home: {
    pill: 'A KINDER PLACE TO GROW',
    lead: 'A play-based kindergarten nestled among green hills and rubber trees.',
    featuresTitle: 'A world made for little minds',
    features: [
      { title: 'Learn through play', description: 'Fun-filled activities that build skills for life.' },
      { title: 'Room to explore', description: 'A safe space to discover, imagine and grow.' },
      { title: 'Care that feels like home', description: 'A nurturing environment where every child thrives.' },
    ],
  },

  about: {
    lead:
      'Rubber Hills Kindergarten is a nurturing early-learning environment where children learn through exploration, creativity, play and meaningful experiences.',
    storyParagraphs: [
      'Rubber Hills Kindergarten is part of the Rubber Hills Group, named for the lush rubber trees and honey-rich land where we belong.',
      'It was founded by Ajin George, a retired Navy veteran, and Luie Femila, a seasoned educator. After retirement, they chose to stay in service and devote their time to shaping young minds.',
      'Our aim is a nurturing place where every child can grow and thrive, in the classroom and on the sports field.',
    ],
    storyBadgeTag: 'SINCE RETIREMENT',
    storyBadgeTitle: 'Devoted to Shaping Young Minds',
    foundersSubtitle: 'Devoting their retirement to service and shaping young minds at Rubber Hills Kindergarten.',
    founders: [
      {
        name: 'Ajin George',
        role: 'Founder',
        description: 'Founder. Retired Navy veteran.',
        badge: 'Service & Leadership',
        theme: 'navy',
        photo: '',
      },
      {
        name: 'Luie Femila',
        role: 'Founder & Educator',
        description:
          'Founder and educator. Experience in Navy kindergarten schools and Kendriya Vidyalayas, and as a business analyst with Barclays.',
        badge: 'Education & Analytics',
        theme: 'educator',
        photo: '',
      },
    ],
    values: [
      { title: 'Caring Teachers', description: 'Dedicated educators who nurture every child with warmth, patience, and individual attention.' },
      { title: 'Safe Campus', description: 'Secure, clean, and child-safe grounds nestled amidst tranquil rubber trees and green hills.' },
      { title: 'Creative Learning', description: 'Play-based curriculum inspiring early literacy, numeracy, arts, and joyful discovery.' },
      { title: 'Happy Children', description: 'A vibrant community where friendships bloom and every morning begins with smiles and laughter.' },
    ],
  },

  campus: {
    lead: 'Thoughtfully designed spaces where little learners can play, discover and grow.',
    cardCaptions: ['Garden Walkway', 'Bright Classrooms', 'Play Area'],
    slides: CAMPUS_SLIDES.map((s) => ({
      src: s.src,
      title: s.title,
      subtitle: s.subtitle,
      alt: s.alt,
      objectPosition: s.objectPosition || '',
    })),
    features: [
      { title: 'Airy, Light-Filled Classrooms', description: 'Spacious rooms with natural ventilation, child-scaled wooden furniture, and cheerful learning murals.' },
      { title: 'Tranquil Natural Surroundings', description: 'Surrounded by tall rubber trees and fresh hilltop breezes, away from city traffic and noise.' },
      { title: 'Secure Outdoor Play Zone', description: 'Colorful slides, swings, and open grass courts designed with child-safe equipment and protective barriers.' },
      { title: 'Gentle Accessible Ramps', description: 'Barrier-free gentle ramps ensuring effortless access for strollers, toddlers, and parents.' },
    ],
  },

  classes: {
    lead:
      'From their first experiences in Creche to their exciting kindergarten years, we provide a caring environment where children learn, play and grow with confidence.',
    creche: {
      age: '2–3 years',
      timing: '9:30 AM – 12:30 PM',
      weekdays: 'Monday – Friday',
      groupSize: 'Maximum 12 children',
      description:
        'A gentle first step into school for our youngest children. They do activities, play, sleep and eat in a small, caring group.',
    },
    nursery: { age: '3–4 years', description: 'A gentle, joyful start to early exploration and friendship.' },
    lkg: { age: '4–5 years', description: 'Building foundational language, numbers, and expressive play.' },
    ukg: { age: '5–6 years', description: 'Preparing bright minds for school with curiosity and pride.' },
    kgLead: 'Classes for children from 3 to 6 years.',
    footNote: 'Children are always welcome to join Rubber Hills at any stage of their learning journey.',
    // Shown on the Classes page only when at least one teacher is added in the admin
    teachersTitle: 'Meet Our Teachers',
    teachersSubtitle: 'Caring educators who guide every little step of the journey.',
    teachers: [],
  },

  learning: {
    categories: [
      { title: 'Linguistic', description: 'Alphabet, phonics, vowels, consonants, listening, speaking and playing with words.' },
      { title: 'Numeracy', description: 'Counting, number recognition, more, less, shapes and patterns.' },
      { title: 'Social Development', description: 'Understanding home, school and community, sharing, cooperation and kindness.' },
      { title: 'Art', description: 'Drawing, painting, colouring and expressing ideas through colour and shape.' },
      { title: 'Craft', description: 'Cutting, folding, pasting and building, developing creativity and fine motor skills.' },
      { title: 'Games', description: 'Playground and park games, strength, balance, teamwork and fair play.' },
      { title: 'Library', description: 'Picture books, stories, thinking skills and developing a love of reading.' },
      { title: 'Puzzles', description: 'Focus, problem-solving and completing tasks.' },
      { title: 'Events and Celebrations', description: 'Special days and celebrations throughout the year.' },
    ],
  },

  timetable: {
    moments: [
      { time: '9:05 AM', title: 'Morning Bell', description: 'The school day begins, welcoming our little learners into a new day of discovery.' },
      { time: '9:10 AM', title: 'Morning Assembly', description: 'A cheerful start to the day with everyone coming together.' },
      { time: '9:35 AM', title: 'Attendance & Getting Ready', description: 'Children settle in and get ready for their learning experiences.' },
      { time: '11:15 AM', title: 'Morning Break', description: 'A little pause to enjoy a snack and recharge.' },
      { time: '1:00 PM', title: 'Lunch Time', description: 'Time to enjoy lunch and share happy moments with friends.' },
      { time: '3:15 PM', title: 'Wind-up Begins', description: "Wrapping up the day's experiences before heading home." },
    ],
    wednesdayTitle: 'Wednesday is No Book Day!',
    wednesdayDescription: 'Instead of books, children enjoy CCA, ECA and fun activities.',
    wednesdayActivities: [
      { title: 'Creative Arts & Crafts', description: 'Painting, sculpting & hands-on expression' },
      { title: 'Music & Movement', description: 'Action songs, rhythm games & dancing' },
      { title: 'Fun Sports & Games', description: 'Outdoor team play & coordination' },
    ],
  },
};

/**
 * Blog / articles and careers content (edited by the owner in /admin once a
 * developer switches the feature on).
 *
 * Blog post:  { id, slug, title, excerpt, cover: {src, alt}, author, date (YYYY-MM-DD),
 *               status: 'published'|'draft', blocks: [{ type, text, items, src, alt, caption }] }
 *   block types: paragraph | heading | quote | list | image
 * Job:        { id, title, type, location, summary, responsibilities: [], requirements: [],
 *               status: 'open'|'closed', postedDate }
 */
DEFAULT_CONTENT.blog = {
  pill: 'STORIES & UPDATES',
  title: 'Little Stories, Big Moments',
  intro: 'News, celebrations and helpful ideas for parents from the Rubber Hills Kindergarten family.',
  posts: [],
};

DEFAULT_CONTENT.careers = {
  pill: 'JOIN OUR TEAM',
  title: 'Grow With Us',
  intro:
    'We are always happy to meet caring, creative people who love working with young children. See our open roles below and apply in a few minutes.',
  perks: [
    { title: 'A caring community', description: 'Work alongside warm, supportive colleagues who put children first.' },
    { title: 'A green, peaceful campus', description: 'Teach in bright classrooms surrounded by rubber trees and fresh air.' },
    { title: 'Room to grow', description: 'Training, new ideas and the freedom to make learning joyful.' },
  ],
  noOpenings: 'There are no open positions right now, but you are welcome to send us your CV for future openings.',
  generalApplications: true,
  jobs: [],
};

// Developer module switches (which pages/sections are on) live in ./modules.js

/** Short unique id for posts, jobs and blocks. */
export const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

/** "My First Post!" → "my-first-post" */
export const slugify = (text) =>
  String(text || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);

const isPlainObject = (v) => v && typeof v === 'object' && !Array.isArray(v);

/**
 * Lists whose length is fixed by the page design (each item has its own icon
 * or position, e.g. the 6 timetable moments the toy car drives through).
 * These merge item by item, so they always keep the same number of entries.
 * All other lists (founders, teachers, carousel slides) can grow or shrink.
 */
const FIXED_LISTS = new Set([
  'features',
  'values',
  'storyParagraphs',
  'cardCaptions',
  'categories',
  'moments',
  'wednesdayActivities',
  'perks',
]);

function mergeFixedList(defaults, saved) {
  if (!Array.isArray(saved)) return defaults;
  return defaults.map((d, i) => {
    const s = saved[i];
    if (isPlainObject(d)) return isPlainObject(s) ? mergeContent(d, s) : d;
    return typeof s === typeof d ? s : d;
  });
}

/**
 * Merge saved admin content on top of the defaults.
 * Objects merge key by key; arrays and plain values from the saved content
 * replace the default. Unknown keys from the server are ignored, and values
 * of the wrong type fall back to the default, so a broken save can never
 * crash the website.
 */
export function mergeContent(defaults, saved) {
  if (!isPlainObject(saved)) return defaults;
  const out = Array.isArray(defaults) ? [...defaults] : { ...defaults };
  for (const key of Object.keys(defaults)) {
    if (!(key in saved)) continue;
    const d = defaults[key];
    const s = saved[key];
    if (key === 'images' && isPlainObject(s)) {
      // images: merge each slot individually
      out.images = { ...d };
      for (const slot of Object.keys(d)) {
        if (isPlainObject(s[slot]) && typeof s[slot].src === 'string' && s[slot].src) {
          out.images[slot] = { ...d[slot], ...s[slot] };
        }
      }
    } else if (isPlainObject(d)) {
      out[key] = mergeContent(d, s);
    } else if (Array.isArray(d) && FIXED_LISTS.has(key)) {
      out[key] = mergeFixedList(d, s);
    } else if (Array.isArray(d)) {
      out[key] = Array.isArray(s) ? s.filter((item) => item != null) : d;
    } else if (typeof d === typeof s) {
      out[key] = s;
    }
  }
  return out;
}
