import { Fragment, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { fetchStaff, createStaff, updateStaff, fetchParentChildren } from '../api/users';
import { fetchClasses } from '../api/classes';
import PageHeader from '../components/ui/PageHeader';
import Card from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import EmptyState from '../components/ui/EmptyState';
import Spinner from '../components/ui/Spinner';
import TextField from '../components/ui/TextField';
import Select from '../components/ui/Select';

const emptyForm = { full_name: '', email: '', phone: '' };

export default function StaffRolePage({ role, title, description, icon, createLabel, emptyTitle }) {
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
  const [classes, setClasses] = useState([]);
  const [children, setChildren] = useState({});

  useEffect(() => {
    if (!isAdmin) return;
    loadData();
    if (role === 'parent') {
      fetchClasses()
        .then(setClasses)
        .catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role]);

  async function loadData() {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchStaff({ role });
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
      const result = await createStaff({ ...form, role });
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
      `Un compte a été créé pour vous.`,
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
    if (role === 'parent' && !children[member.id]) {
      fetchParentChildren(member.id)
        .then((data) => setChildren((prev) => ({ ...prev, [member.id]: data })))
        .catch((err) => setError(err.message));
    }
  }

  function classNameFor(classId) {
    return classes.find((c) => c.id === classId)?.name ?? '—';
  }

  async function handleSaveEdit(member) {
    setBusyId(member.id);
    setError(null);
    try {
      const updated = await updateStaff(member.id, editForm);
      setStaff((prev) => prev.map((s) => (s.id === member.id ? updated : s)));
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
        title={title}
        description={description}
        icon={icon}
        action={
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="w-full rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 sm:w-auto"
          >
            {showForm ? 'Fermer' : createLabel}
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
            Ce mot de passe ne sera plus affiché après avoir fermé ce message. Le compte devra le changer à sa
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
              Un mot de passe temporaire sera généré automatiquement ; la personne devra le changer à sa première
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
              {submitting ? 'Création...' : createLabel}
            </button>
          </form>
        </Card>
      )}

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      <Card className="mt-4">
        {loading ? (
          <div className="flex justify-center p-10">
            <Spinner className="h-6 w-6 text-indigo-500" />
          </div>
        ) : staff.length === 0 ? (
          <EmptyState icon={icon} title={emptyTitle} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead className="border-b border-gray-200 bg-gray-50 text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-4 py-3">Nom</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Statut</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {staff.map((member) => (
                  <Fragment key={member.id}>
                    <tr className="border-b border-gray-100 last:border-0">
                      <td className="px-4 py-3 font-medium text-gray-900">{member.full_name}</td>
                      <td className="px-4 py-3 text-gray-600">{member.email}</td>
                      <td className="px-4 py-3">
                        <Badge variant={member.is_active ? 'green' : 'gray'}>
                          {member.is_active ? 'Actif' : 'Inactif'}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => toggleExpand(member)}
                          className="text-sm font-medium text-indigo-600 hover:underline"
                        >
                          {expandedId === member.id ? 'Fermer' : 'Modifier'}
                        </button>
                      </td>
                    </tr>
                    {expandedId === member.id && (
                      <tr className="border-b border-gray-100 bg-gray-50 last:border-0">
                        <td colSpan={4} className="px-4 py-4">
                          {role === 'parent' && (
                            <div className="mb-4">
                              <h3 className="text-xs font-semibold uppercase text-gray-500">Enfants liés</h3>
                              {!children[member.id] ? (
                                <p className="mt-1 text-sm text-gray-500">Chargement...</p>
                              ) : children[member.id].length === 0 ? (
                                <p className="mt-1 text-sm text-gray-500">Aucun enfant associé à ce compte.</p>
                              ) : (
                                <ul className="mt-1 space-y-1 text-sm text-gray-700">
                                  {children[member.id].map((child) => (
                                    <li key={child.id}>
                                      {child.first_name} {child.last_name}
                                      <span className="text-gray-400"> — {classNameFor(child.class_id)}</span>
                                      {child.relationship && (
                                        <span className="text-gray-400"> ({child.relationship})</span>
                                      )}
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          )}
                          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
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
                          </div>
                          <div className="mt-3 max-w-xs">
                            <TextField
                              label="Nouveau mot de passe (optionnel)"
                              type="password"
                              placeholder="Laisser vide pour ne pas changer"
                              value={editForm.password || ''}
                              onChange={(e) => setEditForm((f) => ({ ...f, password: e.target.value }))}
                            />
                            {editForm.password && (
                              <p className="mt-1 text-xs text-gray-400">
                                Le compte devra changer ce mot de passe à sa prochaine connexion.
                              </p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleSaveEdit(member)}
                            disabled={busyId === member.id}
                            className="mt-3 rounded-md bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
                          >
                            Enregistrer
                          </button>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
