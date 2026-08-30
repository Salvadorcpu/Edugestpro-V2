import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { fetchBranding } from '../api/schools';
import { fetchPublicClasses, applyPublic } from '../api/admissions';
import { fileUrl } from '../api/client';

const STEPS = ['Élève', 'Documents', 'Parent / Tuteur'];

const emptyForm = {
  first_name: '',
  last_name: '',
  gender: '',
  date_of_birth: '',
  previous_school: '',
  previous_class: '',
  desired_class_id: '',
  guardian_first_name: '',
  guardian_last_name: '',
  guardian_phone: '',
  guardian_email: '',
  guardian_address: '',
  guardian_relationship: '',
  notes: '',
};

const emptyDocuments = { birth_certificate: null, previous_report_card: null, id_photo: null };

export default function PublicAdmissionPage() {
  const { slug } = useParams();
  const [status, setStatus] = useState('loading');
  const [branding, setBranding] = useState(null);
  const [classes, setClasses] = useState([]);
  const [step, setStep] = useState(0);
  const [form, setForm] = useState(emptyForm);
  const [documents, setDocuments] = useState(emptyDocuments);
  const [stepError, setStepError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setStatus('loading');
    Promise.all([fetchBranding(slug), fetchPublicClasses(slug).catch(() => [])])
      .then(([brandingData, classesData]) => {
        if (cancelled) return;
        setBranding(brandingData);
        setClasses(classesData);
        setStatus('ready');
      })
      .catch(() => !cancelled && setStatus('error'));
    return () => {
      cancelled = true;
    };
  }, [slug]);

  function updateField(field) {
    return (e) => setForm((f) => ({ ...f, [field]: e.target.value }));
  }

  function updateDocument(field) {
    return (e) => setDocuments((d) => ({ ...d, [field]: e.target.files?.[0] || null }));
  }

  function validateStep(current) {
    if (current === 0) {
      if (!form.first_name.trim() || !form.last_name.trim() || !form.gender || !form.date_of_birth) {
        return "Merci de remplir le prénom, le nom, le genre et la date de naissance de l'élève.";
      }
    }
    if (current === 1) {
      if (!documents.birth_certificate || !documents.previous_report_card || !documents.id_photo) {
        return 'Les trois documents (acte de naissance, bulletin précédent, photo d’identité) sont requis.';
      }
    }
    return null;
  }

  function goToStep(next) {
    const validationError = validateStep(step);
    if (validationError) {
      setStepError(validationError);
      return;
    }
    setStepError(null);
    setStep(next);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const validationError = validateStep(2);
    if (validationError) {
      setStepError(validationError);
      return;
    }
    setStepError(null);
    setError(null);
    setSubmitting(true);
    try {
      const formData = new FormData();
      Object.entries(form).forEach(([key, value]) => {
        if (value) formData.append(key, value);
      });
      Object.entries(documents).forEach(([key, file]) => {
        if (file) formData.append(key, file);
      });

      await applyPublic(slug, formData);
      setSubmitted(true);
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
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
        <div className="w-full max-w-md rounded-2xl bg-white p-8 text-center shadow-xl ring-1 ring-black/5">
          <h1 className="text-xl font-semibold text-gray-900">École introuvable</h1>
          <p className="mt-2 text-sm text-gray-500">
            <span className="font-mono text-gray-700">{slug}</span> ne correspond à aucune école enregistrée.
          </p>
        </div>
      </div>
    );
  }

  const brandName = branding.name;
  const primaryColor = branding.primary_color || '#4f46e5';
  const secondaryColor = branding.secondary_color || '#7c3aed';
  const logoUrl = fileUrl(branding.logo_url);
  const loginImageUrl = fileUrl(branding.login_image_url);

  const panelStyle = loginImageUrl
    ? {
        backgroundImage: `linear-gradient(rgba(15,15,25,.45), rgba(15,15,25,.7)), url(${loginImageUrl})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }
    : { background: `linear-gradient(150deg, ${primaryColor}, ${secondaryColor})` };

  return (
    <div className="flex min-h-screen">
      <div className="relative hidden w-2/5 flex-none flex-col justify-between overflow-hidden p-12 text-white lg:flex" style={panelStyle}>
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-white/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-16 h-72 w-72 rounded-full bg-white/10 blur-3xl" />

        <div className="relative flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-lg bg-white/15">
            {logoUrl ? (
              <img src={logoUrl} alt={brandName} className="h-full w-full object-cover" />
            ) : (
              <GraduationCapIcon className="h-5 w-5" />
            )}
          </div>
          <span className="text-lg font-semibold">{brandName}</span>
        </div>

        <div className="relative">
          <h1 className="text-3xl font-semibold leading-tight">Rejoignez {brandName}</h1>
          <p className="mt-3 max-w-sm text-white/85">
            Complétez ce formulaire en 3 étapes pour inscrire votre enfant. Notre équipe examine chaque dossier et
            vous recontacte rapidement.
          </p>
          <ul className="mt-8 space-y-4 text-sm text-white/90">
            <li className="flex items-center gap-3">
              <StepBullet active={step >= 0} done={step > 0} />
              Informations sur l'élève
            </li>
            <li className="flex items-center gap-3">
              <StepBullet active={step >= 1} done={step > 1} />
              Acte de naissance, bulletin, photo
            </li>
            <li className="flex items-center gap-3">
              <StepBullet active={step >= 2} done={submitted} />
              Coordonnées du parent / tuteur
            </li>
          </ul>
        </div>

        <p className="relative text-xs text-white/70">© {new Date().getFullYear()} {brandName} · Propulsé par EduGestPro</p>
      </div>

      <div
        className="relative flex w-full flex-1 flex-col items-center overflow-hidden px-4 py-10 sm:px-6 lg:py-12"
        style={{
          background: `radial-gradient(1000px circle at 105% -10%, ${primaryColor}30, transparent 55%), radial-gradient(800px circle at -10% 105%, ${secondaryColor}28, transparent 55%), linear-gradient(180deg, ${primaryColor}10, ${primaryColor}08)`,
        }}
      >
        <div className="mb-6 flex w-full max-w-xl items-center gap-3 lg:hidden">
          <div
            className="flex h-10 w-10 flex-none items-center justify-center overflow-hidden rounded-xl"
            style={{ backgroundColor: `${primaryColor}1a` }}
          >
            {logoUrl ? (
              <img src={logoUrl} alt={brandName} className="h-full w-full object-cover" />
            ) : (
              <GraduationCapIcon className="h-5 w-5" style={{ color: primaryColor }} />
            )}
          </div>
          <div>
            <p className="text-sm text-gray-500">Inscription en ligne</p>
            <h1 className="text-xl font-semibold text-gray-900">{brandName}</h1>
          </div>
        </div>

        <div
          className="w-full max-w-xl overflow-hidden rounded-2xl bg-white"
          style={{ boxShadow: `0 1px 2px ${primaryColor}22, 0 24px 48px -12px ${primaryColor}45` }}
        >
          <div className="h-1.5 w-full" style={{ background: `linear-gradient(90deg, ${primaryColor}, ${secondaryColor})` }} />
          <div className="p-6 sm:p-8">
          {submitted ? (
            <div className="py-6 text-center">
              <div
                className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full"
                style={{ backgroundColor: `${primaryColor}1a` }}
              >
                <CheckIcon className="h-7 w-7" style={{ color: primaryColor }} />
              </div>
              <h2 className="text-lg font-semibold text-gray-900">Inscription envoyée</h2>
              <p className="mx-auto mt-2 max-w-sm text-sm text-gray-500">
                Merci ! Le dossier a bien été transmis à {brandName}. L'établissement vous contactera
                prochainement.
              </p>
            </div>
          ) : (
            <div>
              <div className="mb-8 flex items-center">
                {STEPS.map((label, i) => (
                  <div key={label} className="flex flex-1 items-center last:flex-none">
                    <div className="flex flex-col items-center gap-1.5">
                      <div
                        className="flex h-8 w-8 flex-none items-center justify-center rounded-full text-xs font-semibold transition"
                        style={
                          i < step
                            ? { backgroundColor: primaryColor, color: 'white' }
                            : i === step
                              ? { backgroundColor: 'white', color: primaryColor, boxShadow: `0 0 0 2px ${primaryColor}` }
                              : { backgroundColor: '#f3f4f6', color: '#9ca3af' }
                        }
                      >
                        {i < step ? <CheckIcon className="h-4 w-4" /> : i + 1}
                      </div>
                      <span
                        className={`hidden text-center text-[11px] font-medium sm:block ${
                          i <= step ? 'text-gray-900' : 'text-gray-400'
                        }`}
                      >
                        {label}
                      </span>
                    </div>
                    {i < STEPS.length - 1 && (
                      <div
                        className="mx-2 h-0.5 flex-1 rounded-full transition"
                        style={{ backgroundColor: i < step ? primaryColor : '#e5e7eb' }}
                      />
                    )}
                  </div>
                ))}
              </div>

              <form onSubmit={handleSubmit} className="space-y-5">
                {step === 0 && (
                  <div>
                    <SectionHeading icon={PersonIcon} title="Informations sur l'élève" color={primaryColor} />
                    <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <Field label="Prénom" required value={form.first_name} onChange={updateField('first_name')} />
                      <Field label="Nom" required value={form.last_name} onChange={updateField('last_name')} />
                    </div>
                    <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className="mb-1.5 block text-sm font-medium text-gray-700">Genre *</label>
                        <select
                          value={form.gender}
                          onChange={updateField('gender')}
                          required
                          className="w-full rounded-lg border border-gray-300 bg-gray-50 px-3 py-2.5 text-sm text-gray-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/10"
                        >
                          <option value="">—</option>
                          <option value="Masculin">Masculin</option>
                          <option value="Féminin">Féminin</option>
                        </select>
                      </div>
                      <Field
                        label="Date de naissance"
                        type="date"
                        required
                        value={form.date_of_birth}
                        onChange={updateField('date_of_birth')}
                      />
                    </div>
                    <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <Field
                        label="Ancien établissement"
                        value={form.previous_school}
                        onChange={updateField('previous_school')}
                      />
                      <Field
                        label="Classe précédente"
                        value={form.previous_class}
                        onChange={updateField('previous_class')}
                      />
                    </div>
                    {classes.length > 0 && (
                      <div className="mt-4">
                        <label className="mb-1.5 block text-sm font-medium text-gray-700">Classe visée</label>
                        <select
                          value={form.desired_class_id}
                          onChange={updateField('desired_class_id')}
                          className="w-full rounded-lg border border-gray-300 bg-gray-50 px-3 py-2.5 text-sm text-gray-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/10"
                        >
                          <option value="">—</option>
                          {classes.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                )}

                {step === 1 && (
                  <div>
                    <SectionHeading
                      icon={FolderIcon}
                      title="Documents"
                      subtitle="Images ou PDF, 10 Mo max chacun."
                      color={primaryColor}
                    />
                    <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <DocumentField
                        label="Acte de naissance"
                        file={documents.birth_certificate}
                        onChange={updateDocument('birth_certificate')}
                        color={primaryColor}
                      />
                      <DocumentField
                        label="Bulletin précédent"
                        file={documents.previous_report_card}
                        onChange={updateDocument('previous_report_card')}
                        color={primaryColor}
                      />
                      <DocumentField
                        label="Photo type identité"
                        file={documents.id_photo}
                        onChange={updateDocument('id_photo')}
                        color={primaryColor}
                      />
                    </div>
                  </div>
                )}

                {step === 2 && (
                  <div>
                    <SectionHeading icon={UsersIcon} title="Informations du parent / tuteur" color={primaryColor} />
                    <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <Field
                        label="Prénom"
                        required
                        value={form.guardian_first_name}
                        onChange={updateField('guardian_first_name')}
                      />
                      <Field
                        label="Nom"
                        required
                        value={form.guardian_last_name}
                        onChange={updateField('guardian_last_name')}
                      />
                    </div>
                    <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <Field
                        label="Téléphone"
                        required
                        value={form.guardian_phone}
                        onChange={updateField('guardian_phone')}
                      />
                      <div>
                        <label className="mb-1.5 block text-sm font-medium text-gray-700">
                          Relation avec l'élève *
                        </label>
                        <select
                          value={form.guardian_relationship}
                          onChange={updateField('guardian_relationship')}
                          required
                          className="w-full rounded-lg border border-gray-300 bg-gray-50 px-3 py-2.5 text-sm text-gray-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/10"
                        >
                          <option value="">—</option>
                          <option value="pere">Père</option>
                          <option value="mere">Mère</option>
                          <option value="tuteur">Tuteur/Tutrice</option>
                        </select>
                      </div>
                    </div>
                    <div className="mt-4">
                      <Field
                        label="Adresse"
                        required
                        value={form.guardian_address}
                        onChange={updateField('guardian_address')}
                      />
                    </div>
                    <div className="mt-4">
                      <Field
                        label="Email"
                        type="email"
                        required
                        value={form.guardian_email}
                        onChange={updateField('guardian_email')}
                      />
                      <p className="mt-1 text-xs text-gray-400">
                        Sert à créer votre accès à l'espace parent une fois l'élève admis.
                      </p>
                    </div>
                    <div className="mt-4">
                      <label className="mb-1.5 block text-sm font-medium text-gray-700">Message (optionnel)</label>
                      <textarea
                        value={form.notes}
                        onChange={updateField('notes')}
                        rows={3}
                        className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/10"
                      />
                    </div>
                  </div>
                )}

                {(stepError || error) && (
                  <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
                    <AlertIcon className="mt-0.5 h-4 w-4 flex-none" />
                    {stepError || error}
                  </div>
                )}

                <div className="flex items-center justify-between border-t border-gray-100 pt-5">
                  {step > 0 ? (
                    <button
                      type="button"
                      onClick={() => {
                        setStepError(null);
                        setStep((s) => s - 1);
                      }}
                      className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
                    >
                      Précédent
                    </button>
                  ) : (
                    <span />
                  )}

                  {step < STEPS.length - 1 ? (
                    <button
                      type="button"
                      onClick={() => goToStep(step + 1)}
                      className="flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium text-white transition hover:opacity-90"
                      style={{ backgroundColor: primaryColor }}
                    >
                      Suivant
                    </button>
                  ) : (
                    <button
                      type="submit"
                      disabled={submitting}
                      className="flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                      style={{ backgroundColor: primaryColor }}
                    >
                      {submitting && <SpinnerIcon className="h-4 w-4 animate-spin" />}
                      {submitting ? 'Envoi...' : "Envoyer l'inscription"}
                    </button>
                  )}
                </div>
              </form>
            </div>
          )}
          </div>
        </div>
      </div>
    </div>
  );
}

function StepBullet({ active, done }) {
  return (
    <span
      className={`flex h-6 w-6 flex-none items-center justify-center rounded-full ${
        active ? 'bg-white/20' : 'bg-white/10'
      }`}
    >
      {done ? (
        <CheckIcon className="h-3.5 w-3.5 text-white" />
      ) : (
        <span className={`h-1.5 w-1.5 rounded-full ${active ? 'bg-white' : 'bg-white/50'}`} />
      )}
    </span>
  );
}

function SectionHeading({ icon: Icon, title, subtitle, color }) {
  return (
    <div className="flex items-center gap-3">
      <div
        className="flex h-10 w-10 flex-none items-center justify-center rounded-xl"
        style={{ backgroundColor: `${color}18` }}
      >
        <Icon className="h-5 w-5" style={{ color }} />
      </div>
      <div>
        <h2 className="text-base font-semibold text-gray-900">{title}</h2>
        {subtitle && <p className="text-sm text-gray-500">{subtitle}</p>}
      </div>
    </div>
  );
}

function Field({ label, required, ...props }) {
  return (
    <div>
      <label className="mb-1.5 block text-sm font-medium text-gray-700">
        {label}
        {required ? ' *' : ''}
      </label>
      <input
        {...props}
        required={required}
        className="w-full rounded-lg border border-gray-300 bg-gray-50 px-3 py-2.5 text-sm text-gray-900 shadow-sm transition placeholder:text-gray-400 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/10"
      />
    </div>
  );
}

function DocumentField({ label, file, onChange, color }) {
  const inputId = `doc-${label.replace(/\s+/g, '-')}`;
  return (
    <label
      htmlFor={inputId}
      className={`flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed p-4 text-center transition hover:shadow-sm ${
        file ? 'border-emerald-300 bg-emerald-50/60' : ''
      }`}
      style={!file ? { borderColor: `${color}55`, backgroundColor: `${color}14` } : undefined}
    >
      <input id={inputId} type="file" accept="image/*,application/pdf" onChange={onChange} className="sr-only" />
      <div
        className="flex h-10 w-10 items-center justify-center rounded-full"
        style={{ backgroundColor: file ? '#d1fae5' : `${color}22` }}
      >
        {file ? (
          <CheckIcon className="h-5 w-5 text-emerald-600" />
        ) : (
          <UploadIcon className="h-5 w-5" style={{ color }} />
        )}
      </div>
      <span className="text-xs font-medium text-gray-700">{label} *</span>
      <span className="truncate text-[11px] text-gray-400" style={{ maxWidth: '100%' }}>
        {file ? file.name : 'Choisir un fichier'}
      </span>
    </label>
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

function PersonIcon(props) {
  return (
    <svg {...props} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.5 20.25a8.25 8.25 0 0115 0"
      />
    </svg>
  );
}

function FolderIcon(props) {
  return (
    <svg {...props} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M3.75 7.5a1.5 1.5 0 011.5-1.5h4.19a1.5 1.5 0 011.06.44l1.31 1.31a1.5 1.5 0 001.06.44h5.87a1.5 1.5 0 011.5 1.5v8.06a1.5 1.5 0 01-1.5 1.5H5.25a1.5 1.5 0 01-1.5-1.5V7.5z"
      />
    </svg>
  );
}

function UsersIcon(props) {
  return (
    <svg {...props} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M17 20.25v-1.5a3.75 3.75 0 00-3.75-3.75h-4.5A3.75 3.75 0 005 18.75v1.5M15.25 6a3.25 3.25 0 11-6.5 0 3.25 3.25 0 016.5 0zM19.5 20.25v-1.5a3.75 3.75 0 00-2.4-3.5m-1.35-8.7a3.25 3.25 0 010 6.13"
      />
    </svg>
  );
}

function CheckIcon(props) {
  return (
    <svg {...props} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
    </svg>
  );
}

function UploadIcon(props) {
  return (
    <svg {...props} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M12 16V4m0 0L7 9m5-5l5 5M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2"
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
