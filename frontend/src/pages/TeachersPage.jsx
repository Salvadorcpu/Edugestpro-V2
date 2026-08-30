import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { fetchStaff, createStaff, updateStaff } from '../api/users';
import PageHeader from '../components/ui/PageHeader';
import Card from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import EmptyState from '../components/ui/EmptyState';
import Spinner from '../components/ui/Spinner';
import TextField from '../components/ui/TextField';
import Select from '../components/ui/Select';
import { BriefcaseIcon, MailIcon } from '../components/icons';

const emptyForm = { full_name: '', email: '', phone: '' };

const BANNER_GRADIENTS = [
  'from-emerald-400 to-teal-600',
  'from-sky-400 to-blue-600',
  'from-violet-400 to-purple-600',
  'from-amber-400 to-orange-600',
  'from-rose-400 to-pink-600',
  'from-cyan-400 to-emerald-600',
];

function initialsFor(name) {
  return (name || '?')
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

function subjectsFor(member) {
  const assignments = member.teacher_classes || [];
  if (assignments.length === 0) return 'Aucune classe assignée';
  const labels = assignments.map((tc) =>
    tc.subject ? `${tc.subject} (${tc.classes?.name || '—'})` : tc.classes?.name || '—'
  );
  return [...new Set(labels)].join(' · ');
}

export default function TeachersPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState(null);
  const [inviteCopied, setInviteCopied] = useState(false);
  const [inviteCopyError, setInviteCopyError] = useState(null);

  const [expandedId, setExpandedId] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    if (!isAdmin) return;
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function loadData() {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchStaff({ role: 'teacher' });
      setStaff(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function updateField(field) {
    return (e) => setForm((f) => ({ ...f, [field]: e.target.value }));
  }

  async function handleCreate(e) {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      const result = await createStaff({ ...form, role: 'teacher' });
      setCreated(result);
      setInviteCopied(false);
      setInviteCopyError(null);
      setForm(emptyForm);
      setShowForm(false);
      await loadData();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCopyInvite() {
    if (!created) return;
    const message = [
      `Bienvenue sur EduGestPro !`,
      ``,
      `Un compte enseignant a été créé pour vous.`,
      ``,
      `Email : ${created.email}`,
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

  function toggleExpand(member) {
    if (expandedId === member.id) {
      setExpandedId(null);
      return;
    }
    setExpandedId(member.id);
    setEditForm({ full_name: member.full_name, phone: member.phone || '', is_active: member.is_active, password: '' });
  }

  async function handleSaveEdit(member) {
    setBusyId(member.id);
    setError(null);
    try {
      const updated = await updateStaff(member.id, editForm);
      setStaff((prev) => prev.map((s) => (s.id === member.id ? { ...updated, teacher_classes: s.teacher_classes } : s)));
      setEditForm((f) => ({ ...f, password: '' }));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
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
        title="Professeurs"
        description="Gérez les comptes du personnel enseignant."
        icon={BriefcaseIcon}
        action={
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="w-full rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 sm:w-auto"
          >
            {showForm ? 'Fermer' : '+ Nouvel enseignant'}
          </button>
        }
      />

      {created && (
        <Card padded className="mt-6 border-emerald-200 bg-emerald-50">
          <p className="text-sm font-medium text-emerald-900">Compte de {created.full_name} créé.</p>
          <p className="mt-1 text-sm text-emerald-800">
            Email : {created.email} — mot de passe temporaire :{' '}
            <span className="font-mono font-semibold">{created.temporary_password}</span>
          </p>
          <p className="mt-1 text-xs text-emerald-700">
            Ce mot de passe ne sera plus affiché après avoir fermé ce message. L'enseignant devra le changer à sa
            première connexion.
          </p>
          <div className="mt-3 flex items-center gap-3">
            <button
              type="button"
              onClick={handleCopyInvite}
              className="rounded-md border border-emerald-300 px-3 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-100"
            >
              {inviteCopied ? 'Copié !' : "Copier le message d'invitation"}
            </button>
            <button
              type="button"
              onClick={() => setCreated(null)}
              className="text-xs font-medium text-emerald-700 hover:underline"
            >
              Fermer
            </button>
          </div>
          {inviteCopyError && (
            <div className="mt-3">
              <p className="mb-1 text-xs text-amber-700">
                Copie automatique indisponible — sélectionnez le texte ci-dessous et copiez-le manuellement.
              </p>
              <textarea
                readOnly
                value={inviteCopyError}
                onFocus={(e) => e.target.select()}
                rows={6}
                className="w-full rounded-md border border-emerald-300 bg-white px-3 py-2 font-mono text-xs text-emerald-900"
              />
            </div>
          )}
        </Card>
      )}

      {showForm && (
        <Card padded className="mt-6">
          <form onSubmit={handleCreate} className="space-y-4">
            <TextField label="Nom complet" value={form.full_name} onChange={updateField('full_name')} required />
            <TextField label="Email" type="email" value={form.email} onChange={updateField('email')} required />
            <p className="text-xs text-gray-500">
              Un mot de passe temporaire sera généré automatiquement ; l'enseignant devra le changer à sa première
              connexion.
            </p>
            <TextField label="Téléphone" value={form.phone} onChange={updateField('phone')} />

            {formError && <p className="text-sm text-red-600">{formError}</p>}

            <button
              type="submit"
              disabled={submitting}
              className="flex items-center gap-2 rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {submitting && <Spinner className="h-4 w-4" />}
              {submitting ? 'Création...' : '+ Nouvel enseignant'}
            </button>
          </form>
        </Card>
      )}

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      {loading ? (
        <div className="mt-6 flex justify-center p-10">
          <Spinner className="h-6 w-6 text-indigo-500" />
        </div>
      ) : staff.length === 0 ? (
        <Card className="mt-6">
          <EmptyState icon={BriefcaseIcon} title="Aucun enseignant pour le moment" />
        </Card>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {staff.map((member, index) => {
            const gradient = BANNER_GRADIENTS[index % BANNER_GRADIENTS.length];
            const expanded = expandedId === member.id;
            return (
              <Card key={member.id}>
                <div className={`h-20 rounded-t-2xl bg-gradient-to-br ${gradient}`} />
                <div className="-mt-10 flex flex-col items-center px-4 pb-5 text-center">
                  <div className="flex h-20 w-20 items-center justify-center rounded-full bg-white text-lg font-semibold text-gray-700 ring-4 ring-white shadow-sm">
                    {initialsFor(member.full_name)}
                  </div>
                  <p className="mt-3 text-base font-semibold text-gray-900">{member.full_name}</p>
                  <p className="mt-0.5 text-sm text-gray-500">{subjectsFor(member)}</p>
                  <Badge variant={member.is_active ? 'green' : 'gray'} className="mt-2">
                    {member.is_active ? 'Actif' : 'Inactif'}
                  </Badge>

                  <div className="mt-4 flex w-full gap-2">
                    <a
                      href={`mailto:${member.email}`}
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-md border border-indigo-200 px-3 py-1.5 text-sm font-medium text-indigo-600 hover:bg-indigo-50"
                    >
                      <MailIcon className="h-4 w-4" />
                      Contact
                    </a>
                    <button
                      type="button"
                      onClick={() => toggleExpand(member)}
                      className="flex-1 rounded-md border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
                    >
                      {expanded ? 'Fermer' : 'Gérer'}
                    </button>
                  </div>

                  {expanded && (
                    <div className="mt-4 w-full space-y-3 border-t border-gray-100 pt-4 text-left">
                      <TextField
                        label="Nom complet"
                        value={editForm.full_name}
                        onChange={(e) => setEditForm((f) => ({ ...f, full_name: e.target.value }))}
                      />
                      <TextField
                        label="Téléphone"
                        value={editForm.phone}
                        onChange={(e) => setEditForm((f) => ({ ...f, phone: e.target.value }))}
                      />
                      <Select
                        label="Statut"
                        value={editForm.is_active ? 'active' : 'inactive'}
                        onChange={(e) => setEditForm((f) => ({ ...f, is_active: e.target.value === 'active' }))}
                      >
                        <option value="active">Actif</option>
                        <option value="inactive">Inactif</option>
                      </Select>
                      <div>
                        <TextField
                          label="Nouveau mot de passe (optionnel)"
                          type="password"
                          placeholder="Laisser vide pour ne pas changer"
                          value={editForm.password || ''}
                          onChange={(e) => setEditForm((f) => ({ ...f, password: e.target.value }))}
                        />
                        {editForm.password && (
                          <p className="mt-1 text-xs text-gray-400">
                            L'enseignant devra changer ce mot de passe à sa prochaine connexion.
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleSaveEdit(member)}
                        disabled={busyId === member.id}
                        className="w-full rounded-md bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
                      >
                        Enregistrer
                      </button>
                    </div>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
