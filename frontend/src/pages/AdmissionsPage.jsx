import { Fragment, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { fetchClasses } from '../api/classes';
import {
  fetchApplicants,
  createApplicant,
  updateApplicant,
  fetchApplicantResults,
  decideApplicant,
  convertApplicant,
  fetchTests,
  createTest,
  upsertTestResults,
} from '../api/admissions';
import PageHeader from '../components/ui/PageHeader';
import Card from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import EmptyState from '../components/ui/EmptyState';
import Spinner from '../components/ui/Spinner';
import TextField from '../components/ui/TextField';
import Select from '../components/ui/Select';
import { ClipboardIcon } from '../components/icons';
import { fileUrl } from '../api/client';

const STATUS_LABELS = {
  pending: { label: 'En attente', variant: 'gray' },
  admitted: { label: 'Admis', variant: 'green' },
  rejected: { label: 'Refusé', variant: 'red' },
};

const emptyForm = {
  first_name: '',
  last_name: '',
  date_of_birth: '',
  gender: '',
  desired_class_id: '',
  guardian_name: '',
  guardian_phone: '',
  guardian_email: '',
};

export default function AdmissionsPage() {
  const { user } = useAuth();

  const [classes, setClasses] = useState([]);
  const [applicants, setApplicants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [expandedId, setExpandedId] = useState(null);
  const [resultsByApplicant, setResultsByApplicant] = useState({});
  const [scoreInputs, setScoreInputs] = useState({});
  const [busyId, setBusyId] = useState(null);
  const [conversionResult, setConversionResult] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [editError, setEditError] = useState(null);
  const [rejectingId, setRejectingId] = useState(null);
  const [rejectReasonInputs, setRejectReasonInputs] = useState({});

  const isAdmin = user?.role === 'admin';

  useEffect(() => {
    if (!isAdmin) return;
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  async function loadData() {
    setLoading(true);
    setError(null);
    try {
      const [classesData, applicantsData] = await Promise.all([
        fetchClasses(),
        fetchApplicants(statusFilter ? { status: statusFilter } : {}),
      ]);
      setClasses(classesData);
      setApplicants(applicantsData);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function classNameFor(classId) {
    return classes.find((c) => c.id === classId)?.name ?? '—';
  }

  function updateField(field) {
    return (e) => setForm((f) => ({ ...f, [field]: e.target.value }));
  }

  async function handleCreateApplicant(e) {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      const payload = { ...form };
      Object.keys(payload).forEach((key) => {
        if (!payload[key]) delete payload[key];
      });
      await createApplicant(payload);
      setForm(emptyForm);
      setShowForm(false);
      await loadData();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleExpand(applicant) {
    if (expandedId === applicant.id) {
      setExpandedId(null);
      return;
    }
    setExpandedId(applicant.id);
    setEditError(null);
    setEditForm({
      first_name: applicant.first_name,
      last_name: applicant.last_name,
      previous_school: applicant.previous_school || '',
      previous_class: applicant.previous_class || '',
      desired_class_id: applicant.desired_class_id || '',
      guardian_first_name: applicant.guardian_first_name || '',
      guardian_last_name: applicant.guardian_last_name || '',
      guardian_phone: applicant.guardian_phone || '',
      guardian_email: applicant.guardian_email || '',
      guardian_address: applicant.guardian_address || '',
      guardian_relationship: applicant.guardian_relationship || '',
      notes: applicant.notes || '',
    });
    if (!resultsByApplicant[applicant.id]) {
      try {
        const results = await fetchApplicantResults(applicant.id);
        setResultsByApplicant((prev) => ({ ...prev, [applicant.id]: results }));
      } catch (err) {
        setError(err.message);
      }
    }
  }

  async function handleSaveApplicant(applicant) {
    setBusyId(applicant.id);
    setEditError(null);
    try {
      const payload = { ...editForm };
      if (!payload.desired_class_id) payload.desired_class_id = null;
      const updated = await updateApplicant(applicant.id, payload);
      setApplicants((prev) => prev.map((a) => (a.id === applicant.id ? updated : a)));
    } catch (err) {
      setEditError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  async function handleSaveScore(applicant) {
    const rawScore = scoreInputs[applicant.id];
    const score = Number(rawScore);
    if (rawScore === undefined || rawScore === '' || Number.isNaN(score)) return;
    if (!applicant.desired_class_id) {
      setError("Ce candidat n'a pas de classe visée définie, impossible d'enregistrer une note.");
      return;
    }

    setBusyId(applicant.id);
    setError(null);
    try {
      const existingTests = await fetchTests({ class_id: applicant.desired_class_id });
      let testId = existingTests[0]?.id;
      if (!testId) {
        const newTest = await createTest({
          class_id: applicant.desired_class_id,
          title: "Test d'entrée",
          test_date: new Date().toISOString().slice(0, 10),
        });
        testId = newTest.id;
      }

      await upsertTestResults(testId, { results: [{ applicant_id: applicant.id, score }] });
      const results = await fetchApplicantResults(applicant.id);
      setResultsByApplicant((prev) => ({ ...prev, [applicant.id]: results }));
      setScoreInputs((prev) => ({ ...prev, [applicant.id]: '' }));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  async function handleDecision(applicant, status, extra = {}) {
    setBusyId(applicant.id);
    setError(null);
    try {
      const result = await decideApplicant(applicant.id, { status, ...extra });
      setApplicants((prev) => prev.map((a) => (a.id === applicant.id ? result.applicant : a)));
      if (result.student) setConversionResult(result);
      setRejectingId(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  async function handleConvert(applicant) {
    setBusyId(applicant.id);
    setError(null);
    try {
      const result = await convertApplicant(applicant.id);
      setApplicants((prev) => prev.map((a) => (a.id === applicant.id ? result.applicant : a)));
      setConversionResult(result);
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

  const filteredApplicants = searchQuery
    ? applicants.filter((a) =>
        `${a.first_name} ${a.last_name}`.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : applicants;

  return (
    <div>
      <PageHeader
        title="Admissions"
        description="Enregistrez les candidats, notez leur test d'entrée puis décidez de leur admission."
        icon={ClipboardIcon}
        action={
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="w-full rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 sm:w-auto"
          >
            {showForm ? 'Fermer' : '+ Nouveau candidat'}
          </button>
        }
      />

      {conversionResult && (
        <Card padded className="mt-6 border-emerald-200 bg-emerald-50">
          <div className="flex items-start justify-between gap-4">
            <div className="text-sm text-emerald-800">
              <p className="font-medium">
                Élève créé : {conversionResult.student.first_name} {conversionResult.student.last_name}
              </p>
              {conversionResult.parent && (
                <p className="mt-1">
                  Compte parent : <span className="font-mono">{conversionResult.parent.email}</span>
                  {conversionResult.temporary_password && (
                    <>
                      {' '}
                      — mot de passe temporaire :{' '}
                      <span className="font-mono font-semibold">{conversionResult.temporary_password}</span>
                    </>
                  )}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setConversionResult(null)}
              className="flex-none text-emerald-600 hover:text-emerald-800"
            >
              ✕
            </button>
          </div>
        </Card>
      )}

      {showForm && (
        <Card padded className="mt-6">
          <form onSubmit={handleCreateApplicant} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <TextField label="Prénom" value={form.first_name} onChange={updateField('first_name')} required />
              <TextField label="Nom" value={form.last_name} onChange={updateField('last_name')} required />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <TextField
                label="Date de naissance"
                type="date"
                value={form.date_of_birth}
                onChange={updateField('date_of_birth')}
              />
              <TextField label="Genre" value={form.gender} onChange={updateField('gender')} />
            </div>
            <Select label="Classe visée" value={form.desired_class_id} onChange={updateField('desired_class_id')}>
              <option value="">—</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
            <div className="grid grid-cols-1 gap-4 border-t border-gray-100 pt-4 sm:grid-cols-3">
              <TextField label="Nom du tuteur" value={form.guardian_name} onChange={updateField('guardian_name')} />
              <TextField
                label="Téléphone du tuteur"
                value={form.guardian_phone}
                onChange={updateField('guardian_phone')}
              />
              <TextField
                label="Email du tuteur"
                type="email"
                value={form.guardian_email}
                onChange={updateField('guardian_email')}
              />
            </div>

            {formError && <p className="text-sm text-red-600">{formError}</p>}

            <button
              type="submit"
              disabled={submitting}
              className="flex items-center gap-2 rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {submitting && <Spinner className="h-4 w-4" />}
              {submitting ? 'Enregistrement...' : 'Enregistrer le candidat'}
            </button>
          </form>
        </Card>
      )}

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap gap-2">
          {['', 'pending', 'admitted', 'rejected'].map((s) => (
            <button
              key={s || 'all'}
              type="button"
              onClick={() => setStatusFilter(s)}
              className={`rounded-full px-3 py-1 text-xs font-medium ${
                statusFilter === s ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {s ? STATUS_LABELS[s].label : 'Tous'}
            </button>
          ))}
        </div>
        <input
          type="text"
          placeholder="Rechercher un candidat..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full max-w-xs rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/10"
        />
      </div>

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      <Card className="mt-4">
        {loading ? (
          <div className="flex justify-center p-10">
            <Spinner className="h-6 w-6 text-indigo-500" />
          </div>
        ) : filteredApplicants.length === 0 ? (
          <EmptyState icon={ClipboardIcon} title="Aucun candidat pour le moment" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b border-gray-200 bg-gray-50 text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-4 py-3">Candidat</th>
                  <th className="px-4 py-3">Classe visée</th>
                  <th className="px-4 py-3">Statut</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {filteredApplicants.map((applicant) => (
                  <ApplicantRow
                    key={applicant.id}
                    applicant={applicant}
                    className={classNameFor(applicant.desired_class_id)}
                    classes={classes}
                    expanded={expandedId === applicant.id}
                    onToggle={() => toggleExpand(applicant)}
                    results={resultsByApplicant[applicant.id]}
                    scoreValue={scoreInputs[applicant.id] ?? ''}
                    onScoreChange={(v) => setScoreInputs((prev) => ({ ...prev, [applicant.id]: v }))}
                    onSaveScore={() => handleSaveScore(applicant)}
                    onDecision={(status) => handleDecision(applicant, status)}
                    onConvert={() => handleConvert(applicant)}
                    busy={busyId === applicant.id}
                    editForm={editForm}
                    onEditFieldChange={(field, value) => setEditForm((f) => ({ ...f, [field]: value }))}
                    onSaveApplicant={() => handleSaveApplicant(applicant)}
                    editError={editError}
                    rejecting={rejectingId === applicant.id}
                    rejectReason={rejectReasonInputs[applicant.id] ?? ''}
                    onStartReject={() => setRejectingId(applicant.id)}
                    onCancelReject={() => setRejectingId(null)}
                    onRejectReasonChange={(v) => setRejectReasonInputs((prev) => ({ ...prev, [applicant.id]: v }))}
                    onConfirmReject={() =>
                      handleDecision(applicant, 'rejected', {
                        rejection_reason: rejectReasonInputs[applicant.id] || '',
                      })
                    }
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

function ApplicantRow({
  applicant,
  className,
  classes,
  expanded,
  onToggle,
  results,
  scoreValue,
  onScoreChange,
  onSaveScore,
  onDecision,
  onConvert,
  busy,
  editForm,
  onEditFieldChange,
  onSaveApplicant,
  editError,
  rejecting,
  rejectReason,
  onStartReject,
  onCancelReject,
  onRejectReasonChange,
  onConfirmReject,
}) {
  const status = STATUS_LABELS[applicant.status];

  return (
    <>
      <tr className="border-b border-gray-100 last:border-0">
        <td className="px-4 py-3">
          <p className="font-medium text-gray-900">
            {applicant.first_name} {applicant.last_name}
          </p>
          {applicant.guardian_name && <p className="text-xs text-gray-500">Tuteur : {applicant.guardian_name}</p>}
        </td>
        <td className="px-4 py-3 text-gray-600">{className}</td>
        <td className="px-4 py-3">
          <Badge variant={status.variant}>{status.label}</Badge>
          {applicant.converted_student_id && (
            <span className="ml-2 text-xs text-gray-400">(converti en élève)</span>
          )}
        </td>
        <td className="px-4 py-3 text-right">
          <button type="button" onClick={onToggle} className="text-sm font-medium text-indigo-600 hover:underline">
            {expanded ? 'Fermer' : 'Détails'}
          </button>
        </td>
      </tr>
      {expanded && (
        <tr className="border-b border-gray-100 bg-gray-50 last:border-0">
          <td colSpan={4} className="px-4 py-4">
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
              <div>
                <h3 className="text-xs font-semibold uppercase text-gray-500">Modifier les informations</h3>
                <div className="mt-2 space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="Prénom"
                      value={editForm.first_name ?? ''}
                      onChange={(e) => onEditFieldChange('first_name', e.target.value)}
                      className="rounded-md border border-gray-300 px-2 py-1.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    />
                    <input
                      type="text"
                      placeholder="Nom"
                      value={editForm.last_name ?? ''}
                      onChange={(e) => onEditFieldChange('last_name', e.target.value)}
                      className="rounded-md border border-gray-300 px-2 py-1.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="Ancien établissement"
                      value={editForm.previous_school ?? ''}
                      onChange={(e) => onEditFieldChange('previous_school', e.target.value)}
                      className="rounded-md border border-gray-300 px-2 py-1.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    />
                    <input
                      type="text"
                      placeholder="Classe précédente"
                      value={editForm.previous_class ?? ''}
                      onChange={(e) => onEditFieldChange('previous_class', e.target.value)}
                      className="rounded-md border border-gray-300 px-2 py-1.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    />
                  </div>
                  <select
                    value={editForm.desired_class_id ?? ''}
                    onChange={(e) => onEditFieldChange('desired_class_id', e.target.value)}
                    className="w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  >
                    <option value="">— Classe visée —</option>
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <div className="grid grid-cols-2 gap-2 border-t border-gray-200 pt-2">
                    <input
                      type="text"
                      placeholder="Prénom du parent/tuteur"
                      value={editForm.guardian_first_name ?? ''}
                      onChange={(e) => onEditFieldChange('guardian_first_name', e.target.value)}
                      className="rounded-md border border-gray-300 px-2 py-1.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    />
                    <input
                      type="text"
                      placeholder="Nom du parent/tuteur"
                      value={editForm.guardian_last_name ?? ''}
                      onChange={(e) => onEditFieldChange('guardian_last_name', e.target.value)}
                      className="rounded-md border border-gray-300 px-2 py-1.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    />
                  </div>
                  <select
                    value={editForm.guardian_relationship ?? ''}
                    onChange={(e) => onEditFieldChange('guardian_relationship', e.target.value)}
                    className="w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  >
                    <option value="">— Relation avec l'élève —</option>
                    <option value="pere">Père</option>
                    <option value="mere">Mère</option>
                    <option value="tuteur">Tuteur/Tutrice</option>
                  </select>
                  <input
                    type="text"
                    placeholder="Téléphone du parent/tuteur"
                    value={editForm.guardian_phone ?? ''}
                    onChange={(e) => onEditFieldChange('guardian_phone', e.target.value)}
                    className="w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                  <input
                    type="email"
                    placeholder="Email du parent/tuteur"
                    value={editForm.guardian_email ?? ''}
                    onChange={(e) => onEditFieldChange('guardian_email', e.target.value)}
                    className="w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                  <input
                    type="text"
                    placeholder="Adresse du parent/tuteur"
                    value={editForm.guardian_address ?? ''}
                    onChange={(e) => onEditFieldChange('guardian_address', e.target.value)}
                    className="w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                  <textarea
                    placeholder="Notes internes"
                    value={editForm.notes ?? ''}
                    onChange={(e) => onEditFieldChange('notes', e.target.value)}
                    rows={2}
                    className="w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                  {editError && <p className="text-xs text-red-600">{editError}</p>}
                  <button
                    type="button"
                    onClick={onSaveApplicant}
                    disabled={busy}
                    className="rounded-md bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
                  >
                    Enregistrer
                  </button>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold uppercase text-gray-500">Résultats du test</h3>
                {!results ? (
                  <p className="mt-1 text-sm text-gray-500">Chargement...</p>
                ) : results.length === 0 ? (
                  <p className="mt-1 text-sm text-gray-500">Aucune note enregistrée.</p>
                ) : (
                  <ul className="mt-1 space-y-1 text-sm text-gray-700">
                    {results.map((r) => (
                      <li key={r.id}>
                        {r.admission_tests.title} — {r.score}/{r.admission_tests.max_score}
                      </li>
                    ))}
                  </ul>
                )}

                {applicant.status === 'pending' && (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      placeholder="Note /20"
                      value={scoreValue}
                      onChange={(e) => onScoreChange(e.target.value)}
                      className="w-28 rounded-md border border-gray-300 px-2 py-1.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    />
                    <button
                      type="button"
                      onClick={onSaveScore}
                      disabled={busy}
                      className="rounded-md border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-100 disabled:opacity-50"
                    >
                      Enregistrer la note
                    </button>
                  </div>
                )}
              </div>

              <div>
                <h3 className="text-xs font-semibold uppercase text-gray-500">Décision</h3>
                {applicant.status === 'pending' && (
                  <div className="mt-2 space-y-2">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => onDecision('admitted')}
                        disabled={busy}
                        className="rounded-md bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        Admettre
                      </button>
                      {!rejecting && (
                        <button
                          type="button"
                          onClick={onStartReject}
                          disabled={busy}
                          className="rounded-md bg-red-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
                        >
                          Refuser
                        </button>
                      )}
                    </div>
                    {rejecting && (
                      <div className="space-y-2 rounded-md border border-red-200 bg-red-50 p-3">
                        <textarea
                          placeholder="Raison du refus (obligatoire)"
                          value={rejectReason}
                          onChange={(e) => onRejectReasonChange(e.target.value)}
                          rows={2}
                          className="w-full rounded-md border border-red-300 px-2 py-1.5 text-sm focus:border-red-500 focus:outline-none focus:ring-1 focus:ring-red-500"
                        />
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={onConfirmReject}
                            disabled={busy || !rejectReason.trim()}
                            className="rounded-md bg-red-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
                          >
                            Confirmer le refus
                          </button>
                          <button
                            type="button"
                            onClick={onCancelReject}
                            className="rounded-md border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
                          >
                            Annuler
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
                {applicant.status === 'admitted' && !applicant.converted_student_id && (
                  <button
                    type="button"
                    onClick={onConvert}
                    disabled={busy}
                    className="mt-2 rounded-md bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
                  >
                    Convertir en élève
                  </button>
                )}
                {applicant.status === 'rejected' && (
                  <div className="mt-2 text-sm text-gray-500">
                    <p>Candidat refusé.</p>
                    {applicant.rejection_reason && (
                      <p className="mt-1 text-gray-600">Raison : {applicant.rejection_reason}</p>
                    )}
                  </div>
                )}

                {applicant.applicant_documents?.length > 0 && (
                  <div className="mt-4 border-t border-gray-200 pt-3">
                    <h3 className="text-xs font-semibold uppercase text-gray-500">Documents</h3>
                    <ul className="mt-1 space-y-1">
                      {applicant.applicant_documents.map((doc) =>
                        doc.file_url ? (
                          <li key={doc.id}>
                            <a
                              href={fileUrl(doc.file_url)}
                              target="_blank"
                              rel="noreferrer"
                              className="text-sm text-indigo-600 hover:underline"
                            >
                              {doc.label || 'Document'}
                            </a>
                          </li>
                        ) : (
                          <li key={doc.id} className="text-sm text-gray-400">
                            {doc.label || 'Document'} — indisponible
                          </li>
                        )
                      )}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}
