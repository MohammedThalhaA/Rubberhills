import React, { useState, useEffect } from 'react';
import { useLocation, Link } from 'react-router-dom';
import {
  Heart,
  BookOpen,
  Sprout,
  ArrowRight,
  User,
  Phone,
  GraduationCap,
  MessageSquare,
  CheckCircle,
  AlertCircle,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import DoodleUnderline from '../../components/Shared/DoodleUnderline';
import DoodleRays from '../../components/Shared/DoodleRays';
import FloatingLeaves from '../../components/Shared/FloatingLeaves';
import { useSchoolInfo, useSection } from '../../content/SiteContentContext';
import './Contact.css';

// "3–4 years" → "3–4 Years" (matches the original option labels)
const ageLabel = (age) => String(age || '').replace(/\byears?\b/i, (w) => w[0].toUpperCase() + w.slice(1));

function resolveClassParam(raw) {
  if (!raw) return null;
  const lower = String(raw).toLowerCase().trim();
  if (lower.includes('creche')) return 'Creche';
  if (lower.includes('lower') || lower === 'lkg') return 'LKG';
  if (lower.includes('upper') || lower === 'ukg') return 'UKG';
  if (lower.includes('nursery')) return 'Nursery';
  return null;
}

export default function Contact() {
  const SCHOOL_INFO = useSchoolInfo();
  const classesContent = useSection('classes');
  const location = useLocation();

  const getInitialClass = () => {
    const params = new URLSearchParams(location.search);
    const paramClass = location.state?.interestedClass || params.get('class');
    return resolveClassParam(paramClass) || 'Nursery';
  };

  const [formData, setFormData] = useState({
    parentVisitorName: '',
    childName: '',
    contactNumber: '',
    interestedClass: getInitialClass(),
    message: '',
    privacyConsent: false,
    website: '', // Honeypot field (must stay empty)
  });

  const [mountTime] = useState(() => Date.now());

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const paramClass = location.state?.interestedClass || params.get('class');
    const resolved = resolveClassParam(paramClass);
    if (resolved) {
      setFormData((prev) => ({
        ...prev,
        interestedClass: resolved,
      }));
    }
  }, [location.search, location.state]);

  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
    if (errorMessage) setErrorMessage('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccess(false);

    // Client-side validations
    const parent = formData.parentVisitorName.trim();
    if (!parent || parent.length < 2) {
      setErrorMessage('Please enter Parent / Visitor Name (at least 2 characters).');
      return;
    }
    if (parent.length > 100) {
      setErrorMessage('Parent / Visitor Name cannot exceed 100 characters.');
      return;
    }

    const child = formData.childName.trim();
    if (!child || child.length < 2) {
      setErrorMessage("Please enter Child's Name (at least 2 characters).");
      return;
    }
    if (child.length > 100) {
      setErrorMessage("Child's Name cannot exceed 100 characters.");
      return;
    }

    const digitsOnly = formData.contactNumber.replace(/\D/g, '');
    if (!formData.contactNumber.trim() || digitsOnly.length < 10 || digitsOnly.length > 15) {
      setErrorMessage('Please enter a valid Phone Number (10 to 15 digits).');
      return;
    }

    if (formData.message && formData.message.length > 1000) {
      setErrorMessage('Message cannot exceed 1000 characters.');
      return;
    }

    if (!formData.privacyConsent) {
      setErrorMessage('Please confirm your consent to the Privacy Policy to submit an enquiry.');
      return;
    }

    setLoading(true);

    try {
      const response = await fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          access_key: '2b841c1d-172d-4d8d-96d6-bc7070adf43c',
          subject: `New Admission Enquiry: ${parent} (Child: ${child} - ${formData.interestedClass})`,
          from_name: 'Rubber Hills Kindergarten',
          'Parent / Visitor Name': parent,
          'Child Name': child,
          'Contact Number': formData.contactNumber.trim(),
          'Interested Program': formData.interestedClass,
          'Message / Notes': formData.message.trim() || '(No additional notes)',
        }),
      });

      const result = await response.json();

      if (response.ok && result.success) {
        setSuccess(true);
        setFormData({
          parentVisitorName: '',
          childName: '',
          contactNumber: '',
          interestedClass: 'Nursery',
          message: '',
          privacyConsent: false,
          website: '',
        });
      } else {
        setErrorMessage(
          result.error ||
          result.message ||
          `Failed to deliver enquiry. Please contact the school directly at ${SCHOOL_INFO.email}.`
        );
      }
    } catch (err) {
      console.error('Submission Error:', err);
      setErrorMessage(
        `Unable to connect to the email service. Please contact us directly at ${SCHOOL_INFO.email}.`
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page-contact">
      <FloatingLeaves />

      <section className="contact-hero">
        <div className="container contact-container">
          {/* Left Column: Heading & Badges */}
          <div className="contact-left-col">
            <h1 className="contact-heading">
              Big dreams<br className="br-desktop" />
              {" "}begin with <Heart size={34} className="heading-heart-icon" /><br />
              <span className="heading-highlight">
                little steps.
                <DoodleUnderline className="contact-underline" />
              </span>
            </h1>

            <p className="contact-lead">
              Give your child a joyful beginning in a nurturing environment filled with learning,
              friendship and discovery.
            </p>

            {/* 3 Highlights */}
            <div className="contact-highlights-list">
              <div className="highlight-pill">
                <div className="highlight-icon-circle">
                  <Heart size={20} />
                </div>
                <span>Caring Environment</span>
              </div>

              <div className="highlight-pill">
                <div className="highlight-icon-circle">
                  <BookOpen size={20} />
                </div>
                <span>Play-Based Learning</span>
              </div>

              <div className="highlight-pill">
                <div className="highlight-icon-circle">
                  <Sprout size={20} />
                </div>
                <span>Holistic Development</span>
              </div>
            </div>

            <div className="contact-cta-wrap">
              <a href="#admission-form" className="btn-primary-green">
                <span>Enquire About Admissions</span>
                <span className="btn-arrow-circle">
                  <ArrowRight size={17} />
                </span>
              </a>
            </div>
          </div>

          {/* Right Column: Enquiry Form */}
          <div className="contact-right-col" id="admission-form">
            {/* Form Container */}
            <div className="admission-form-wrapper">
              {/* Peeking Boy Mascot (Left) */}
              <div className="form-peeking-mascot mascot-boy" aria-hidden="true">
                <img
                  src="/svgs/boy-transparent.png"
                  alt="Cheerful student peeking over admission form left"
                  className="peeking-mascot-img"
                  loading="lazy"
                  width="175"
                  height="175"
                />
              </div>

              {/* Peeking Girl Mascot (Right) */}
              <div className="form-peeking-mascot mascot-girl" aria-hidden="true">
                <img
                  src="/svgs/girl-transparent.png"
                  alt="Cheerful student peeking over admission form right"
                  className="peeking-mascot-img"
                  loading="lazy"
                  width="175"
                  height="175"
                />
              </div>

              {/* Green Floating Header Pill */}
              <div className="form-header-badge">
                <DoodleRays flip style={{ width: '22px', height: '18px' }} />
                <span>Admission Enquiry</span>
                <DoodleRays style={{ width: '22px', height: '18px' }} />
              </div>

              {/* Status Notifications */}
              {success && (
                <div className="alert-box alert-success" role="alert">
                  <CheckCircle size={22} className="alert-icon" />
                  <div>
                    <strong>Thank you!</strong> Your enquiry has been sent to Rubber Hills
                    Kindergarten. Our team will contact you promptly.
                  </div>
                </div>
              )}

              {errorMessage && (
                <div className="alert-box alert-error" role="alert">
                  <AlertCircle size={22} className="alert-icon" />
                  <div>{errorMessage}</div>
                </div>
              )}

              <form onSubmit={handleSubmit} className="admission-form" noValidate>
                {/* Anti-spam Honeypot Field (Hidden from real users) */}
                <div className="rh-hp-wrap" aria-hidden="true">
                  <label htmlFor="website">Leave this field blank</label>
                  <input
                    type="text"
                    id="website"
                    name="website"
                    value={formData.website}
                    onChange={handleChange}
                    tabIndex={-1}
                    autoComplete="off"
                  />
                </div>

                <div className="form-grid-2col">
                  {/* Parent Name */}
                  <div className="form-field">
                    <label htmlFor="parentVisitorName" className="field-label">
                      Parent / Visitor Name*
                    </label>
                    <div className="input-wrap">
                      <User size={18} className="input-icon" />
                      <input
                        type="text"
                        id="parentVisitorName"
                        name="parentVisitorName"
                        value={formData.parentVisitorName}
                        onChange={handleChange}
                        placeholder="Parent Name*"
                        required
                        disabled={loading}
                        maxLength={100}
                      />
                    </div>
                  </div>

                  {/* Child Name */}
                  <div className="form-field">
                    <label htmlFor="childName" className="field-label">
                      Child's Name*
                    </label>
                    <div className="input-wrap">
                      <User size={18} className="input-icon" />
                      <input
                        type="text"
                        id="childName"
                        name="childName"
                        value={formData.childName}
                        onChange={handleChange}
                        placeholder="Child Name*"
                        required
                        disabled={loading}
                        maxLength={100}
                      />
                    </div>
                  </div>
                </div>

                <div className="form-grid-2col">
                  {/* Phone Number */}
                  <div className="form-field">
                    <label htmlFor="contactNumber" className="field-label">
                      Phone Number*
                    </label>
                    <div className="input-wrap">
                      <Phone size={18} className="input-icon" />
                      <input
                        type="tel"
                        id="contactNumber"
                        name="contactNumber"
                        value={formData.contactNumber}
                        onChange={handleChange}
                        placeholder="Phone Number*"
                        required
                        disabled={loading}
                        maxLength={15}
                      />
                    </div>
                  </div>

                  {/* Interested Class (2–3 Years for Creche confirmed) */}
                  <div className="form-field">
                    <label htmlFor="interestedClass" className="field-label">
                      Interested Class
                    </label>
                    <div className="input-wrap">
                      <GraduationCap size={18} className="input-icon" />
                      <select
                        id="interestedClass"
                        name="interestedClass"
                        value={formData.interestedClass}
                        onChange={handleChange}
                        disabled={loading}
                      >
                        <option value="Nursery">Nursery ({ageLabel(classesContent.nursery.age)})</option>
                        <option value="LKG">LKG ({ageLabel(classesContent.lkg.age)})</option>
                        <option value="UKG">UKG ({ageLabel(classesContent.ukg.age)})</option>
                        <option value="Creche">Creche ({ageLabel(classesContent.creche.age)})</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* Message */}
                <div className="form-field">
                  <label htmlFor="message" className="field-label">
                    Message
                  </label>
                  <div className="input-wrap textarea-wrap">
                    <MessageSquare size={18} className="input-icon textarea-icon" />
                    <textarea
                      id="message"
                      name="message"
                      rows="3"
                      value={formData.message}
                      onChange={handleChange}
                      placeholder="Message (optional notes or questions)"
                      disabled={loading}
                      maxLength={1000}
                    ></textarea>
                  </div>
                </div>

                {/* Child Data Privacy Consent Checkbox */}
                <div className="form-consent-row">
                  <label className="consent-checkbox-label">
                    <input
                      type="checkbox"
                      id="privacyConsent"
                      name="privacyConsent"
                      checked={formData.privacyConsent}
                      onChange={handleChange}
                      disabled={loading}
                      className="consent-checkbox-input"
                      required
                    />
                    <span className="consent-text">
                      I consent to Rubber Hills Kindergarten collecting this information to contact me regarding admission. View our{' '}
                      <Link to="/privacy" target="_blank" rel="noopener noreferrer" className="consent-link">
                        Privacy Policy
                      </Link>
                      .*
                    </span>
                  </label>
                </div>

                {/* Submit Button */}
                <button
                  type="submit"
                  className="btn-submit-enquiry"
                  disabled={loading}
                >
                  {loading ? (
                    <>
                      <Loader2 size={20} className="spinner" />
                      <span>Submitting Enquiry...</span>
                    </>
                  ) : (
                    <>
                      <span>Submit Enquiry</span>
                      <ArrowRight size={18} />
                    </>
                  )}
                </button>
              </form>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
