import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Image as ImageIcon,
  Users,
  FileText,
  Building2,
  Shield,
  Save,
  Upload,
  Trash2,
  Plus,
  RotateCcw,
  LogOut,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Lock,
} from 'lucide-react';
import {
  useSiteContent,
  IMAGE_SLOT_DEFINITIONS,
  DEFAULT_SITE_CONTENT,
} from '../../context/SiteContentContext';
import { ORIGINAL_IMAGES } from '../../config/images';
import './Admin.css';

const TOKEN_STORAGE_KEY = 'rh_admin_token';
const LOCAL_CMS_KEY = 'rh_local_cms_content';
const LOCAL_PWD_KEY = 'rh_local_admin_pwd';
const isLocalHost =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function Admin() {
  const { content, setContent, refreshContent } = useSiteContent();

  const [token, setToken] = useState(() => sessionStorage.getItem(TOKEN_STORAGE_KEY) || '');
  const [localMode, setLocalMode] = useState(() => sessionStorage.getItem(TOKEN_STORAGE_KEY) === 'local-dev-token');
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);

  const [passwordInput, setPasswordInput] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);

  const [activeTab, setActiveTab] = useState('images');
  const [draft, setDraft] = useState(content);
  const [saving, setSaving] = useState(false);
  const [uploadingKey, setUploadingKey] = useState('');
  const [statusBanner, setStatusBanner] = useState({ type: '', text: '' });

  // Password change form state
  const [pwdForm, setPwdForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });

  // Sync draft when remote content loads
  useEffect(() => {
    setDraft(content);
  }, [content]);

  // Verify existing session token
  useEffect(() => {
    let active = true;
    async function verify() {
      if (!token) {
        if (active) {
          setIsAuthenticated(false);
          setCheckingAuth(false);
        }
        return;
      }
      if (token === 'local-dev-token' && isLocalHost) {
        if (active) {
          setLocalMode(true);
          setIsAuthenticated(true);
          setCheckingAuth(false);
        }
        return;
      }
      try {
        const res = await fetch('/api/admin?action=verify', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        if (active) {
          if (res.ok && data.success) {
            setIsAuthenticated(true);
          } else {
            sessionStorage.removeItem(TOKEN_STORAGE_KEY);
            setToken('');
            setIsAuthenticated(false);
          }
        }
      } catch {
        if (active) setIsAuthenticated(false);
      } finally {
        if (active) setCheckingAuth(false);
      }
    }
    verify();
    return () => {
      active = false;
    };
  }, [token]);

  const showNotice = (type, text) => {
    setStatusBanner({ type, text });
    setTimeout(() => {
      setStatusBanner((prev) => (prev.text === text ? { type: '', text: '' } : prev));
    }, 5000);
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    setLoginLoading(true);
    try {
      const res = await fetch('/api/admin?action=login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passwordInput }),
      });
      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('application/json')) {
        if (isLocalHost) {
          const expectedPwd = localStorage.getItem(LOCAL_PWD_KEY) || 'RubberHills@2026';
          if (passwordInput === expectedPwd) {
            sessionStorage.setItem(TOKEN_STORAGE_KEY, 'local-dev-token');
            setToken('local-dev-token');
            setLocalMode(true);
            setIsAuthenticated(true);
            setPasswordInput('');
            return;
          }
          setLoginError('Incorrect admin password.');
          return;
        }
        setLoginError('Admin API (/api/admin) is only active on the live PHP server.');
        return;
      }
      const data = await res.json();
      if (res.ok && data.success && data.token) {
        sessionStorage.setItem(TOKEN_STORAGE_KEY, data.token);
        setToken(data.token);
        setIsAuthenticated(true);
        setPasswordInput('');
      } else {
        setLoginError(data.error || 'Incorrect password.');
      }
    } catch {
      setLoginError('Unable to reach /api/admin. Make sure you are on the live server.');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = () => {
    sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken('');
    setIsAuthenticated(false);
  };

  const saveAllChanges = async (nextDraft = draft) => {
    setSaving(true);
    if (localMode) {
      try {
        localStorage.setItem(LOCAL_CMS_KEY, JSON.stringify(nextDraft));
        setContent(nextDraft);
        showNotice('success', 'Saved locally! Navigate to any page to preview your changes.');
      } catch {
        showNotice('error', 'Browser storage limit exceeded (try smaller images for local test).');
      } finally {
        setSaving(false);
      }
      return;
    }
    try {
      const res = await fetch('/api/admin?action=save_content', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ content: nextDraft }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setContent(nextDraft);
        await refreshContent();
        showNotice('success', 'All changes saved and published live!');
      } else {
        showNotice('error', data.error || 'Failed to save changes.');
      }
    } catch {
      showNotice('error', 'Network error while saving changes.');
    } finally {
      setSaving(false);
    }
  };

  const uploadImageFile = async (file, slotName, onSuccess) => {
    if (!file) return;
    setUploadingKey(slotName);
    if (localMode) {
      try {
        const dataUrl = await readFileAsDataUrl(file);
        onSuccess(dataUrl);
        showNotice('success', 'Image loaded locally! Click "Save & Publish" to apply.');
      } catch {
        showNotice('error', 'Failed to read image file.');
      } finally {
        setUploadingKey('');
      }
      return;
    }
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('slot', slotName);

      const res = await fetch('/api/admin?action=upload_image', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: fd,
      });
      const data = await res.json();
      if (res.ok && data.success && data.url) {
        onSuccess(data.url);
        showNotice('success', 'Image uploaded! Click "Save & Publish" to apply.');
      } else {
        showNotice('error', data.error || 'Image upload failed.');
      }
    } catch {
      showNotice('error', 'Network error uploading image.');
    } finally {
      setUploadingKey('');
    }
  };

  const handleBrochureUpload = async (file) => {
    if (!file) return;
    setUploadingKey('brochure');
    if (localMode) {
      try {
        const dataUrl = await readFileAsDataUrl(file);
        const next = {
          ...draft,
          brochure: { ...draft.brochure, enabled: true, url: dataUrl },
        };
        setDraft(next);
        await saveAllChanges(next);
      } catch {
        showNotice('error', 'Failed to read PDF file.');
      } finally {
        setUploadingKey('');
      }
      return;
    }
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/admin?action=upload_brochure', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: fd,
      });
      const data = await res.json();
      if (res.ok && data.success && data.url) {
        const next = {
          ...draft,
          brochure: {
            ...draft.brochure,
            enabled: true,
            url: data.url,
          },
        };
        setDraft(next);
        await saveAllChanges(next);
      } else {
        showNotice('error', data.error || 'PDF upload failed.');
      }
    } catch {
      showNotice('error', 'Network error uploading brochure.');
    } finally {
      setUploadingKey('');
    }
  };

  const handleRemoveBrochure = async () => {
    const next = {
      ...draft,
      brochure: {
        ...draft.brochure,
        enabled: false,
        url: '',
      },
    };
    setDraft(next);
    await saveAllChanges(next);
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (pwdForm.newPassword !== pwdForm.confirmPassword) {
      showNotice('error', 'New passwords do not match.');
      return;
    }
    try {
      const res = await fetch('/api/admin?action=change_password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          currentPassword: pwdForm.currentPassword,
          newPassword: pwdForm.newPassword,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        if (data.token) {
          sessionStorage.setItem(TOKEN_STORAGE_KEY, data.token);
          setToken(data.token);
        }
        setPwdForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
        showNotice('success', 'Admin password updated successfully!');
      } else {
        showNotice('error', data.error || 'Unable to update password.');
      }
    } catch {
      showNotice('error', 'Network error updating password.');
    }
  };

  if (checkingAuth) {
    return (
      <div className="admin-login-shell">
        <Loader2 size={32} className="spinner-rotate" color="#064B25" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="admin-login-shell">
        <div className="admin-login-card">
          <div className="admin-brand-header">
            <img src="/favicon.png" alt="Rubber Hills Logo" className="admin-brand-logo" />
            <div>
              <h1>Rubber Hills Admin</h1>
              <p>Sign in to manage website content</p>
            </div>
          </div>

          {loginError && (
            <div className="admin-alert admin-alert-error">
              <AlertCircle size={18} />
              <span>{loginError}</span>
            </div>
          )}

          <form onSubmit={handleLogin}>
            <div className="admin-field">
              <label htmlFor="admin-password">Admin Password</label>
              <input
                id="admin-password"
                type="password"
                className="admin-input"
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="Enter admin password"
                required
                autoFocus
              />
            </div>

            <button
              type="submit"
              className="admin-btn admin-btn-primary"
              style={{ width: '100%', justifyContent: 'center', padding: '12px 18px' }}
              disabled={loginLoading}
            >
              {loginLoading ? <Loader2 size={18} className="spinner-rotate" /> : <Lock size={17} />}
              <span>{loginLoading ? 'Signing in...' : 'Sign In to Admin'}</span>
            </button>
          </form>

          <div style={{ marginTop: '18px', textAlign: 'center' }}>
            <Link to="/" style={{ fontSize: '0.88rem', fontWeight: 700, color: '#064B25' }}>
              ← Back to Website
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-shell">
      {/* Top Bar */}
      <header className="admin-topbar">
        <div className="admin-topbar-left">
          <img src="/favicon.png" alt="Logo" className="admin-topbar-logo" />
          <div>
            <h1 className="admin-topbar-title">Rubber Hills CMS Admin</h1>
            <p className="admin-topbar-sub">Manage images, teachers, brochure & school info</p>
          </div>
        </div>

        <div className="admin-topbar-actions">
          <Link to="/" className="admin-btn admin-btn-ghost-light">
            <ExternalLink size={16} />
            <span>View Live Site</span>
          </Link>

          <button
            type="button"
            className="admin-btn admin-btn-yellow"
            onClick={() => saveAllChanges(draft)}
            disabled={saving}
          >
            {saving ? <Loader2 size={16} className="spinner-rotate" /> : <Save size={16} />}
            <span>{saving ? 'Saving...' : 'Save & Publish'}</span>
          </button>

          <button type="button" className="admin-btn admin-btn-ghost-light" onClick={handleLogout}>
            <LogOut size={16} />
            <span>Logout</span>
          </button>
        </div>
      </header>

      <main className="admin-main">
        {localMode && (
          <div className="admin-alert admin-alert-info">
            <AlertCircle size={18} />
            <span>
              <strong>Local Test Mode:</strong> Changes are saved in your browser so you can test every page on localhost. On the live server, changes save permanently to PHP.
            </span>
          </div>
        )}
        {statusBanner.text && (
          <div className={`admin-alert admin-alert-${statusBanner.type}`}>
            {statusBanner.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
            <span>{statusBanner.text}</span>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="admin-tabs" role="tablist">
          <button
            type="button"
            className={`admin-tab ${activeTab === 'images' ? 'active' : ''}`}
            onClick={() => setActiveTab('images')}
          >
            <ImageIcon size={17} />
            <span>Images & Gallery</span>
          </button>

          <button
            type="button"
            className={`admin-tab ${activeTab === 'teachers' ? 'active' : ''}`}
            onClick={() => setActiveTab('teachers')}
          >
            <Users size={17} />
            <span>Teachers ({draft.teachers?.length || 0})</span>
          </button>

          <button
            type="button"
            className={`admin-tab ${activeTab === 'brochure' ? 'active' : ''}`}
            onClick={() => setActiveTab('brochure')}
          >
            <FileText size={17} />
            <span>Brochure PDF</span>
          </button>

          <button
            type="button"
            className={`admin-tab ${activeTab === 'school' ? 'active' : ''}`}
            onClick={() => setActiveTab('school')}
          >
            <Building2 size={17} />
            <span>School Info & Founders</span>
          </button>

          <button
            type="button"
            className={`admin-tab ${activeTab === 'security' ? 'active' : ''}`}
            onClick={() => setActiveTab('security')}
          >
            <Shield size={17} />
            <span>Security</span>
          </button>
        </div>

        {/* ============================================================ */}
        {/* TAB 1: IMAGES & GALLERY                                      */}
        {/* ============================================================ */}
        {activeTab === 'images' && (
          <>
            <div className="admin-card">
              <div className="admin-card-header">
                <div>
                  <h2>Website Image Slots</h2>
                  <p className="admin-card-desc">
                    Upload a new photo or edit title/alt text for any section across Home, About, Campus, Activities, Classes, and Plans & Events.
                  </p>
                </div>
              </div>

              <div className="admin-grid-3">
                {IMAGE_SLOT_DEFINITIONS.map((slot) => {
                  const current = draft.images?.[slot.key] || ORIGINAL_IMAGES[slot.key] || {};
                  const defaultImg = ORIGINAL_IMAGES[slot.key] || {};
                  const isBusy = uploadingKey === slot.key;

                  return (
                    <div key={slot.key} className="admin-image-card">
                      <div className="admin-image-preview">
                        <img src={current.src || defaultImg.src} alt={current.alt || slot.label} />
                        <span className="admin-image-page-tag">{slot.page}</span>
                      </div>
                      <div className="admin-image-body">
                        <h3 className="admin-image-title">{slot.label}</h3>

                        <div className="admin-field" style={{ marginBottom: 6 }}>
                          <label>Title</label>
                          <input
                            type="text"
                            className="admin-input"
                            value={current.title || ''}
                            onChange={(e) =>
                              setDraft((prev) => ({
                                ...prev,
                                images: {
                                  ...prev.images,
                                  [slot.key]: { ...current, title: e.target.value },
                                },
                              }))
                            }
                          />
                        </div>

                        <div className="admin-field" style={{ marginBottom: 8 }}>
                          <label>Alt Description</label>
                          <input
                            type="text"
                            className="admin-input"
                            value={current.alt || ''}
                            onChange={(e) =>
                              setDraft((prev) => ({
                                ...prev,
                                images: {
                                  ...prev.images,
                                  [slot.key]: { ...current, alt: e.target.value },
                                },
                              }))
                            }
                          />
                        </div>

                        <div className="admin-image-actions">
                          <label className="admin-btn admin-btn-primary" style={{ flex: 1, justifyContent: 'center' }}>
                            {isBusy ? <Loader2 size={15} className="spinner-rotate" /> : <Upload size={15} />}
                            <span>{isBusy ? 'Uploading...' : 'Upload'}</span>
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              style={{ display: 'none' }}
                              disabled={isBusy}
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                uploadImageFile(f, slot.key, (url) => {
                                  setDraft((prev) => ({
                                    ...prev,
                                    images: {
                                      ...prev.images,
                                      [slot.key]: { ...current, src: url },
                                    },
                                  }));
                                });
                                e.target.value = '';
                              }}
                            />
                          </label>

                          <button
                            type="button"
                            className="admin-btn admin-btn-outline"
                            title="Reset to default image"
                            onClick={() =>
                              setDraft((prev) => ({
                                ...prev,
                                images: {
                                  ...prev.images,
                                  [slot.key]: {
                                    src: defaultImg.src,
                                    alt: defaultImg.alt,
                                    title: defaultImg.title,
                                  },
                                },
                              }))
                            }
                          >
                            <RotateCcw size={15} />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Extra Custom Gallery Photos for Campus Carousel */}
            <div className="admin-card">
              <div className="admin-card-header">
                <div>
                  <h2>Extra Campus Gallery Slides</h2>
                  <p className="admin-card-desc">
                    Add additional photos to appear in the Campus page carousel.
                  </p>
                </div>
                <button
                  type="button"
                  className="admin-btn admin-btn-primary"
                  onClick={() =>
                    setDraft((prev) => ({
                      ...prev,
                      extraGalleryImages: [
                        ...(prev.extraGalleryImages || []),
                        {
                          id: `gallery-${Date.now()}`,
                          src: ORIGINAL_IMAGES.campusBuilding.src,
                          title: 'New Campus Photo',
                          subtitle: 'Rubber Hills Kindergarten',
                          alt: 'Rubber Hills Kindergarten campus photo',
                        },
                      ],
                    }))
                  }
                >
                  <Plus size={16} />
                  <span>Add Gallery Photo</span>
                </button>
              </div>

              {(draft.extraGalleryImages || []).length === 0 ? (
                <p style={{ color: '#4B6354', fontSize: '0.92rem' }}>
                  No extra gallery slides added yet. Click &ldquo;Add Gallery Photo&rdquo; to add one.
                </p>
              ) : (
                <div className="admin-grid-3">
                  {(draft.extraGalleryImages || []).map((item, idx) => (
                    <div key={item.id || idx} className="admin-image-card">
                      <div className="admin-image-preview">
                        <img src={item.src} alt={item.alt || item.title} />
                      </div>
                      <div className="admin-image-body">
                        <div className="admin-field" style={{ marginBottom: 6 }}>
                          <label>Slide Title</label>
                          <input
                            type="text"
                            className="admin-input"
                            value={item.title || ''}
                            onChange={(e) => {
                              const next = [...(draft.extraGalleryImages || [])];
                              next[idx] = { ...item, title: e.target.value };
                              setDraft({ ...draft, extraGalleryImages: next });
                            }}
                          />
                        </div>
                        <div className="admin-field" style={{ marginBottom: 8 }}>
                          <label>Subtitle</label>
                          <input
                            type="text"
                            className="admin-input"
                            value={item.subtitle || ''}
                            onChange={(e) => {
                              const next = [...(draft.extraGalleryImages || [])];
                              next[idx] = { ...item, subtitle: e.target.value };
                              setDraft({ ...draft, extraGalleryImages: next });
                            }}
                          />
                        </div>
                        <div className="admin-image-actions">
                          <label className="admin-btn admin-btn-primary" style={{ flex: 1, justifyContent: 'center' }}>
                            <Upload size={15} />
                            <span>Upload</span>
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              style={{ display: 'none' }}
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                uploadImageFile(f, `gallery-${idx}`, (url) => {
                                  const next = [...(draft.extraGalleryImages || [])];
                                  next[idx] = { ...item, src: url };
                                  setDraft({ ...draft, extraGalleryImages: next });
                                });
                                e.target.value = '';
                              }}
                            />
                          </label>
                          <button
                            type="button"
                            className="admin-btn admin-btn-danger"
                            onClick={() => {
                              const next = (draft.extraGalleryImages || []).filter((_, i) => i !== idx);
                              setDraft({ ...draft, extraGalleryImages: next });
                            }}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}

        {/* ============================================================ */}
        {/* TAB 2: TEACHERS (CLASSES PAGE)                               */}
        {/* ============================================================ */}
        {activeTab === 'teachers' && (
          <div className="admin-card">
            <div className="admin-card-header">
              <div>
                <h2>Teachers on Classes Page</h2>
                <p className="admin-card-desc">
                  Teachers added here appear in the &ldquo;Meet Our Teachers&rdquo; section on the Classes page (matching the Founders card style). When empty, nothing is shown and zero extra space is left on the Classes page.
                </p>
              </div>
              <button
                type="button"
                className="admin-btn admin-btn-primary"
                onClick={() =>
                  setDraft((prev) => ({
                    ...prev,
                    teachers: [
                      ...(prev.teachers || []),
                      {
                        id: `teacher-${Date.now()}`,
                        name: '',
                        position: '',
                        description: '',
                        photoUrl: '',
                      },
                    ],
                  }))
                }
              >
                <Plus size={16} />
                <span>Add Teacher</span>
              </button>
            </div>

            {(draft.teachers || []).length === 0 ? (
              <div className="admin-alert admin-alert-info">
                <AlertCircle size={18} />
                <span>
                  No teachers added yet — the Teachers section is currently hidden on the Classes page. Click &ldquo;Add Teacher&rdquo; to add your first teacher.
                </span>
              </div>
            ) : (
              (draft.teachers || []).map((teacher, idx) => (
                <div key={teacher.id || idx} className="admin-list-item">
                  <div className="admin-grid-2">
                    <div className="admin-field">
                      <label>Teacher Name*</label>
                      <input
                        type="text"
                        className="admin-input"
                        placeholder="e.g. Anitha Kumari"
                        value={teacher.name || ''}
                        onChange={(e) => {
                          const next = [...draft.teachers];
                          next[idx] = { ...teacher, name: e.target.value };
                          setDraft({ ...draft, teachers: next });
                        }}
                      />
                    </div>
                    <div className="admin-field">
                      <label>Position / Role*</label>
                      <input
                        type="text"
                        className="admin-input"
                        placeholder="e.g. Nursery Class Teacher"
                        value={teacher.position || ''}
                        onChange={(e) => {
                          const next = [...draft.teachers];
                          next[idx] = { ...teacher, position: e.target.value };
                          setDraft({ ...draft, teachers: next });
                        }}
                      />
                    </div>
                  </div>

                  <div className="admin-field">
                    <label>Short Bio / Description (optional)</label>
                    <textarea
                      rows={2}
                      className="admin-textarea"
                      placeholder="e.g. 8 years of Montessori & early childhood experience."
                      value={teacher.description || ''}
                      onChange={(e) => {
                        const next = [...draft.teachers];
                        next[idx] = { ...teacher, description: e.target.value };
                        setDraft({ ...draft, teachers: next });
                      }}
                    />
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      {teacher.photoUrl && (
                        <img
                          src={teacher.photoUrl}
                          alt={teacher.name}
                          style={{ width: 44, height: 44, borderRadius: '50%', objectFit: 'cover', border: '2px solid #D5E4C4' }}
                        />
                      )}
                      <label className="admin-btn admin-btn-outline">
                        <Upload size={15} />
                        <span>{teacher.photoUrl ? 'Change Photo' : 'Upload Photo (Optional)'}</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          style={{ display: 'none' }}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            uploadImageFile(f, `teacher-${idx}`, (url) => {
                              const next = [...draft.teachers];
                              next[idx] = { ...teacher, photoUrl: url };
                              setDraft({ ...draft, teachers: next });
                            });
                            e.target.value = '';
                          }}
                        />
                      </label>
                      {teacher.photoUrl && (
                        <button
                          type="button"
                          className="admin-btn admin-btn-outline"
                          onClick={() => {
                            const next = [...draft.teachers];
                            next[idx] = { ...teacher, photoUrl: '' };
                            setDraft({ ...draft, teachers: next });
                          }}
                        >
                          Remove Photo
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      className="admin-btn admin-btn-danger"
                      onClick={() => {
                        const next = draft.teachers.filter((_, i) => i !== idx);
                        setDraft({ ...draft, teachers: next });
                      }}
                    >
                      <Trash2 size={15} />
                      <span>Remove Teacher</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* ============================================================ */}
        {/* TAB 3: BROCHURE PDF                                          */}
        {/* ============================================================ */}
        {activeTab === 'brochure' && (
          <div className="admin-card">
            <div className="admin-card-header">
              <div>
                <h2>School Brochure (PDF)</h2>
                <p className="admin-card-desc">
                  Upload a new brochure PDF or remove it to hide the Brochure link from the Home page.
                </p>
              </div>
            </div>

            {draft.brochure?.enabled && draft.brochure?.url ? (
              <div className="admin-alert admin-alert-success">
                <CheckCircle2 size={18} />
                <span>
                  Brochure is currently <strong>Active</strong> on the Home page ({draft.brochure.url}).
                </span>
              </div>
            ) : (
              <div className="admin-alert admin-alert-info">
                <AlertCircle size={18} />
                <span>
                  Brochure is currently <strong>Removed / Hidden</strong> from the Home page. Upload a PDF to show it again.
                </span>
              </div>
            )}

            <div className="admin-field" style={{ maxWidth: 420 }}>
              <label>Home Page Button Label</label>
              <input
                type="text"
                className="admin-input"
                value={draft.brochure?.label || 'Brochure'}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    brochure: { ...draft.brochure, label: e.target.value },
                  })
                }
              />
            </div>

            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginTop: '14px' }}>
              <label className="admin-btn admin-btn-primary">
                {uploadingKey === 'brochure' ? <Loader2 size={16} className="spinner-rotate" /> : <Upload size={16} />}
                <span>{uploadingKey === 'brochure' ? 'Uploading PDF...' : 'Upload New Brochure PDF'}</span>
                <input
                  type="file"
                  accept="application/pdf"
                  style={{ display: 'none' }}
                  disabled={uploadingKey === 'brochure'}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    handleBrochureUpload(f);
                    e.target.value = '';
                  }}
                />
              </label>

              {draft.brochure?.enabled && draft.brochure?.url && (
                <>
                  <a
                    href={draft.brochure.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="admin-btn admin-btn-outline"
                  >
                    <ExternalLink size={16} />
                    <span>Preview Current PDF</span>
                  </a>

                  <button type="button" className="admin-btn admin-btn-danger" onClick={handleRemoveBrochure}>
                    <Trash2 size={16} />
                    <span>Remove Brochure</span>
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* TAB 4: SCHOOL INFO, HOME HERO & FOUNDERS                     */}
        {/* ============================================================ */}
        {activeTab === 'school' && (
          <>
            <div className="admin-card">
              <div className="admin-card-header">
                <div>
                  <h2>Home Hero Text</h2>
                  <p className="admin-card-desc">Update the top badge and subtitle on the Home page.</p>
                </div>
              </div>
              <div className="admin-grid-2">
                <div className="admin-field">
                  <label>Hero Eyebrow Badge</label>
                  <input
                    type="text"
                    className="admin-input"
                    value={draft.homeHero?.eyebrow || ''}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        homeHero: { ...draft.homeHero, eyebrow: e.target.value },
                      })
                    }
                  />
                </div>
                <div className="admin-field">
                  <label>Hero Lead Subtitle</label>
                  <input
                    type="text"
                    className="admin-input"
                    value={draft.homeHero?.lead || ''}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        homeHero: { ...draft.homeHero, lead: e.target.value },
                      })
                    }
                  />
                </div>
              </div>
            </div>

            <div className="admin-card">
              <div className="admin-card-header">
                <div>
                  <h2>School Contact & Social Details</h2>
                  <p className="admin-card-desc">Used in the Footer, Contact, and Privacy pages.</p>
                </div>
              </div>
              <div className="admin-grid-2">
                <div className="admin-field">
                  <label>Official Email</label>
                  <input
                    type="email"
                    className="admin-input"
                    value={draft.schoolInfo?.email || ''}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        schoolInfo: { ...draft.schoolInfo, email: e.target.value },
                      })
                    }
                  />
                </div>
                <div className="admin-field">
                  <label>Official Phone Number (Leave blank to hide)</label>
                  <input
                    type="text"
                    className="admin-input"
                    placeholder="+91 98697 16176"
                    value={draft.schoolInfo?.phone || ''}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        schoolInfo: { ...draft.schoolInfo, phone: e.target.value },
                      })
                    }
                  />
                </div>
                <div className="admin-field">
                  <label>Short Address (Footer)</label>
                  <input
                    type="text"
                    className="admin-input"
                    value={draft.schoolInfo?.addressDisplay || ''}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        schoolInfo: { ...draft.schoolInfo, addressDisplay: e.target.value },
                      })
                    }
                  />
                </div>
                <div className="admin-field">
                  <label>Full Campus Address</label>
                  <input
                    type="text"
                    className="admin-input"
                    value={draft.schoolInfo?.addressFull || ''}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        schoolInfo: { ...draft.schoolInfo, addressFull: e.target.value },
                      })
                    }
                  />
                </div>
                <div className="admin-field">
                  <label>Facebook URL</label>
                  <input
                    type="url"
                    className="admin-input"
                    value={draft.schoolInfo?.facebook || ''}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        schoolInfo: { ...draft.schoolInfo, facebook: e.target.value },
                      })
                    }
                  />
                </div>
                <div className="admin-field">
                  <label>Instagram URL</label>
                  <input
                    type="url"
                    className="admin-input"
                    value={draft.schoolInfo?.instagram || ''}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        schoolInfo: { ...draft.schoolInfo, instagram: e.target.value },
                      })
                    }
                  />
                </div>
              </div>
            </div>

            <div className="admin-card">
              <div className="admin-card-header">
                <div>
                  <h2>Founders (About Page)</h2>
                  <p className="admin-card-desc">Edit or add founders shown in &ldquo;Meet Our Founders&rdquo;.</p>
                </div>
                <button
                  type="button"
                  className="admin-btn admin-btn-primary"
                  onClick={() =>
                    setDraft((prev) => ({
                      ...prev,
                      schoolInfo: {
                        ...prev.schoolInfo,
                        founders: [
                          ...(prev.schoolInfo?.founders || []),
                          { id: `founder-${Date.now()}`, name: '', initials: '', role: '', description: '', photoUrl: '' },
                        ],
                      },
                    }))
                  }
                >
                  <Plus size={16} />
                  <span>Add Founder</span>
                </button>
              </div>

              {(draft.schoolInfo?.founders || []).map((founder, idx) => (
                <div key={founder.id || idx} className="admin-list-item">
                  <div className="admin-grid-2">
                    <div className="admin-field">
                      <label>Name</label>
                      <input
                        type="text"
                        className="admin-input"
                        value={founder.name || ''}
                        onChange={(e) => {
                          const next = [...draft.schoolInfo.founders];
                          next[idx] = { ...founder, name: e.target.value };
                          setDraft({ ...draft, schoolInfo: { ...draft.schoolInfo, founders: next } });
                        }}
                      />
                    </div>
                    <div className="admin-field">
                      <label>Role / Title</label>
                      <input
                        type="text"
                        className="admin-input"
                        value={founder.role || ''}
                        onChange={(e) => {
                          const next = [...draft.schoolInfo.founders];
                          next[idx] = { ...founder, role: e.target.value };
                          setDraft({ ...draft, schoolInfo: { ...draft.schoolInfo, founders: next } });
                        }}
                      />
                    </div>
                  </div>
                  <div className="admin-field">
                    <label>Description</label>
                    <textarea
                      rows={2}
                      className="admin-textarea"
                      value={founder.description || ''}
                      onChange={(e) => {
                        const next = [...draft.schoolInfo.founders];
                        next[idx] = { ...founder, description: e.target.value };
                        setDraft({ ...draft, schoolInfo: { ...draft.schoolInfo, founders: next } });
                      }}
                    />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <button
                      type="button"
                      className="admin-btn admin-btn-danger"
                      onClick={() => {
                        const next = draft.schoolInfo.founders.filter((_, i) => i !== idx);
                        setDraft({ ...draft, schoolInfo: { ...draft.schoolInfo, founders: next } });
                      }}
                    >
                      <Trash2 size={15} />
                      <span>Remove</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {/* ============================================================ */}
        {/* TAB 5: SECURITY                                              */}
        {/* ============================================================ */}
        {activeTab === 'security' && (
          <div className="admin-card" style={{ maxWidth: 520 }}>
            <div className="admin-card-header">
              <div>
                <h2>Change Admin Password</h2>
                <p className="admin-card-desc">Update the password used to sign in to /admin.</p>
              </div>
            </div>

            <form onSubmit={handlePasswordChange}>
              <div className="admin-field">
                <label>Current Password</label>
                <input
                  type="password"
                  className="admin-input"
                  value={pwdForm.currentPassword}
                  onChange={(e) => setPwdForm({ ...pwdForm, currentPassword: e.target.value })}
                  required
                />
              </div>
              <div className="admin-field">
                <label>New Password (min 6 characters)</label>
                <input
                  type="password"
                  className="admin-input"
                  value={pwdForm.newPassword}
                  onChange={(e) => setPwdForm({ ...pwdForm, newPassword: e.target.value })}
                  required
                  minLength={6}
                />
              </div>
              <div className="admin-field">
                <label>Confirm New Password</label>
                <input
                  type="password"
                  className="admin-input"
                  value={pwdForm.confirmPassword}
                  onChange={(e) => setPwdForm({ ...pwdForm, confirmPassword: e.target.value })}
                  required
                  minLength={6}
                />
              </div>
              <button type="submit" className="admin-btn admin-btn-primary">
                <Lock size={16} />
                <span>Update Password</span>
              </button>
            </form>

            <hr style={{ margin: '24px 0', border: 0, borderTop: '1px solid #E2ECD5' }} />

            <button
              type="button"
              className="admin-btn admin-btn-outline"
              onClick={() => {
                setDraft(DEFAULT_SITE_CONTENT);
                showNotice('info', 'Reset draft to default values. Click "Save & Publish" to apply.');
              }}
            >
              <RotateCcw size={15} />
              <span>Reset All Content to Factory Defaults</span>
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
