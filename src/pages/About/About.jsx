import React from 'react';
import {
  ArrowRight,
  ShieldCheck,
  HeartHandshake,
  Sparkles,
  Smile,
  Anchor,
  GraduationCap,
  Trees,
  Trophy,
} from 'lucide-react';
import PillBadge from '../../components/Shared/PillBadge';
import DoodleUnderline from '../../components/Shared/DoodleUnderline';
import DoodleRays from '../../components/Shared/DoodleRays';
import FloatingLeaves from '../../components/Shared/FloatingLeaves';
import { useSiteContent } from '../../context/SiteContentContext';
import './About.css';

export default function About() {
  const { content, resolveImage } = useSiteContent();
  const ABOUT_IMAGES = {
    heroMain: resolveImage('campusEntrance'),
    heroStudent: resolveImage('learningWallActivity'),
    heroPlayground: resolveImage('playroomIndoor'),
    storyVisual: resolveImage('campusRamp'),
  };
  const founders = content.schoolInfo?.founders || [];
  return (
    <div className="page-about">
      <FloatingLeaves />

      {/* 1. About Hero Section */}
      <section className="about-hero" aria-label="About Rubber Hills Hero">
        <div className="container about-container">
          {/* Left Text */}
          <div className="about-text-col">
            <PillBadge text="About Rubber Hills" className="about-pill" />

            <div className="about-title-wrapper">
              <DoodleRays className="about-rays" />
              <h1 className="about-heading">
                Growing little<br className="br-desktop" />
                {" "}minds, <br className="br-mobile" />
                one happy<br className="br-desktop" />
                {" "}
                <span className="heading-highlight">
                  day at a time.
                  <DoodleUnderline className="about-underline" />
                </span>
              </h1>
            </div>

            <p className="about-description">
              Rubber Hills Kindergarten is a nurturing early-learning environment where children
              learn through exploration, creativity, play and meaningful experiences.
            </p>

            <a href="#story" className="btn-primary-green">
              <span>Discover Our Story</span>
              <span className="btn-arrow-circle">
                <ArrowRight size={17} />
              </span>
            </a>
          </div>

          {/* Right Collage matching reference */}
          <div className="about-collage-col">
            <div className="about-collage-wrapper">
              {/* Top Main Campus Photo */}
              <div className="collage-top-img-box">
                <img
                  src={ABOUT_IMAGES.heroMain.src}
                  alt={ABOUT_IMAGES.heroMain.alt}
                  className="collage-main-img"
                  loading="eager"
                />
              </div>

              {/* Bottom 2 Overlapping Cards */}
              <div className="collage-bottom-row">
                <div className="collage-sub-card card-girl">
                  <img
                    src={ABOUT_IMAGES.heroStudent.src}
                    alt={ABOUT_IMAGES.heroStudent.alt}
                    className="collage-sub-img"
                    loading="lazy"
                  />
                </div>
                <div className="collage-sub-card card-play">
                  <img
                    src={ABOUT_IMAGES.heroPlayground.src}
                    alt={ABOUT_IMAGES.heroPlayground.alt}
                    className="collage-sub-img"
                    loading="lazy"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Wave Transition Divider */}
      <div className="section-wave-divider" aria-hidden="true">
        <svg viewBox="0 0 1440 60" fill="none" preserveAspectRatio="none">
          <path
            d="M0 25C280 50 560 5 840 30C1120 55 1320 20 1440 30V60H0V25Z"
            fill="#FFFDF5"
          />
        </svg>
      </div>

      {/* 2. Our Story Section (Exact Approved Content) */}
      <section id="story" className="about-story-section" aria-label="Our Story">
        <div className="container">
          <div className="story-grid">
            {/* Left Column: Heading & Exact Three Paragraphs */}
            <div className="story-content-col">
              <PillBadge text="Our Story" className="story-pill" />
              
              <div className="story-title-wrapper">
                <h2 className="story-heading">About Us</h2>
              </div>

              <div className="story-paragraphs-wrapper">
                <p className="story-paragraph lead-paragraph">
                  Rubber Hills Kindergarten is part of the Rubber Hills Group, named for the lush rubber trees and honey-rich land where we belong.
                </p>
                <p className="story-paragraph">
                  It was founded by Ajin George, a retired Navy veteran, and Luie Femila, a seasoned educator. After retirement, they chose to stay in service and devote their time to shaping young minds.
                </p>
                <p className="story-paragraph">
                  Our aim is a nurturing place where every child can grow and thrive, in the classroom and on the sports field.
                </p>
              </div>


            </div>

            {/* Right Column: Balanced Visual Showcase */}
            <div className="story-visual-col">
              <div className="story-visual-card">
                <div className="story-image-wrap">
                  <img
                    src={ABOUT_IMAGES.storyVisual.src}
                    alt={ABOUT_IMAGES.storyVisual.alt}
                    className="story-campus-img"
                    loading="lazy"
                  />
                  <div className="story-image-badge">
                    <span className="badge-tag">SINCE RETIREMENT</span>
                    <span className="badge-title">Devoted to Shaping Young Minds</span>
                  </div>
                </div>

                <div className="story-highlights-box">
                  <div className="story-highlight-item">
                    <div className="highlight-icon green">
                      <Trees size={22} />
                    </div>
                    <div>
                      <h4 className="highlight-title">Lush Natural Surroundings</h4>
                      <p className="highlight-desc">Nestled among serene rubber trees and green hills in fresh, clean air.</p>
                    </div>
                  </div>

                  <div className="story-highlight-item">
                    <div className="highlight-icon yellow">
                      <Trophy size={22} />
                    </div>
                    <div>
                      <h4 className="highlight-title">Active Sports & Classroom Care</h4>
                      <p className="highlight-desc">A nurturing balance where every child thrives mentally, creatively, and physically.</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Meet Our Founders Section (Compact Redesign) */}
      <section id="founders" className="about-founders-section" aria-label="Meet Our Founders">
        <div className="container">
          <div className="founders-header">
            <PillBadge text="Leadership & Vision" className="founders-pill" />
            <h2 className="founders-heading">Meet Our Founders</h2>
            <p className="founders-subtitle">
              Devoting their retirement to service and shaping young minds at Rubber Hills Kindergarten.
            </p>
          </div>

          <div className="founders-grid">
            {founders.map((founder, idx) => {
              const isFirst = idx % 2 === 0;
              const initials =
                founder.initials ||
                (founder.name || 'RH')
                  .split(/\s+/)
                  .map((w) => w[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase();
              return (
                <div
                  key={founder.id || `${founder.name}-${idx}`}
                  className={`founder-card ${isFirst ? 'card-ajin' : 'card-luie'}`}
                >
                  <div className="founder-avatar-col">
                    <div className="founder-avatar-wrap">
                      <div className={`founder-avatar ${isFirst ? 'avatar-navy' : 'avatar-educator'}`} style={{ overflow: 'hidden' }}>
                        {founder.photoUrl ? (
                          <img
                            src={founder.photoUrl}
                            alt={founder.name}
                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          />
                        ) : (
                          <span className="founder-initials">{initials}</span>
                        )}
                      </div>
                      <div className="founder-sub-badge" title={founder.role}>
                        {isFirst ? <Anchor size={13} /> : <GraduationCap size={13} />}
                      </div>
                    </div>
                  </div>

                  <div className="founder-content-col">
                    <div className="founder-header-row">
                      <div>
                        <h3 className="founder-name">{founder.name}</h3>
                        <div className={isFirst ? 'founder-divider-navy' : 'founder-divider-educator'} />
                      </div>
                      <span className={`founder-role-tag ${isFirst ? 'tag-navy' : 'tag-educator'}`}>
                        {founder.role}
                      </span>
                    </div>

                    {founder.description && (
                      <p className="founder-description">{founder.description}</p>
                    )}

                    <div className="founder-card-footer">
                      <span className="founder-card-badge">
                        <span className={`founder-card-dot ${isFirst ? 'navy-dot' : 'green-dot'}`} />
                        {isFirst ? 'Service & Leadership' : 'Education & Mentorship'}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4. Values & Philosophy Section (Why Families Choose Us) */}
      <section id="values" className="about-values-section" aria-label="Why Families Choose Us">
        <div className="container">
          <div className="values-header">
            <PillBadge text="Our Core Values" className="values-pill" />
            <h2 className="values-title">Why Families Choose Rubber Hills</h2>
            <p className="values-subtitle">
              Every detail is designed to give your child the happiest, most enriching start in life.
            </p>
          </div>

          <div className="values-grid">
            <div className="value-card">
              <div className="value-icon-box">
                <HeartHandshake size={32} />
              </div>
              <h3>Caring Teachers</h3>
              <p>Dedicated educators who nurture every child with warmth, patience, and individual attention.</p>
            </div>

            <div className="value-card">
              <div className="value-icon-box">
                <ShieldCheck size={32} />
              </div>
              <h3>Safe Campus</h3>
              <p>Secure, clean, and child-safe grounds nestled amidst tranquil rubber trees and green hills.</p>
            </div>

            <div className="value-card">
              <div className="value-icon-box">
                <Sparkles size={32} />
              </div>
              <h3>Creative Learning</h3>
              <p>Play-based curriculum inspiring early literacy, numeracy, arts, and joyful discovery.</p>
            </div>

            <div className="value-card">
              <div className="value-icon-box">
                <Smile size={32} />
              </div>
              <h3>Happy Children</h3>
              <p>A vibrant community where friendships bloom and every morning begins with smiles and laughter.</p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
