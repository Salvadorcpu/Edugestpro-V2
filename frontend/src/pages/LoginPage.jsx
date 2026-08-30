import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { fetchBranding } from '../api/schools';
import { fileUrl, getSchoolSlug, setSchoolSlug } from '../api/client';
import { applyBranding } from '../utils/applyBranding';
import { getSubdomainSlug } from '../utils/subdomain';
import { UsersIcon, ChartBarIcon, CalendarCheckIcon, WalletIcon } from '../components/icons';

export default function LoginPage() {
  const { slug } = useParams();
  const subdomainSlug = getSubdomainSlug();
  const rememberedSlug = getSchoolSlug();

  if (slug) {
    return <BrandedLoginForm slug={slug} />;
  }

  if (subdomainSlug) {
    return <BrandedLoginForm slug={subdomainSlug} />;
  }

  if (rememberedSlug) {
    return <Navigate to={`/ecole/${rememberedSlug}`} replace />;
  }

  return <NoSchoolLanding />;
}

const PLATFORM_FEATURES = [
  { icon: UsersIcon, label: 'Élèves & classes' },
  { icon: ChartBarIcon, label: 'Notes & bulletins' },
  { icon: CalendarCheckIcon, label: 'Présences' },
  { icon: WalletIcon, label: 'Finances & admissions' },
];

function NoSchoolLanding() {
  return (
    <div className="flex min-h-screen">
      <div
        className="relative hidden w-1/2 flex-col justify-between overflow-hidden p-12 text-white lg:flex"
        style={{
          backgroundImage:
            'linear-gradient(165deg, rgba(10,10,25,0.92) 0%, rgba(30,20,65,0.72) 45%, rgba(10,10,25,0.93) 100%), url(/images/login-panel.jpg)',
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }}
      >
        <div className="relative flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 shadow-lg shadow-indigo-950/50">
            <BookIcon className="h-4.5 w-4.5 text-white" />
          </div>
          <span className="text-lg font-semibold tracking-tight">EduGestPro</span>
        </div>

        <div className="relative">
          <span className="inline-flex items-center rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-medium uppercase tracking-wider text-indigo-200 backdrop-blur-sm">
            Plateforme de gestion scolaire
          </span>
          <h1 className="mt-5 text-4xl font-semibold leading-tight tracking-tight text-white drop-shadow-sm">
            La gestion scolaire, simplifiée pour votre établissement.
          </h1>
          <p className="mt-4 max-w-sm text-[15px] leading-relaxed text-gray-200/90">
            Élèves, notes, présences, finances, admissions : tout votre établissement dans un seul espace, pensé
            pour la Centrafrique.
          </p>

          <div className="mt-8 grid grid-cols-2 gap-3">
            {PLATFORM_FEATURES.map(({ icon: Icon, label }) => (
              <div
                key={label}
                className="flex items-center gap-3 rounded-xl border border-white/15 bg-white/10 px-4 py-3 backdrop-blur-sm"
              >
                <div className="flex h-9 w-9 flex-none items-center justify-center rounded-lg bg-white/15">
                  <Icon className="h-4.5 w-4.5 text-white" />
                </div>
                <span className="text-sm font-medium text-white">{label}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="relative flex items-center justify-between border-t border-white/15 pt-6 text-xs text-gray-300">
          <span>© {new Date().getFullYear()} EduGestPro</span>
          <span className="text-gray-400">Photo : Emmanuel Ikwuegbu · Unsplash</span>
        </div>
      </div>

      <div className="flex w-full flex-col items-center justify-center bg-gray-50 px-6 py-12 lg:w-1/2 lg:px-16">
        <div className="w-full max-w-sm">
          <div className="mb-6 flex items-center gap-2 lg:hidden">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600">
              <BookIcon className="h-4 w-4 text-white" />
            </div>
            <span className="text-base font-semibold text-gray-900">EduGestPro</span>
          </div>

          <div className="rounded-2xl bg-white p-8 text-center shadow-xl ring-1 ring-black/5">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50">
              <BookIcon className="h-6 w-6 text-indigo-600" />
            </div>
            <h2 className="text-xl font-semibold text-gray-900">Connectez-vous via le lien de votre école</h2>
            <p className="mt-2 text-sm text-gray-500">
              Chaque école dispose de sa propre page de connexion, personnalisée à ses couleurs. Demandez le lien
              à votre administrateur.
            </p>
          </div>

          <p className="mt-6 text-center text-xs text-gray-400">
            Équipe EduGestPro ?{' '}
            <a href="/platform/login" className="font-medium text-gray-500 hover:text-gray-700 hover:underline">
              Accès administration
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}

function SchoolNotFound({ slug }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 text-center shadow-xl ring-1 ring-black/5">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-red-50">
          <AlertIcon className="h-6 w-6 text-red-600" />
        </div>
        <h1 className="text-xl font-semibold text-gray-900">École introuvable</h1>
        <p className="mt-2 text-sm text-gray-500">
          <span className="font-mono text-gray-700">{slug}</span> ne correspond à aucune école enregistrée.
          Vérifiez le lien fourni par votre établissement.
        </p>
      </div>
    </div>
  );
}

function BrandedLoginForm({ slug }) {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [status, setStatus] = useState('loading');
  const [branding, setBranding] = useState(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setStatus('loading');
    fetchBranding(slug)
      .then((data) => {
        if (cancelled) return;
        setBranding(data);
        setSchoolSlug(slug);
        applyBranding(data);
        setStatus('ready');
      })
      .catch(() => !cancelled && setStatus('error'));
    return () => {
      cancelled = true;
    };
  }, [slug]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email, password);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (status === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50">
        <SpinnerIcon className="h-6 w-6 animate-spin text-indigo-500" />
      </div>
    );
  }

  if (status === 'error') {
    return <SchoolNotFound slug={slug} />;
  }

  const brandName = branding.name;
  const primaryColor = branding.primary_color || '#4f46e5';
  const secondaryColor = branding.secondary_color || '#7c3aed';
  const logoUrl = fileUrl(branding.logo_url);
  const loginImageUrl = fileUrl(branding.login_image_url);

  const panelStyle = loginImageUrl
    ? {
        backgroundImage: `linear-gradient(rgba(15,15,25,.4), rgba(15,15,25,.65)), url(${loginImageUrl})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }
    : { background: `linear-gradient(135deg, ${primaryColor}, ${secondaryColor})` };

  return (
    <div className="flex min-h-screen">
      <div className="relative hidden w-1/2 flex-col justify-between overflow-hidden p-12 text-white lg:flex" style={panelStyle}>
        <div className="relative flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-lg bg-white/15">
            {logoUrl ? (
              <img src={logoUrl} alt={brandName} className="h-full w-full object-cover" />
            ) : (
              <BookIcon className="h-5 w-5" />
            )}
          </div>
          <span className="text-lg font-semibold">{brandName}</span>
        </div>

        <div className="relative">
          <h1 className="text-3xl font-semibold leading-tight">Bienvenue chez {brandName}</h1>
          <p className="mt-3 max-w-sm text-white/85">
            {branding.welcome_message || "L'espace numérique de votre établissement."}
          </p>
        </div>

        <p className="relative text-xs text-white/70">
          © {new Date().getFullYear()} {brandName} · Propulsé par EduGestPro
        </p>
      </div>

      <div className="relative flex w-full flex-col justify-center overflow-hidden bg-gray-50 px-6 py-12 lg:w-1/2 lg:px-16">
        <div className="relative mx-auto w-full max-w-sm">
          <div className="mb-6 flex items-center gap-2 lg:hidden">
            <div
              className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-lg"
              style={{ backgroundColor: primaryColor }}
            >
              {logoUrl ? (
                <img src={logoUrl} alt={brandName} className="h-full w-full object-cover" />
              ) : (
                <BookIcon className="h-4 w-4 text-white" />
              )}
            </div>
            <span className="text-base font-semibold text-gray-900">{brandName}</span>
          </div>

          <div className="rounded-2xl bg-white p-8 shadow-xl ring-1 ring-black/5">
            <div
              className="mb-5 flex h-11 w-11 items-center justify-center rounded-xl"
              style={{ backgroundColor: `${primaryColor}1a` }}
            >
              <GraduationCapIcon className="h-6 w-6" style={{ color: primaryColor }} />
            </div>

            <h2 className="text-2xl font-semibold text-gray-900">Connexion</h2>
            <p className="mt-1 text-sm text-gray-500">Entrez vos identifiants pour accéder à votre espace.</p>

            <form onSubmit={handleSubmit} className="mt-8 space-y-5">
              <div>
                <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-gray-700">
                  Email
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-gray-400">
                    <MailIcon className="h-4 w-4" />
                  </span>
                  <input
                    id="email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="vous@ecole.cf"
                    className="w-full rounded-lg border border-gray-300 py-2.5 pl-10 pr-3 text-sm text-gray-900 placeholder:text-gray-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label htmlFor="password" className="block text-sm font-medium text-gray-700">
                    Mot de passe
                  </label>
                  <Link
                    to="/mot-de-passe-oublie"
                    className="text-xs font-medium hover:underline"
                    style={{ color: primaryColor }}
                  >
                    Mot de passe oublié ?
                  </Link>
                </div>
                <div className="relative">
                  <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-gray-400">
                    <LockIcon className="h-4 w-4" />
                  </span>
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="········"
                    className="w-full rounded-lg border border-gray-300 py-2.5 pl-10 pr-10 text-sm text-gray-900 placeholder:text-gray-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute inset-y-0 right-0 flex items-center pr-3 text-gray-400 hover:text-gray-600"
                    aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                  >
                    {showPassword ? <EyeOffIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
                  <AlertIcon className="mt-0.5 h-4 w-4 flex-none" />
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                style={{ backgroundColor: primaryColor }}
              >
                {submitting && <SpinnerIcon className="h-4 w-4 animate-spin" />}
                {submitting ? 'Connexion...' : 'Se connecter'}
              </button>
            </form>

            <p className="mt-6 text-center text-sm text-gray-500">
              Nouvelle famille ?{' '}
              <Link to={`/admission/${slug}`} className="font-medium hover:underline" style={{ color: primaryColor }}>
                Inscrire mon enfant
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function GraduationCapIcon(props) {
  return (
    <svg {...props} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M12 14l9-5-9-5-9 5 9 5zm0 0v7m-6-4.5V17c0 1.1 2.69 2 6 2s6-.9 6-2v-4.5"
      />
    </svg>
  );
}

function BookIcon(props) {
  return (
    <svg {...props} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.746 0 3.332.477 4.5 1.253v13C19.832 18.477 18.246 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"
      />
    </svg>
  );
}

function MailIcon(props) {
  return (
    <svg {...props} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
      />
    </svg>
  );
}

function LockIcon(props) {
  return (
    <svg {...props} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
      />
    </svg>
  );
}

function EyeIcon(props) {
  return (
    <svg {...props} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
      />
    </svg>
  );
}

function EyeOffIcon(props) {
  return (
    <svg {...props} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.878 9.878L3 3m6.878 6.878L21 21"
      />
    </svg>
  );
}

function AlertIcon(props) {
  return (
    <svg {...props} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z"
      />
    </svg>
  );
}

function SpinnerIcon(props) {
  return (
    <svg {...props} viewBox="0 0 24 24" fill="none">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V4a8 8 0 00-8 8H0a12 12 0 0112-12v4a8 8 0 00-8 8h4z"
      />
    </svg>
  );
}
