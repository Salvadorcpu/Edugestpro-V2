import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { fetchClasses } from '../api/classes';
import { fetchCandidates, applyPromotions } from '../api/promotions';
import PageHeader from '../components/ui/PageHeader';
import Card from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import EmptyState from '../components/ui/EmptyState';
import Spinner from '../components/ui/Spinner';
import Select from '../components/ui/Select';
import { TrendingUpIcon } from '../components/icons';

const DECISION_LABELS = {
  promoted: { label: 'Promu(e)', variant: 'green' },
  repeated: { label: 'Redouble', variant: 'amber' },
  withdrawn: { label: "Quitte l'établissement", variant: 'red' },
};

export default function PromotionPage() {
  const { user } = useAuth();
  if (user?.role !== 'admin') {
    return (
      <Card padded className="text-sm text-gray-600">
        Cette section est réservée aux administrateurs.
      </Card>
    );
  }
  return <AdminPromotionView />;
}

function AdminPromotionView() {
  const [classes, setClasses] = useState([]);
  const [loadingClasses, setLoadingClasses] = useState(true);
  const [error, setError] = useState(null);

  const [sourceClassId, setSourceClassId] = useState('');
  const [klass, setKlass] = useState(null);
  const [candidates, setCandidates] = useState([]);
  const [loadingCandidates, setLoadingCandidates] = useState(false);

  const [defaultPromotedClassId, setDefaultPromotedClassId] = useState('');
  const [defaultRepeatedClassId, setDefaultRepeatedClassId] = useState('');
  const [rows, setRows] = useState({});

  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);

  useEffect(() => {
    fetchClasses()
      .then(setClasses)
      .catch((err) => setError(err.message))
      .finally(() => setLoadingClasses(false));
  }, []);

  async function handleSelectClass(id) {
    setSourceClassId(id);
    setResult(null);
    setError(null);
    if (!id) {
      setCandidates([]);
      setKlass(null);
      return;
    }
    setLoadingCandidates(true);
    try {
      const data = await fetchCandidates(id);
      setKlass(data.class);
      setCandidates(data.candidates);
      const initialRows = {};
      data.candidates.forEach((c) => {
        initialRows[c.id] = {
          decision: c.existing_decision || c.suggested_decision || 'promoted',
          to_class_id: c.existing_to_class_id || '',
        };
      });
      setRows(initialRows);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingCandidates(false);
    }
  }

  function updateRow(studentId, field, value) {
    setRows((prev) => ({ ...prev, [studentId]: { ...prev[studentId], [field]: value } }));
  }

  function applyDefaultToAll(decision, targetClassId) {
    if (!targetClassId) return;
    setRows((prev) => {
      const next = { ...prev };
      for (const c of candidates) {
        if (next[c.id]?.decision === decision) {
          next[c.id] = { ...next[c.id], to_class_id: targetClassId };
        }
      }
      return next;
    });
  }

  async function handleSubmit() {
    setSubmitting(true);
    setError(null);
    setResult(null);
    try {
      const decisions = candidates.map((c) => ({
        student_id: c.id,
        decision: rows[c.id].decision,
        to_class_id: rows[c.id].decision === 'withdrawn' ? undefined : rows[c.id].to_class_id || undefined,
      }));
      const invalidMissingClass = decisions.find((d) => d.decision !== 'withdrawn' && !d.to_class_id);
      if (invalidMissingClass) {
        setError('Chaque élève promu ou redoublant doit avoir une classe de destination.');
        setSubmitting(false);
        return;
      }
      const data = await applyPromotions({ from_class_id: sourceClassId, decisions });
      setResult(data);
      handleSelectClass(sourceClassId);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  const counts = candidates.reduce(
    (acc, c) => {
      const d = rows[c.id]?.decision;
      if (d) acc[d] = (acc[d] || 0) + 1;
      return acc;
    },
    { promoted: 0, repeated: 0, withdrawn: 0 }
  );

  return (
    <div>
      <PageHeader
        title="Passage de classe"
        description="Décidez, pour chaque élève, du passage en classe supérieure, du redoublement ou du départ, en fin d'année."
        icon={TrendingUpIcon}
        accent="emerald"
      />

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      <Card padded className="mt-6">
        <Select
          label="Classe source"
          value={sourceClassId}
          onChange={(e) => handleSelectClass(e.target.value)}
          className="max-w-xs"
        >
          <option value="">— Choisir une classe —</option>
          {classes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} ({c.academic_year})
            </option>
          ))}
        </Select>
      </Card>

      {loadingClasses && (
        <div className="mt-6 flex justify-center p-10">
          <Spinner className="h-6 w-6 text-emerald-500" />
        </div>
      )}

      {sourceClassId && (
        <Card padded className="mt-6">
          {loadingCandidates ? (
            <div className="flex justify-center p-10">
              <Spinner className="h-6 w-6 text-emerald-500" />
            </div>
          ) : candidates.length === 0 ? (
            <EmptyState icon={TrendingUpIcon} title="Aucun élève actif dans cette classe" />
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 border-b border-gray-100 pb-4 sm:grid-cols-2">
                <div className="flex items-end gap-2">
                  <Select
                    label={`Classe de destination — Promus (${counts.promoted})`}
                    value={defaultPromotedClassId}
                    onChange={(e) => setDefaultPromotedClassId(e.target.value)}
                  >
                    <option value="">—</option>
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.academic_year})
                      </option>
                    ))}
                  </Select>
                  <button
                    type="button"
                    onClick={() => applyDefaultToAll('promoted', defaultPromotedClassId)}
                    className="flex-none rounded-md border border-gray-300 px-3 py-2.5 text-sm text-gray-700 hover:bg-gray-50"
                  >
                    Appliquer
                  </button>
                </div>
                <div className="flex items-end gap-2">
                  <Select
                    label={`Classe de destination — Redoublants (${counts.repeated})`}
                    value={defaultRepeatedClassId}
                    onChange={(e) => setDefaultRepeatedClassId(e.target.value)}
                  >
                    <option value="">—</option>
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.academic_year})
                      </option>
                    ))}
                  </Select>
                  <button
                    type="button"
                    onClick={() => applyDefaultToAll('repeated', defaultRepeatedClassId)}
                    className="flex-none rounded-md border border-gray-300 px-3 py-2.5 text-sm text-gray-700 hover:bg-gray-50"
                  >
                    Appliquer
                  </button>
                </div>
              </div>

              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[760px] text-left text-sm">
                  <thead className="border-b border-gray-200 text-xs uppercase text-gray-500">
                    <tr>
                      <th className="py-2 pr-2">Élève</th>
                      <th className="py-2 pr-2 text-right">Moyenne annuelle</th>
                      <th className="py-2 pr-2">Décision</th>
                      <th className="py-2 pr-2">Classe de destination</th>
                    </tr>
                  </thead>
                  <tbody>
                    {candidates.map((c) => {
                      const row = rows[c.id] || {};
                      return (
                        <tr key={c.id} className="border-b border-gray-100">
                          <td className="py-2 pr-2">
                            <p className="font-medium text-gray-900">
                              {c.first_name} {c.last_name}
                            </p>
                            {c.existing_decision && (
                              <Badge variant="gray" className="mt-0.5">
                                Déjà décidé
                              </Badge>
                            )}
                          </td>
                          <td className="py-2 pr-2 text-right text-gray-700">
                            {c.annual_average !== null ? c.annual_average.toFixed(2) : '—'}
                          </td>
                          <td className="py-2 pr-2">
                            <select
                              value={row.decision || 'promoted'}
                              onChange={(e) => updateRow(c.id, 'decision', e.target.value)}
                              className="rounded-md border border-gray-300 px-2 py-1.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                            >
                              <option value="promoted">Promu(e)</option>
                              <option value="repeated">Redouble</option>
                              <option value="withdrawn">Quitte l'établissement</option>
                            </select>
                          </td>
                          <td className="py-2 pr-2">
                            {row.decision === 'withdrawn' ? (
                              <span className="text-gray-400">—</span>
                            ) : (
                              <select
                                value={row.to_class_id || ''}
                                onChange={(e) => updateRow(c.id, 'to_class_id', e.target.value)}
                                className="w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                              >
                                <option value="">— Choisir —</option>
                                {classes.map((cl) => (
                                  <option key={cl.id} value={cl.id}>
                                    {cl.name} ({cl.academic_year})
                                  </option>
                                ))}
                              </select>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {result && (
                <p className="mt-4 text-sm font-medium text-emerald-700">
                  {result.length} décision{result.length > 1 ? 's' : ''} enregistrée{result.length > 1 ? 's' : ''}.
                </p>
              )}

              <button
                type="button"
                onClick={handleSubmit}
                disabled={submitting}
                className="mt-6 flex items-center gap-2 rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {submitting && <Spinner className="h-4 w-4" />}
                {submitting ? 'Enregistrement...' : 'Confirmer les décisions'}
              </button>
            </>
          )}
        </Card>
      )}
    </div>
  );
}
