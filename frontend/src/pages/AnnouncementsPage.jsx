import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { fetchAnnouncements, createAnnouncement, deleteAnnouncement } from '../api/announcements';
import PageHeader from '../components/ui/PageHeader';
import Card from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import EmptyState from '../components/ui/EmptyState';
import Spinner from '../components/ui/Spinner';
import TextField from '../components/ui/TextField';
import Select from '../components/ui/Select';
import { MegaphoneIcon } from '../components/icons';

const emptyForm = { title: '', content: '', audience: 'all' };

const AUDIENCE_LABELS = {
  all: 'Tout le monde',
  teacher: 'Enseignants',
  parent: 'Parents',
};

const AUDIENCE_VARIANTS = {
  all: 'indigo',
  teacher: 'green',
  parent: 'amber',
};

function formatDate(value) {
  return new Date(value).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
}

export default function AnnouncementsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function loadData() {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAnnouncements();
      setAnnouncements(data);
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
      await createAnnouncement(form);
      setForm(emptyForm);
      setShowForm(false);
      await loadData();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id) {
    setBusyId(id);
    setError(null);
    try {
      await deleteAnnouncement(id);
      setAnnouncements((prev) => prev.filter((a) => a.id !== id));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      <PageHeader
        title="Annonces"
        description={
          isAdmin
            ? "Publiez des informations pour toute l'école, ou ciblez uniquement les enseignants ou les parents."
            : "Informations et actualités publiées par l'administration."
        }
        icon={MegaphoneIcon}
        action={
          isAdmin && (
            <button
              type="button"
              onClick={() => setShowForm((v) => !v)}
              className="w-full rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 sm:w-auto"
            >
              {showForm ? 'Fermer' : '+ Nouvelle annonce'}
            </button>
          )
        }
      />

      {isAdmin && showForm && (
        <Card padded className="mt-6">
          <form onSubmit={handleCreate} className="space-y-4">
            <TextField label="Titre" value={form.title} onChange={updateField('title')} required />
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">Contenu</label>
              <textarea
                value={form.content}
                onChange={updateField('content')}
                required
                rows={4}
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 shadow-sm transition placeholder:text-gray-400 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/10"
              />
            </div>
            <Select label="Public cible" value={form.audience} onChange={updateField('audience')} className="max-w-xs">
              <option value="all">Tout le monde</option>
              <option value="teacher">Enseignants uniquement</option>
              <option value="parent">Parents uniquement</option>
            </Select>

            {formError && <p className="text-sm text-red-600">{formError}</p>}

            <button
              type="submit"
              disabled={submitting}
              className="flex items-center gap-2 rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {submitting && <Spinner className="h-4 w-4" />}
              {submitting ? 'Publication...' : 'Publier'}
            </button>
          </form>
        </Card>
      )}

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      {loading ? (
        <div className="mt-6 flex justify-center p-10">
          <Spinner className="h-6 w-6 text-indigo-500" />
        </div>
      ) : announcements.length === 0 ? (
        <Card className="mt-6">
          <EmptyState icon={MegaphoneIcon} title="Aucune annonce pour le moment" />
        </Card>
      ) : (
        <div className="mt-6 space-y-4">
          {announcements.map((a) => (
            <Card key={a.id} padded>
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-semibold text-gray-900">{a.title}</h3>
                    <Badge variant={AUDIENCE_VARIANTS[a.audience]}>{AUDIENCE_LABELS[a.audience]}</Badge>
                  </div>
                  <p className="mt-2 whitespace-pre-wrap text-sm text-gray-600">{a.content}</p>
                  <p className="mt-3 text-xs text-gray-400">
                    Publié le {formatDate(a.created_at)}
                    {a.users?.full_name ? ` par ${a.users.full_name}` : ''}
                  </p>
                </div>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => handleDelete(a.id)}
                    disabled={busyId === a.id}
                    className="flex-none rounded-md border border-gray-200 px-3 py-1.5 text-sm font-medium text-gray-600 hover:bg-gray-50 disabled:opacity-50"
                  >
                    Supprimer
                  </button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
