import React from 'react';
import {
  ArrowRight,
  ShieldCheck,
  HeartHandshake,
  Sparkles,
  Smile,
  Trees,
  Trophy,
} from 'lucide-react';
import PillBadge from '../../components/Shared/PillBadge';
import DoodleUnderline from '../../components/Shared/DoodleUnderline';
import DoodleRays from '../../components/Shared/DoodleRays';
import FloatingLeaves from '../../components/Shared/FloatingLeaves';
import PersonCard from '../../components/Shared/PersonCard';
import { useSection, useSiteImage, useModules } from '../../content/SiteContentContext';
import './About.css';

export default function About() {
  const on = useModules(); // developer module switches
  // Text, founders and photos are editable in /admin → About & Founders
  const about = useSection('about');
  const ABOUT_IMAGES = {
    heroMain: useSiteImage('about.heroMain'),
    heroStudent: useSiteImage('about.heroSmall1'),
    heroPlayground: useSiteImage('about.heroSmall2'),
    storyVisual: useSiteImage('about.story'),
  };
  const valueIcons = [HeartHandshake, ShieldCheck, Sparkles, Smile];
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

            <p className="about-description">{about.lead}</p>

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
                  style={ABOUT_IMAGES.heroMain.objectPosition ? { objectPosition: ABOUT_IMAGES.heroMain.objectPosition } : undefined}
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
                    style={ABOUT_IMAGES.heroStudent.objectPosition ? { objectPosition: ABOUT_IMAGES.heroStudent.objectPosition } : undefined}
                    className="collage-sub-img"
                    loading="lazy"
                  />
                </div>
                <div className="collage-sub-card card-play">
                  <img
                    src={ABOUT_IMAGES.heroPlayground.src}
                    alt={ABOUT_IMAGES.heroPlayground.alt}
                    style={ABOUT_IMAGES.heroPlayground.objectPosition ? { objectPosition: ABOUT_IMAGES.heroPlayground.objectPosition } : undefined}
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
      {on('about.story') && (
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
                {about.storyParagraphs.map((text, i) => (
                  <p key={i} className={`story-paragraph ${i === 0 ? 'lead-paragraph' : ''}`.trim()}>
                    {text}
                  </p>
                ))}
              </div>


            </div>

            {/* Right Column: Balanced Visual Showcase */}
            <div className="story-visual-col">
              <div className="story-visual-card">
                <div className="story-image-wrap">
                  <img
                    src={ABOUT_IMAGES.storyVisual.src}
                    alt={ABOUT_IMAGES.storyVisual.alt}
                    style={ABOUT_IMAGES.storyVisual.objectPosition ? { objectPosition: ABOUT_IMAGES.storyVisual.objectPosition } : undefined}
                    className="story-campus-img"
                    loading="lazy"
                  />
                  <div className="story-image-badge">
                    <span className="badge-tag">{about.storyBadgeTag}</span>
                    <span className="badge-title">{about.storyBadgeTitle}</span>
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
      )}

      {/* 3. Meet Our Founders Section (Compact Redesign) */}
      {on('about.founders') && (
      <section id="founders" className="about-founders-section" aria-label="Meet Our Founders">
        <div className="container">
          <div className="founders-header">
            <PillBadge text="Leadership & Vision" className="founders-pill" />
            <h2 className="founders-heading">Meet Our Founders</h2>
            <p className="founders-subtitle">{about.foundersSubtitle}</p>
          </div>

          <div className="founders-grid">
            {about.founders.map((person, i) => (
              <PersonCard key={i} person={person} kind="founder" />
            ))}
          </div>
        </div>
      </section>
      )}

      {/* 4. Values & Philosophy Section (Why Families Choose Us) */}
      {on('about.values') && (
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
            {about.values.map((value, i) => {
              const Icon = valueIcons[i] || Smile;
              return (
                <div className="value-card" key={i}>
                  <div className="value-icon-box">
                    <Icon size={32} />
                  </div>
                  <h3>{value.title}</h3>
                  <p>{value.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>
      )}
    </div>
  );
}
