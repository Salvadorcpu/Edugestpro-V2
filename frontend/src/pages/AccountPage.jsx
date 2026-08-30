import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { updatePassword } from '../api/auth';
import PageHeader from '../components/ui/PageHeader';
import Card from '../components/ui/Card';
import TextField from '../components/ui/TextField';
import Spinner from '../components/ui/Spinner';
import { KeyIcon } from '../components/icons';

export default function AccountPage() {
  const { user, refreshUser } = useAuth();
  const [form, setForm] = useState({ current_password: '', new_password: '', confirm_password: '' });
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  function updateField(field) {
    return (e) => setForm((f) => ({ ...f, [field]: e.target.value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setSuccess(false);

    if (form.new_password !== form.confirm_password) {
      setError('Les deux mots de passe ne correspondent pas');
      return;
    }

    setSubmitting(true);
    try {
      await updatePassword({ current_password: form.current_password, new_password: form.new_password });
      setForm({ current_password: '', new_password: '', confirm_password: '' });
      setSuccess(true);
      await refreshUser();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <PageHeader title="Mon compte" description="Gérez vos informations de connexion." icon={KeyIcon} />

      {user?.must_change_password && (
        <div className="mt-6 max-w-md rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Pour des raisons de sécurité, vous devez changer votre mot de passe temporaire avant de continuer.
        </div>
      )}

      <Card padded className="mt-6 max-w-md">
        <h2 className="text-sm font-semibold text-gray-900">Identité</h2>
        <p className="mt-1 text-sm text-gray-600">{user?.full_name}</p>
        <p className="text-sm text-gray-500">{user?.email}</p>

        <h2 className="mt-6 border-t border-gray-100 pt-6 text-sm font-semibold text-gray-900">
          Changer mon mot de passe
        </h2>
        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <TextField
            label="Mot de passe actuel"
            type="password"
            value={form.current_password}
            onChange={updateField('current_password')}
            required
          />
          <TextField
            label="Nouveau mot de passe"
            type="password"
            value={form.new_password}
            onChange={updateField('new_password')}
            required
          />
          <TextField
            label="Confirmer le nouveau mot de passe"
            type="password"
            value={form.confirm_password}
            onChange={updateField('confirm_password')}
            required
          />

          {error && <p className="text-sm text-red-600">{error}</p>}
          {success && <p className="text-sm text-emerald-600">Mot de passe mis à jour avec succès.</p>}

          <button
            type="submit"
            disabled={submitting}
            className="flex items-center gap-2 rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {submitting && <Spinner className="h-4 w-4" />}
            {submitting ? 'Enregistrement...' : 'Enregistrer'}
          </button>
        </form>
      </Card>
    </div>
  );
}
