import { Fragment, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  fetchInventoryItems,
  createInventoryItem,
  updateInventoryItem,
  deleteInventoryItem,
  createInventoryMovement,
  fetchInventoryMovements,
} from '../api/inventory';
import PageHeader from '../components/ui/PageHeader';
import Card from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import EmptyState from '../components/ui/EmptyState';
import Spinner from '../components/ui/Spinner';
import TextField from '../components/ui/TextField';
import Select from '../components/ui/Select';
import { BoxIcon } from '../components/icons';

const emptyForm = { name: '', category: '', unit: '', quantity: '0', min_threshold: '0', notes: '' };
const emptyMovement = { type: 'in', quantity: '', reason: '' };

export default function InventoryPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [lowStockOnly, setLowStockOnly] = useState(false);

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [expandedId, setExpandedId] = useState(null);
  const [movements, setMovements] = useState({});
  const [movementForm, setMovementForm] = useState(emptyMovement);
  const [movementError, setMovementError] = useState(null);
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    if (!isAdmin) return;
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lowStockOnly]);

  async function loadData() {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchInventoryItems(lowStockOnly ? { low_stock: 'true' } : {});
      setItems(data);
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
      await createInventoryItem(form);
      setForm(emptyForm);
      setShowForm(false);
      await loadData();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleExpand(item) {
    if (expandedId === item.id) {
      setExpandedId(null);
      return;
    }
    setExpandedId(item.id);
    setMovementError(null);
    setMovementForm(emptyMovement);
    if (!movements[item.id]) {
      try {
        const data = await fetchInventoryMovements(item.id);
        setMovements((prev) => ({ ...prev, [item.id]: data }));
      } catch (err) {
        setError(err.message);
      }
    }
  }

  async function handleAddMovement(item) {
    setMovementError(null);
    if (!movementForm.quantity || Number(movementForm.quantity) <= 0) {
      setMovementError('Indiquez une quantité valide');
      return;
    }
    setBusyId(item.id);
    try {
      const result = await createInventoryMovement(item.id, movementForm);
      setItems((prev) => prev.map((i) => (i.id === item.id ? result.item : i)));
      setMovements((prev) => ({ ...prev, [item.id]: [result.movement, ...(prev[item.id] || [])] }));
      setMovementForm(emptyMovement);
    } catch (err) {
      setMovementError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(item) {
    setBusyId(item.id);
    setError(null);
    try {
      await deleteInventoryItem(item.id);
      setItems((prev) => prev.filter((i) => i.id !== item.id));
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

  const filteredItems = searchQuery
    ? items.filter((i) => i.name.toLowerCase().includes(searchQuery.toLowerCase()))
    : items;

  return (
    <div>
      <PageHeader
        title="Logistique"
        description="Suivez le stock de fournitures et de matériel de l'établissement."
        icon={BoxIcon}
        action={
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="w-full rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 sm:w-auto"
          >
            {showForm ? 'Fermer' : '+ Nouvel article'}
          </button>
        }
      />

      {showForm && (
        <Card padded className="mt-6">
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <TextField label="Nom de l'article" value={form.name} onChange={updateField('name')} required />
              <TextField label="Catégorie (optionnel)" value={form.category} onChange={updateField('category')} />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <TextField label="Unité (ex: boîte, ramette)" value={form.unit} onChange={updateField('unit')} />
              <TextField
                label="Quantité initiale"
                type="number"
                min="0"
                value={form.quantity}
                onChange={updateField('quantity')}
              />
              <TextField
                label="Seuil d'alerte"
                type="number"
                min="0"
                value={form.min_threshold}
                onChange={updateField('min_threshold')}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">Notes (optionnel)</label>
              <textarea
                value={form.notes}
                onChange={updateField('notes')}
                rows={2}
                className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/10"
              />
            </div>

            {formError && <p className="text-sm text-red-600">{formError}</p>}

            <button
              type="submit"
              disabled={submitting}
              className="flex items-center gap-2 rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {submitting && <Spinner className="h-4 w-4" />}
              {submitting ? 'Ajout...' : "Ajouter l'article"}
            </button>
          </form>
        </Card>
      )}

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <input
          type="text"
          placeholder="Rechercher un article..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full max-w-xs rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/10"
        />
        <button
          type="button"
          onClick={() => setLowStockOnly((v) => !v)}
          className={`rounded-full px-3 py-1 text-xs font-medium ${
            lowStockOnly ? 'bg-red-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
          }`}
        >
          Stock faible uniquement
        </button>
      </div>

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      <Card className="mt-4">
        {loading ? (
          <div className="flex justify-center p-10">
            <Spinner className="h-6 w-6 text-indigo-500" />
          </div>
        ) : filteredItems.length === 0 ? (
          <EmptyState icon={BoxIcon} title="Aucun article pour le moment" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b border-gray-200 bg-gray-50 text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-4 py-3">Article</th>
                  <th className="px-4 py-3">Catégorie</th>
                  <th className="px-4 py-3">Quantité</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {filteredItems.map((item) => {
                  const isLow = Number(item.quantity) <= Number(item.min_threshold);
                  const expanded = expandedId === item.id;
                  return (
                    <Fragment key={item.id}>
                      <tr className="border-b border-gray-100 last:border-0">
                        <td className="px-4 py-3 font-medium text-gray-900">{item.name}</td>
                        <td className="px-4 py-3 text-gray-600">{item.category || '—'}</td>
                        <td className="px-4 py-3">
                          <Badge variant={isLow ? 'red' : 'green'}>
                            {item.quantity} {item.unit || ''}
                          </Badge>
                          {isLow && <span className="ml-2 text-xs text-red-500">Stock faible</span>}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => toggleExpand(item)}
                            className="text-sm font-medium text-indigo-600 hover:underline"
                          >
                            {expanded ? 'Fermer' : 'Gérer'}
                          </button>
                        </td>
                      </tr>
                      {expanded && (
                        <tr className="border-b border-gray-100 bg-gray-50 last:border-0">
                          <td colSpan={4} className="px-4 py-4">
                            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                              <div>
                                <h3 className="text-xs font-semibold uppercase text-gray-500">
                                  Enregistrer un mouvement
                                </h3>
                                <div className="mt-2 space-y-2">
                                  <div className="flex gap-2">
                                    <select
                                      value={movementForm.type}
                                      onChange={(e) => setMovementForm((f) => ({ ...f, type: e.target.value }))}
                                      className="rounded-md border border-gray-300 px-2 py-1.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                                    >
                                      <option value="in">Entrée</option>
                                      <option value="out">Sortie</option>
                                    </select>
                                    <input
                                      type="number"
                                      min="0"
                                      step="0.01"
                                      placeholder="Quantité"
                                      value={movementForm.quantity}
                                      onChange={(e) =>
                                        setMovementForm((f) => ({ ...f, quantity: e.target.value }))
                                      }
                                      className="w-28 rounded-md border border-gray-300 px-2 py-1.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                                    />
                                  </div>
                                  <input
                                    type="text"
                                    placeholder="Raison (optionnel)"
                                    value={movementForm.reason}
                                    onChange={(e) => setMovementForm((f) => ({ ...f, reason: e.target.value }))}
                                    className="w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                                  />
                                  {movementError && <p className="text-xs text-red-600">{movementError}</p>}
                                  <div className="flex gap-2">
                                    <button
                                      type="button"
                                      onClick={() => handleAddMovement(item)}
                                      disabled={busyId === item.id}
                                      className="rounded-md bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
                                    >
                                      Enregistrer
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDelete(item)}
                                      disabled={busyId === item.id}
                                      className="rounded-md border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-100 disabled:opacity-50"
                                    >
                                      Supprimer l'article
                                    </button>
                                  </div>
                                </div>
                              </div>

                              <div>
                                <h3 className="text-xs font-semibold uppercase text-gray-500">Historique</h3>
                                {!movements[item.id] ? (
                                  <p className="mt-1 text-sm text-gray-500">Chargement...</p>
                                ) : movements[item.id].length === 0 ? (
                                  <p className="mt-1 text-sm text-gray-500">Aucun mouvement enregistré.</p>
                                ) : (
                                  <ul className="mt-1 max-h-48 space-y-1 overflow-y-auto text-sm text-gray-700">
                                    {movements[item.id].map((m) => (
                                      <li key={m.id}>
                                        <span className={m.type === 'in' ? 'text-emerald-600' : 'text-red-600'}>
                                          {m.type === 'in' ? '+' : '-'}
                                          {m.quantity}
                                        </span>{' '}
                                        {m.reason ? `— ${m.reason}` : ''}{' '}
                                        <span className="text-xs text-gray-400">
                                          ({m.users?.full_name || 'Système'})
                                        </span>
                                      </li>
                                    ))}
                                  </ul>
                                )}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
