import { Fragment, useEffect, useState } from 'react';
import { usePlatformAuth } from '../context/PlatformAuthContext';
import { fetchSchools, createSchool, updateSchoolStatus, resetSchoolAdminPassword } from '../api/schools';
import { fetchAdmins, createAdmin, updateAdminStatus } from '../api/platformAdmins';
import { updatePassword } from '../api/auth';

const emptySchoolForm = {
  school_name: '',
  school_email: '',
  school_phone: '',
  school_address: '',
  admin_full_name: '',
  admin_email: '',
};

const emptyAdminForm = { full_name: '', email: '', password: '' };

function formatDate(value) {
  return value ? new Date(value).toLocaleDateString('fr-FR') : '—';
}

function initialsFor(name) {
  return (name || '?')
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

export default function PlatformDashboard() {
  const { user, logout } = usePlatformAuth();
  const [schools, setSchools] = useState(null);
  const [error, setError] = useState(null);

  const [showSchoolForm, setShowSchoolForm] = useState(false);
  const [schoolForm, setSchoolForm] = useState(emptySchoolForm);
  const [schoolFormError, setSchoolFormError] = useState(null);
  const [submittingSchool, setSubmittingSchool] = useState(false);
  const [created, setCreated] = useState(null);
  const [inviteCopied, setInviteCopied] = useState(false);
  const [inviteCopyError, setInviteCopyError] = useState(null);
  const [busySchoolId, setBusySchoolId] = useState(null);

  const [admins, setAdmins] = useState(null);
  const [showAdminForm, setShowAdminForm] = useState(false);
  const [adminForm, setAdminForm] = useState(emptyAdminForm);
  const [adminFormError, setAdminFormError] = useState(null);
  const [submittingAdmin, setSubmittingAdmin] = useState(false);
  const [busyAdminId, setBusyAdminId] = useState(null);

  const [resetSchoolId, setResetSchoolId] = useState(null);
  const [resetPasswordValue, setResetPasswordValue] = useState('');
  const [resetError, setResetError] = useState(null);
  const [resetMessage, setResetMessage] = useState(null);
  const [resettingPassword, setResettingPassword] = useState(false);

  const [ownPasswordForm, setOwnPasswordForm] = useState({ current_password: '', new_password: '', confirm_password: '' });
  const [ownPasswordError, setOwnPasswordError] = useState(null);
  const [ownPasswordSuccess, setOwnPasswordSuccess] = useState(false);
  const [submittingOwnPassword, setSubmittingOwnPassword] = useState(false);

  useEffect(() => {
    loadSchools();
    loadAdmins();
  }, []);

  async function loadSchools() {
    setError(null);
    try {
      const data = await fetchSchools();
      setSchools(data);
    } catch (err) {
      setError(err.message);
    }
  }

  async function loadAdmins() {
    try {
      const data = await fetchAdmins();
      setAdmins(data);
    } catch (err) {
      setError(err.message);
    }
  }

  function updateSchoolField(field) {
    return (e) => setSchoolForm((f) => ({ ...f, [field]: e.target.value }));
  }

  async function handleCreateSchool(e) {
    e.preventDefault();
    setSchoolFormError(null);
    setSubmittingSchool(true);
    try {
      const result = await createSchool(schoolForm);
      setCreated(result);
      setInviteCopied(false);
      setInviteCopyError(null);
      setSchoolForm(emptySchoolForm);
      setShowSchoolForm(false);
      await loadSchools();
    } catch (err) {
      setSchoolFormError(err.message);
    } finally {
      setSubmittingSchool(false);
    }
  }

  async function handleCopyInvite() {
    if (!created) return;
    const loginUrl = `${window.location.origin}/ecole/${created.school.slug}`;
    const message = [
      `Bienvenue sur EduGestPro !`,
      ``,
      `Votre espace de gestion scolaire "${created.school.name}" est prêt.`,
      ``,
      `Lien de connexion : ${loginUrl}`,
      `Email : ${created.admin.email}`,
      `Mot de passe temporaire : ${created.temporary_password}`,
      ``,
      `Vous devrez choisir un nouveau mot de passe dès votre première connexion.`,
    ].join('\n');

    setInviteCopyError(null);
    try {
      await navigator.clipboard.writeText(message);
      setInviteCopied(true);
      setTimeout(() => setInviteCopied(false), 2000);
    } catch {
      setInviteCopyError(message);
    }
  }

  async function handleToggleSchool(school) {
    setBusySchoolId(school.id);
    setError(null);
    try {
      await updateSchoolStatus(school.id, !school.is_active);
      await loadSchools();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusySchoolId(null);
    }
  }

  function updateAdminField(field) {
    return (e) => setAdminForm((f) => ({ ...f, [field]: e.target.value }));
  }

  async function handleCreateAdmin(e) {
    e.preventDefault();
    setAdminFormError(null);
    setSubmittingAdmin(true);
    try {
      await createAdmin(adminForm);
      setAdminForm(emptyAdminForm);
      setShowAdminForm(false);
      await loadAdmins();
    } catch (err) {
      setAdminFormError(err.message);
    } finally {
      setSubmittingAdmin(false);
    }
  }

  function toggleResetForm(school) {
    if (resetSchoolId === school.id) {
      setResetSchoolId(null);
      return;
    }
    setResetSchoolId(school.id);
    setResetPasswordValue('');
    setResetError(null);
    setResetMessage(null);
  }

  async function handleResetPassword(school) {
    if (!resetPasswordValue) return;
    setResettingPassword(true);
    setResetError(null);
    try {
      const result = await resetSchoolAdminPassword(school.id, resetPasswordValue);
      setResetMessage(result.message);
      setResetPasswordValue('');
    } catch (err) {
      setResetError(err.message);
    } finally {
      setResettingPassword(false);
    }
  }

  async function handleOwnPasswordSubmit(e) {
    e.preventDefault();
    setOwnPasswordError(null);
    setOwnPasswordSuccess(false);

    if (ownPasswordForm.new_password !== ownPasswordForm.confirm_password) {
      setOwnPasswordError('Les deux mots de passe ne correspondent pas');
      return;
    }

    setSubmittingOwnPassword(true);
    try {
      await updatePassword(
        {
          current_password: ownPasswordForm.current_password,
          new_password: ownPasswordForm.new_password,
        },
        'platform'
      );
      setOwnPasswordForm({ current_password: '', new_password: '', confirm_password: '' });
      setOwnPasswordSuccess(true);
    } catch (err) {
      setOwnPasswordError(err.message);
    } finally {
      setSubmittingOwnPassword(false);
    }
  }

  async function handleToggleAdmin(admin) {
    setBusyAdminId(admin.id);
    setError(null);
    try {
      await updateAdminStatus(admin.id, !admin.is_active);
      await loadAdmins();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyAdminId(null);
    }
  }

  const totalSchools = schools?.length ?? null;
  const activeSchools = schools ? schools.filter((s) => s.is_active).length : null;
  const totalStudents = schools ? schools.reduce((sum, s) => sum + (s.students_count || 0), 0) : null;
  const totalTeamMembers = admins?.length ?? null;

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -right-32 -top-32 h-96 w-96 rounded-full bg-indigo-600/10 blur-3xl" />
        <div className="absolute -left-32 top-1/2 h-96 w-96 rounded-full bg-violet-600/10 blur-3xl" />
      </div>

      <header className="relative flex items-center justify-between border-b border-gray-800/80 bg-gray-950/80 px-6 py-4 backdrop-blur">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 shadow-lg shadow-indigo-950/50">
            <ShieldIcon className="h-4.5 w-4.5 text-white" />
          </div>
          <div>
            <p className="text-sm font-semibold leading-tight">Administration EduGestPro</p>
            <p className="text-xs leading-tight text-gray-500">Console plateforme</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="hidden text-right sm:block">
            <p className="text-sm font-medium text-gray-200">{user?.full_name}</p>
            <p className="text-xs text-gray-500">{user?.is_owner ? 'Propriétaire' : 'Équipe EduGestPro'}</p>
          </div>
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gray-800 text-xs font-semibold text-gray-200 ring-1 ring-gray-700">
            {initialsFor(user?.full_name)}
          </div>
          <button
            onClick={logout}
            className="rounded-md border border-gray-700 px-3 py-1.5 text-sm text-gray-300 transition hover:bg-gray-800"
          >
            Déconnexion
          </button>
        </div>
      </header>

      <main className="relative mx-auto max-w-6xl space-y-10 px-6 py-8">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatTile icon={BuildingIcon} label="Écoles" value={totalSchools} accent="indigo" />
          <StatTile icon={PulseIcon} label="Écoles actives" value={activeSchools} accent="emerald" />
          <StatTile icon={AcademicCapIcon} label="Élèves suivis" value={totalStudents} accent="sky" />
          <StatTile icon={UsersIcon} label="Membres équipe" value={totalTeamMembers} accent="violet" />
        </div>

        <section className="rounded-2xl border border-gray-800 bg-gray-900/60 p-6 shadow-xl shadow-black/20">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 flex-none items-center justify-center rounded-lg bg-indigo-500/15">
                <BuildingIcon className="h-4.5 w-4.5 text-indigo-400" />
              </div>
              <div>
                <h1 className="text-base font-semibold text-white">Écoles</h1>
                <p className="text-sm text-gray-500">Créez et gérez les comptes des écoles clientes.</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowSchoolForm((v) => !v)}
              className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-500"
            >
              {showSchoolForm ? 'Fermer' : '+ Nouvelle école'}
            </button>
          </div>

          {created && (
            <div className="mt-6 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-300">
              <p className="font-medium">École "{created.school.name}" créée.</p>
              <p className="mt-1">
                Lien de connexion :{' '}
                <span className="font-mono">
                  {window.location.origin}/ecole/{created.school.slug}
                </span>
              </p>
              <p className="mt-1">
                Admin : {created.admin.email} — mot de passe temporaire :{' '}
                <span className="font-mono font-semibold">{created.temporary_password}</span>
              </p>
              <p className="mt-1 text-xs text-emerald-400/80">
                Ce mot de passe ne sera plus affiché après avoir fermé ce message. L'admin devra le changer à sa
                première connexion.
              </p>
              <div className="mt-3 flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleCopyInvite}
                  className="rounded-md border border-emerald-500/40 px-3 py-1.5 text-xs font-medium text-emerald-300 transition hover:bg-emerald-500/10"
                >
                  {inviteCopied ? 'Copié !' : "Copier le message d'invitation"}
                </button>
                <button
                  type="button"
                  onClick={() => setCreated(null)}
                  className="text-xs text-emerald-400 hover:underline"
                >
                  Fermer
                </button>
              </div>
              {inviteCopyError && (
                <div className="mt-3">
                  <p className="mb-1 text-xs text-amber-400">
                    Copie automatique indisponible ici — sélectionnez le texte ci-dessous et copiez-le manuellement.
                  </p>
                  <textarea
                    readOnly
                    value={inviteCopyError}
                    onFocus={(e) => e.target.select()}
                    rows={6}
                    className="w-full rounded-md border border-emerald-500/30 bg-gray-950 px-3 py-2 font-mono text-xs text-emerald-200"
                  />
                </div>
              )}
            </div>
          )}

          {showSchoolForm && (
            <form
              onSubmit={handleCreateSchool}
              className="mt-6 space-y-4 rounded-xl border border-gray-800 bg-gray-950/60 p-6"
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field
                  label="Nom de l'école"
                  value={schoolForm.school_name}
                  onChange={updateSchoolField('school_name')}
                  required
                />
                <Field
                  label="Email de l'école"
                  type="email"
                  value={schoolForm.school_email}
                  onChange={updateSchoolField('school_email')}
                />
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Téléphone" value={schoolForm.school_phone} onChange={updateSchoolField('school_phone')} />
                <Field label="Adresse" value={schoolForm.school_address} onChange={updateSchoolField('school_address')} />
              </div>
              <div className="grid grid-cols-1 gap-4 border-t border-gray-800 pt-4 sm:grid-cols-2">
                <Field
                  label="Nom complet de l'admin"
                  value={schoolForm.admin_full_name}
                  onChange={updateSchoolField('admin_full_name')}
                  required
                />
                <Field
                  label="Email de l'admin"
                  type="email"
                  value={schoolForm.admin_email}
                  onChange={updateSchoolField('admin_email')}
                  required
                />
              </div>
              <p className="text-xs text-gray-500">
                Un mot de passe temporaire sera généré automatiquement ; l'admin devra le changer à sa première
                connexion.
              </p>

              {schoolFormError && <p className="text-sm text-red-400">{schoolFormError}</p>}

              <button
                type="submit"
                disabled={submittingSchool}
                className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:opacity-50"
              >
                {submittingSchool ? 'Création...' : "Créer l'école"}
              </button>
            </form>
          )}

          {error && <p className="mt-4 text-sm text-red-400">{error}</p>}

          <div className="mt-6 overflow-x-auto rounded-xl border border-gray-800">
            {!schools ? (
              <div className="p-10 text-center text-sm text-gray-500">Chargement...</div>
            ) : schools.length === 0 ? (
              <div className="p-10 text-center text-sm text-gray-500">Aucune école pour le moment.</div>
            ) : (
              <table className="w-full min-w-[820px] text-left text-sm">
                <thead className="border-b border-gray-800 bg-gray-950/60 text-xs uppercase tracking-wide text-gray-500">
                  <tr>
                    <th className="px-4 py-3">École</th>
                    <th className="px-4 py-3">Lien de connexion</th>
                    <th className="px-4 py-3">Élèves</th>
                    <th className="px-4 py-3">Membres</th>
                    <th className="px-4 py-3">Dernière activité</th>
                    <th className="px-4 py-3">Statut</th>
                    <th className="px-4 py-3" />
                  </tr>
                </thead>
                <tbody>
                  {schools.map((s) => (
                    <Fragment key={s.id}>
                      <tr className="border-b border-gray-800/70 transition hover:bg-white/[0.02] last:border-0">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <div className="flex h-8 w-8 flex-none items-center justify-center rounded-lg bg-gray-800 text-xs font-semibold text-gray-300 ring-1 ring-gray-700">
                              {initialsFor(s.name)}
                            </div>
                            <span className="font-medium text-gray-100">{s.name}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-gray-500">/ecole/{s.slug}</td>
                        <td className="px-4 py-3 text-gray-300">{s.students_count}</td>
                        <td className="px-4 py-3 text-gray-300">{s.users_count}</td>
                        <td className="px-4 py-3 text-gray-500">{formatDate(s.last_active_at)}</td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
                              s.is_active ? 'bg-emerald-500/15 text-emerald-400' : 'bg-red-500/15 text-red-400'
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${s.is_active ? 'bg-emerald-400' : 'bg-red-400'}`}
                            />
                            {s.is_active ? 'Active' : 'Suspendue'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => toggleResetForm(s)}
                            className="mr-3 text-xs font-medium text-gray-400 transition hover:text-white"
                          >
                            {resetSchoolId === s.id ? 'Fermer' : 'Mdp admin'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleSchool(s)}
                            disabled={busySchoolId === s.id}
                            className="text-xs font-medium text-gray-400 transition hover:text-white disabled:opacity-50"
                          >
                            {s.is_active ? 'Suspendre' : 'Réactiver'}
                          </button>
                        </td>
                      </tr>
                      {resetSchoolId === s.id && (
                        <tr className="border-b border-gray-800/70 bg-gray-950/60 last:border-0">
                          <td colSpan={7} className="px-4 py-4">
                            <p className="mb-2 text-xs text-gray-400">
                              Réinitialiser le mot de passe de l'administrateur de {s.name}
                            </p>
                            <div className="flex flex-wrap items-center gap-2">
                              <input
                                type="password"
                                placeholder="Nouveau mot de passe"
                                value={resetPasswordValue}
                                onChange={(e) => setResetPasswordValue(e.target.value)}
                                className="w-56 rounded-lg border border-gray-700 bg-gray-950 px-3 py-2 text-sm text-white placeholder:text-gray-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                              />
                              <button
                                type="button"
                                onClick={() => handleResetPassword(s)}
                                disabled={resettingPassword}
                                className="rounded-md bg-indigo-600 px-3 py-2 text-xs font-medium text-white transition hover:bg-indigo-500 disabled:opacity-50"
                              >
                                Réinitialiser
                              </button>
                            </div>
                            {resetError && <p className="mt-2 text-xs text-red-400">{resetError}</p>}
                            {resetMessage && <p className="mt-2 text-xs text-emerald-400">{resetMessage}</p>}
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>

        <section className="rounded-2xl border border-gray-800 bg-gray-900/60 p-6 shadow-xl shadow-black/20">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 flex-none items-center justify-center rounded-lg bg-violet-500/15">
                <UsersIcon className="h-4.5 w-4.5 text-violet-400" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-white">Équipe EduGestPro</h2>
                <p className="text-sm text-gray-500">Comptes ayant accès à l'administration de la plateforme.</p>
              </div>
            </div>
            {user?.is_owner && (
              <button
                type="button"
                onClick={() => setShowAdminForm((v) => !v)}
                className="rounded-md border border-gray-700 px-4 py-2 text-sm font-medium text-gray-200 transition hover:bg-gray-800"
              >
                {showAdminForm ? 'Fermer' : '+ Ajouter un membre'}
              </button>
            )}
          </div>

          {user?.is_owner && showAdminForm && (
            <form
              onSubmit={handleCreateAdmin}
              className="mt-6 space-y-4 rounded-xl border border-gray-800 bg-gray-950/60 p-6"
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <Field label="Nom complet" value={adminForm.full_name} onChange={updateAdminField('full_name')} required />
                <Field
                  label="Email"
                  type="email"
                  value={adminForm.email}
                  onChange={updateAdminField('email')}
                  required
                />
                <Field
                  label="Mot de passe initial"
                  type="password"
                  value={adminForm.password}
                  onChange={updateAdminField('password')}
                  required
                />
              </div>

              {adminFormError && <p className="text-sm text-red-400">{adminFormError}</p>}

              <button
                type="submit"
                disabled={submittingAdmin}
                className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:opacity-50"
              >
                {submittingAdmin ? 'Ajout...' : 'Ajouter'}
              </button>
            </form>
          )}

          <div className="mt-6 overflow-hidden rounded-xl border border-gray-800">
            {!admins ? (
              <div className="p-10 text-center text-sm text-gray-500">Chargement...</div>
            ) : (
              <table className="w-full text-left text-sm">
                <thead className="border-b border-gray-800 bg-gray-950/60 text-xs uppercase tracking-wide text-gray-500">
                  <tr>
                    <th className="px-4 py-3">Membre</th>
                    <th className="px-4 py-3">Email</th>
                    <th className="px-4 py-3">Dernière connexion</th>
                    <th className="px-4 py-3">Statut</th>
                    <th className="px-4 py-3" />
                  </tr>
                </thead>
                <tbody>
                  {admins.map((a) => (
                    <tr key={a.id} className="border-b border-gray-800/70 transition hover:bg-white/[0.02] last:border-0">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-gray-800 text-xs font-semibold text-gray-300 ring-1 ring-gray-700">
                            {initialsFor(a.full_name)}
                          </div>
                          <span className="font-medium text-gray-100">
                            {a.full_name}
                            {a.is_owner && <span className="ml-2 text-xs font-normal text-indigo-400">Propriétaire</span>}
                            {a.id === user?.id && <span className="ml-1 text-xs font-normal text-gray-500">(vous)</span>}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-gray-400">{a.email}</td>
                      <td className="px-4 py-3 text-gray-500">{formatDate(a.last_login_at)}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
                            a.is_active ? 'bg-emerald-500/15 text-emerald-400' : 'bg-red-500/15 text-red-400'
                          }`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${a.is_active ? 'bg-emerald-400' : 'bg-red-400'}`} />
                          {a.is_active ? 'Actif' : 'Désactivé'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {user?.is_owner && a.id !== user?.id && (
                          <button
                            type="button"
                            onClick={() => handleToggleAdmin(a)}
                            disabled={busyAdminId === a.id}
                            className="text-xs font-medium text-gray-400 transition hover:text-white disabled:opacity-50"
                          >
                            {a.is_active ? 'Désactiver' : 'Réactiver'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>

        <section className="rounded-2xl border border-gray-800 bg-gray-900/60 p-6 shadow-xl shadow-black/20">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 flex-none items-center justify-center rounded-lg bg-gray-800">
              <KeyIcon className="h-4.5 w-4.5 text-gray-300" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">Mon compte</h2>
              <p className="text-sm text-gray-500">Changer mon propre mot de passe.</p>
            </div>
          </div>

          <form onSubmit={handleOwnPasswordSubmit} className="mt-6 max-w-md space-y-4">
            <Field
              label="Mot de passe actuel"
              type="password"
              value={ownPasswordForm.current_password}
              onChange={(e) => setOwnPasswordForm((f) => ({ ...f, current_password: e.target.value }))}
              required
            />
            <Field
              label="Nouveau mot de passe"
              type="password"
              value={ownPasswordForm.new_password}
              onChange={(e) => setOwnPasswordForm((f) => ({ ...f, new_password: e.target.value }))}
              required
            />
            <Field
              label="Confirmer le nouveau mot de passe"
              type="password"
              value={ownPasswordForm.confirm_password}
              onChange={(e) => setOwnPasswordForm((f) => ({ ...f, confirm_password: e.target.value }))}
              required
            />

            {ownPasswordError && <p className="text-sm text-red-400">{ownPasswordError}</p>}
            {ownPasswordSuccess && <p className="text-sm text-emerald-400">Mot de passe mis à jour avec succès.</p>}

            <button
              type="submit"
              disabled={submittingOwnPassword}
              className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:opacity-50"
            >
              {submittingOwnPassword ? 'Enregistrement...' : 'Enregistrer'}
            </button>
          </form>
        </section>
      </main>
    </div>
  );
}

function StatTile({ icon: Icon, label, value, accent }) {
  const accents = {
    indigo: 'bg-indigo-500/15 text-indigo-400',
    emerald: 'bg-emerald-500/15 text-emerald-400',
    sky: 'bg-sky-500/15 text-sky-400',
    violet: 'bg-violet-500/15 text-violet-400',
  };
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-gray-800 bg-gray-900/60 p-5 shadow-xl shadow-black/20">
      <div className={`flex h-11 w-11 flex-none items-center justify-center rounded-xl ${accents[accent]}`}>
        <Icon className="h-5 w-5" />
      </div>
      <div className="min-w-0">
        <p className="truncate text-sm text-gray-500">{label}</p>
        <p className="text-2xl font-semibold tracking-tight text-white">{value ?? '—'}</p>
      </div>
    </div>
  );
}

function Field({ label, type = 'text', value, onChange, required }) {
  return (
    <div>
      <label className="mb-1.5 block text-sm font-medium text-gray-300">{label}</label>
      <input
        type={type}
        required={required}
        value={value}
        onChange={onChange}
        className="w-full rounded-lg border border-gray-700 bg-gray-950 px-3 py-2 text-sm text-white placeholder:text-gray-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
      />
    </div>
  );
}

function ShieldIcon(props) {
  return (
    <svg {...props} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3z"
      />
    </svg>
  );
}

function BuildingIcon(props) {
  return (
    <svg {...props} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M3 21h18M6 21V5a1 1 0 011-1h10a1 1 0 011 1v16M9 8h1m4 0h1m-6 4h1m4 0h1m-6 4h1m4 0h1"
      />
    </svg>
  );
}

function PulseIcon(props) {
  return (
    <svg {...props} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 12h4l3 8 4-16 3 8h4" />
    </svg>
  );
}

function AcademicCapIcon(props) {
  return (
    <svg {...props} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M12 14l9-5-9-5-9 5 9 5zm0 0l6.16-3.42A12.083 12.083 0 0121 15.5V19a1 1 0 01-.55.9L12 24l-8.45-4.1A1 1 0 013 19v-3.5c0-1.98.616-3.856 1.84-5.42L12 14z"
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
        d="M17 20h5v-2a4 4 0 00-3-3.87M9 20H4v-2a4 4 0 013-3.87m5-3.13a4 4 0 100-8 4 4 0 000 8zm6 1a4 4 0 10-1.13-7.84M7 10a4 4 0 111.13-7.84"
      />
    </svg>
  );
}

function KeyIcon(props) {
  return (
    <svg {...props} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M15 7a2 2 0 012 2m4 0a6 6 0 11-11.31 2.69L3 18v3h3l6.31-6.31A6 6 0 0121 9z"
      />
    </svg>
  );
}
