import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Trees, SunMedium, Play, CheckCircle } from 'lucide-react';
import PillBadge from '../../components/Shared/PillBadge';
import DoodleUnderline from '../../components/Shared/DoodleUnderline';
import DoodleRays from '../../components/Shared/DoodleRays';
import FloatingLeaves from '../../components/Shared/FloatingLeaves';
import CampusCarousel from '../../components/Campus/CampusCarousel';
import { useSection, useSiteImage, useModules } from '../../content/SiteContentContext';
import './Campus.css';

export default function Campus() {
  const on = useModules(); // developer module switches
  // Text and photos are editable in /admin → Campus and Photos
  const campus = useSection('campus');
  const CAMPUS_IMAGES = {
    topMain: useSiteImage('campus.heroMain'),
    walkway: useSiteImage('campus.card1'),
    classroom: useSiteImage('campus.card2'),
    court: useSiteImage('campus.card3'),
  };
  const featureIcons = [SunMedium, Trees, Play, CheckCircle];
  return (
    <div className="page-campus">
      <FloatingLeaves />

      {/* Main Campus Hero Section */}
      <section className="campus-hero">
        <div className="container campus-container">
          {/* Left Text */}
          <div className="campus-text-col">
            <PillBadge text="Campus" className="campus-pill" />

            <div className="campus-title-wrapper">
              <DoodleRays className="campus-rays" />
              <h1 className="campus-heading">
                More than<br className="br-desktop" />
                {" "}a school.<br />
                A world to<br className="br-desktop" />
                {" "}
                <span className="heading-highlight">
                  explore.
                  <DoodleUnderline className="campus-underline" />
                </span>
              </h1>
            </div>

            <p className="campus-description">{campus.lead}</p>

            {on('campus.carousel') && (
            <a href="#campus-gallery" className="btn-primary-green">
              <span>Explore Campus Gallery</span>
              <span className="btn-arrow-circle">
                <ArrowRight size={17} />
              </span>
            </a>
            )}
          </div>

          {/* Right Collage matching reference */}
          <div className="campus-collage-col">
            <div className="campus-collage-wrapper">
              {/* Top Main Campus Card */}
              <div className="campus-top-card">
                <img
                  src={CAMPUS_IMAGES.topMain.src}
                  alt={CAMPUS_IMAGES.topMain.alt}
                  style={CAMPUS_IMAGES.topMain.objectPosition ? { objectPosition: CAMPUS_IMAGES.topMain.objectPosition } : undefined}
                  className="campus-top-img"
                  loading="eager"
                />
              </div>

              {/* Bottom 3 Cards */}
              <div className="campus-bottom-cards">
                <div className="sub-card">
                  <img
                    src={CAMPUS_IMAGES.walkway.src}
                    alt={CAMPUS_IMAGES.walkway.alt}
                    style={CAMPUS_IMAGES.walkway.objectPosition ? { objectPosition: CAMPUS_IMAGES.walkway.objectPosition } : undefined}
                    className="sub-card-img"
                    loading="lazy"
                  />
                  <div className="sub-card-caption">{campus.cardCaptions[0]}</div>
                </div>
                <div className="sub-card">
                  <img
                    src={CAMPUS_IMAGES.classroom.src}
                    alt={CAMPUS_IMAGES.classroom.alt}
                    style={CAMPUS_IMAGES.classroom.objectPosition ? { objectPosition: CAMPUS_IMAGES.classroom.objectPosition } : undefined}
                    className="sub-card-img"
                    loading="lazy"
                  />
                  <div className="sub-card-caption">{campus.cardCaptions[1]}</div>
                </div>
                <div className="sub-card">
                  <img
                    src={CAMPUS_IMAGES.court.src}
                    alt={CAMPUS_IMAGES.court.alt}
                    style={CAMPUS_IMAGES.court.objectPosition ? { objectPosition: CAMPUS_IMAGES.court.objectPosition } : undefined}
                    className="sub-card-img sub-card-court-img"
                    loading="lazy"
                  />
                  <div className="sub-card-caption">{campus.cardCaptions[2]}</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Interactive Campus Photo Showcase (3D Rotating Coverflow) */}
      {on('campus.carousel') && (
      <section id="campus-gallery" className="campus-showcase-section">
        <div className="container">
          <div className="showcase-header">
            <PillBadge text="Photo Showcase" className="showcase-pill" />
            <h2 className="showcase-title">A World of Wonder & Play</h2>
            <p className="showcase-subtitle">
              Authentic glimpses of our sun-filled classrooms, green outdoor arena, and child-safe campus.
            </p>
          </div>

          <CampusCarousel intervalMs={2000} />
        </div>
      </section>
      )}

      {/* Highlights Grid */}
      {on('campus.features') && (
      <section className="campus-facilities">
        <div className="container">
          <div className="facilities-header">
            <h2 className="facilities-title">Campus Features & Safety</h2>
            <p className="facilities-subtitle">
              Every corner is crafted for children's safety, comfort, and boundless imagination.
            </p>
          </div>

          <div className="facilities-grid">
            {campus.features.map((item, i) => {
              const Icon = featureIcons[i] || CheckCircle;
              return (
                <div className="facility-item" key={i}>
                  <div className="facility-icon">
                    <Icon size={28} />
                  </div>
                  <div className="facility-info">
                    <h3>{item.title}</h3>
                    <p>{item.description}</p>
                  </div>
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
