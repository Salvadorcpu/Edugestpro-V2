import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { fetchMySchool, updateBranding } from '../api/schools';
import { fileUrl } from '../api/client';
import { FONT_OPTIONS, fontStackFor } from '../utils/applyBranding';
import { buildSchoolUrl } from '../utils/subdomain';
import PageHeader from '../components/ui/PageHeader';
import Card from '../components/ui/Card';
import TextField from '../components/ui/TextField';
import Select from '../components/ui/Select';
import Spinner from '../components/ui/Spinner';
import { PaletteIcon, BookIcon } from '../components/icons';

function useObjectUrl(file) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    if (!file) {
      setUrl(null);
      return undefined;
    }
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);
  return url;
}

export default function SettingsPage() {
  const { user, refreshSchool } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [school, setSchool] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [form, setForm] = useState({
    slug: '',
    primary_color: '#4f46e5',
    secondary_color: '#7c3aed',
    welcome_message: '',
    browser_title: '',
    font_family: 'default',
  });
  const [logoFile, setLogoFile] = useState(null);
  const [loginImageFile, setLoginImageFile] = useState(null);
  const [faviconFile, setFaviconFile] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const [copied, setCopied] = useState(false);
  const [admissionCopied, setAdmissionCopied] = useState(false);

  const logoPreviewUrl = useObjectUrl(logoFile) || fileUrl(school?.logo_url);
  const loginImagePreviewUrl = useObjectUrl(loginImageFile) || fileUrl(school?.login_image_url);
  const previewFontStack = fontStackFor(form.font_family) || undefined;

  useEffect(() => {
    if (!isAdmin) return;
    loadSchool();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function loadSchool() {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchMySchool();
      setSchool(data);
      setForm({
        slug: data.slug || '',
        primary_color: data.primary_color || '#4f46e5',
        secondary_color: data.secondary_color || '#7c3aed',
        welcome_message: data.welcome_message || '',
        browser_title: data.browser_title || '',
        font_family: data.font_family || 'default',
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function updateField(field) {
    return (e) => setForm((f) => ({ ...f, [field]: e.target.value }));
  }

  const loginUrl = form.slug ? buildSchoolUrl(form.slug) || `${window.location.origin}/ecole/${form.slug}` : '';
  const legacyLoginUrl = form.slug ? `${window.location.origin}/ecole/${form.slug}` : '';
  const admissionUrl = form.slug ? `${window.location.origin}/admission/${form.slug}` : '';

  async function handleCopy() {
    if (!loginUrl) return;
    await navigator.clipboard.writeText(loginUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function handleCopyAdmission() {
    if (!admissionUrl) return;
    await navigator.clipboard.writeText(admissionUrl);
    setAdmissionCopied(true);
    setTimeout(() => setAdmissionCopied(false), 2000);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaveError(null);
    setSaving(true);
    try {
      const formData = new FormData();
      formData.append('slug', form.slug);
      formData.append('primary_color', form.primary_color);
      formData.append('secondary_color', form.secondary_color);
      formData.append('welcome_message', form.welcome_message);
      formData.append('browser_title', form.browser_title);
      formData.append('font_family', form.font_family);
      if (logoFile) formData.append('logo', logoFile);
      if (loginImageFile) formData.append('login_image', loginImageFile);
      if (faviconFile) formData.append('favicon', faviconFile);

      const updated = await updateBranding(formData);
      setSchool(updated);
      setLogoFile(null);
      setLoginImageFile(null);
      setFaviconFile(null);
      refreshSchool();
    } catch (err) {
      setSaveError(err.message);
    } finally {
      setSaving(false);
    }
  }

  if (!isAdmin) {
    return (
      <Card padded className="text-sm text-gray-600">
        Cette section est réservée aux administrateurs.
      </Card>
    );
  }

  return (
    <div>
      <PageHeader
        title="Personnalisation"
        description="Adaptez la page de connexion de votre école : logo, couleurs et image."
        icon={PaletteIcon}
      />

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      {loading ? (
        <div className="mt-6 flex justify-center p-10">
          <Spinner className="h-6 w-6 text-indigo-500" />
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1fr_320px]">
        <Card padded>
          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <h3 className="text-sm font-semibold text-gray-900">Lien de connexion de votre école</h3>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <code className="rounded-md bg-gray-100 px-3 py-2 text-sm text-gray-700">{loginUrl || '—'}</code>
                <button
                  type="button"
                  onClick={handleCopy}
                  disabled={!loginUrl}
                  className="rounded-md border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                >
                  {copied ? 'Copié !' : 'Copier'}
                </button>
              </div>
              {legacyLoginUrl && legacyLoginUrl !== loginUrl && (
                <p className="mt-2 text-xs text-gray-400">
                  Ancien lien (fonctionne toujours) :{' '}
                  <code className="text-gray-500">{legacyLoginUrl}</code>
                </p>
              )}
              <div className="mt-3">
                <TextField
                  label="Identifiant (dans le lien ci-dessus)"
                  value={form.slug}
                  onChange={updateField('slug')}
                  required
                />
              </div>
            </div>

            <div className="border-t border-gray-100 pt-6">
              <h3 className="text-sm font-semibold text-gray-900">Lien de candidature en ligne</h3>
              <p className="mt-1 text-sm text-gray-500">
                Partagez ce lien pour recevoir des candidatures d'admission directement en ligne, avec documents.
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <code className="rounded-md bg-gray-100 px-3 py-2 text-sm text-gray-700">{admissionUrl || '—'}</code>
                <button
                  type="button"
                  onClick={handleCopyAdmission}
                  disabled={!admissionUrl}
                  className="rounded-md border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                >
                  {admissionCopied ? 'Copié !' : 'Copier'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 border-t border-gray-100 pt-6 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700">Couleur principale</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={form.primary_color}
                    onChange={updateField('primary_color')}
                    className="h-10 w-14 flex-none cursor-pointer rounded-md border border-gray-300"
                  />
                  <input
                    type="text"
                    value={form.primary_color}
                    onChange={updateField('primary_color')}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/10"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700">Couleur secondaire</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={form.secondary_color}
                    onChange={updateField('secondary_color')}
                    className="h-10 w-14 flex-none cursor-pointer rounded-md border border-gray-300"
                  />
                  <input
                    type="text"
                    value={form.secondary_color}
                    onChange={updateField('secondary_color')}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/10"
                  />
                </div>
              </div>
            </div>

            <div className="border-t border-gray-100 pt-6">
              <label className="mb-1.5 block text-sm font-medium text-gray-700">Message de bienvenue</label>
              <textarea
                value={form.welcome_message}
                onChange={updateField('welcome_message')}
                rows={2}
                placeholder="La plateforme de gestion scolaire de votre établissement."
                className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/10"
              />
            </div>

            <div className="grid grid-cols-1 gap-6 border-t border-gray-100 pt-6 sm:grid-cols-3">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700">Logo</label>
                {school?.logo_url && !logoFile && (
                  <img src={fileUrl(school.logo_url)} alt="Logo actuel" className="mb-2 h-12 w-12 rounded-lg object-cover" />
                )}
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setLogoFile(e.target.files?.[0] || null)}
                  className="block w-full text-sm text-gray-600 file:mr-3 file:rounded-md file:border-0 file:bg-indigo-50 file:px-3 file:py-2 file:text-sm file:font-medium file:text-indigo-600 hover:file:bg-indigo-100"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700">Image de la page de connexion</label>
                {school?.login_image_url && !loginImageFile && (
                  <img
                    src={fileUrl(school.login_image_url)}
                    alt="Image actuelle"
                    className="mb-2 h-12 w-20 rounded-lg object-cover"
                  />
                )}
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setLoginImageFile(e.target.files?.[0] || null)}
                  className="block w-full text-sm text-gray-600 file:mr-3 file:rounded-md file:border-0 file:bg-indigo-50 file:px-3 file:py-2 file:text-sm file:font-medium file:text-indigo-600 hover:file:bg-indigo-100"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700">Favicon (icône d'onglet)</label>
                {school?.favicon_url && !faviconFile && (
                  <img
                    src={fileUrl(school.favicon_url)}
                    alt="Favicon actuel"
                    className="mb-2 h-8 w-8 rounded object-cover"
                  />
                )}
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setFaviconFile(e.target.files?.[0] || null)}
                  className="block w-full text-sm text-gray-600 file:mr-3 file:rounded-md file:border-0 file:bg-indigo-50 file:px-3 file:py-2 file:text-sm file:font-medium file:text-indigo-600 hover:file:bg-indigo-100"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 border-t border-gray-100 pt-6 sm:grid-cols-2">
              <TextField
                label="Titre de l'onglet du navigateur"
                placeholder={school?.name || 'EduGestPro'}
                value={form.browser_title}
                onChange={updateField('browser_title')}
              />
              <Select label="Police de caractères" value={form.font_family} onChange={updateField('font_family')}>
                {FONT_OPTIONS.map((f) => (
                  <option key={f.value} value={f.value}>
                    {f.label}
                  </option>
                ))}
              </Select>
            </div>

            {saveError && <p className="text-sm text-red-600">{saveError}</p>}

            <button
              type="submit"
              disabled={saving}
              className="flex items-center gap-2 rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {saving && <Spinner className="h-4 w-4" />}
              {saving ? 'Enregistrement...' : 'Enregistrer'}
            </button>
          </form>
        </Card>

        <div className="lg:sticky lg:top-6 lg:self-start">
          <p className="mb-2 text-xs font-semibold uppercase text-gray-400">Aperçu en direct</p>
          <div
            className="overflow-hidden rounded-2xl shadow-lg ring-1 ring-black/5"
            style={{ fontFamily: previewFontStack }}
          >
            <div
              className="flex flex-col justify-between p-5 text-white"
              style={{
                minHeight: 180,
                ...(loginImagePreviewUrl
                  ? {
                      backgroundImage: `linear-gradient(rgba(15,15,25,.4), rgba(15,15,25,.65)), url(${loginImagePreviewUrl})`,
                      backgroundSize: 'cover',
                      backgroundPosition: 'center',
                    }
                  : { background: `linear-gradient(135deg, ${form.primary_color}, ${form.secondary_color})` }),
              }}
            >
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center overflow-hidden rounded-md bg-white/15">
                  {logoPreviewUrl ? (
                    <img src={logoPreviewUrl} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <BookIcon className="h-4 w-4" />
                  )}
                </div>
                <span className="text-sm font-semibold">{school?.name}</span>
              </div>
              <div>
                <p className="text-base font-semibold leading-snug">Bienvenue chez {school?.name}</p>
                <p className="mt-1 text-xs text-white/85">
                  {form.welcome_message || "L'espace numérique de votre établissement."}
                </p>
              </div>
            </div>
            <div className="bg-white p-4">
              <div
                className="mb-3 flex h-8 w-8 items-center justify-center rounded-lg"
                style={{ backgroundColor: `${form.primary_color}1a` }}
              >
                <BookIcon className="h-4 w-4" style={{ color: form.primary_color }} />
              </div>
              <p className="text-sm font-semibold text-gray-900">Connexion</p>
              <div className="mt-3 space-y-2">
                <div className="h-8 rounded-md border border-gray-200 bg-gray-50" />
                <div className="h-8 rounded-md border border-gray-200 bg-gray-50" />
                <div
                  className="h-8 rounded-md text-center text-xs font-medium leading-8 text-white"
                  style={{ backgroundColor: form.primary_color }}
                >
                  Se connecter
                </div>
              </div>
            </div>
          </div>
          <p className="mt-2 text-center text-xs text-gray-400 truncate">
            Onglet : {form.browser_title || school?.name || 'EduGestPro'}
          </p>
        </div>
        </div>
      )}
    </div>
  );
}
