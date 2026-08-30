import { Fragment, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { fetchClasses, fetchClassTeachers } from '../api/classes';
import { fetchStudents } from '../api/students';
import { fetchEvaluations, createEvaluation, fetchEvaluationGrades, upsertGrades, fetchStudentGrades } from '../api/grades';
import PageHeader from '../components/ui/PageHeader';
import Card from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import EmptyState from '../components/ui/EmptyState';
import Spinner from '../components/ui/Spinner';
import TextField from '../components/ui/TextField';
import Select from '../components/ui/Select';
import { ChartBarIcon } from '../components/icons';

const TERM_LABELS = { 1: 'Trimestre 1', 2: 'Trimestre 2', 3: 'Trimestre 3' };

const emptyForm = {
  subject: '',
  title: '',
  term: '1',
  eval_date: '',
  max_score: '20',
  type: 'devoir',
  teacher_id: '',
};

const TYPE_LABELS = { devoir: 'Devoir', composition: 'Composition' };

export default function GradesPage() {
  const { user } = useAuth();
  const isTeacher = user?.role === 'teacher';
  const isAdmin = user?.role === 'admin';
  const isParent = user?.role === 'parent';
  const canManage = isTeacher || isAdmin;

  if (isParent) {
    return <ParentGradesView />;
  }

  return <StaffGradesView />;
}

function StaffGradesView() {
  const { user } = useAuth();
  const isTeacher = user?.role === 'teacher';
  const isAdmin = user?.role === 'admin';
  const canManage = isTeacher || isAdmin;
  const [searchParams] = useSearchParams();
  const preselectedClassId = searchParams.get('class');

  const [classes, setClasses] = useState([]);
  const [classId, setClassId] = useState('');
  const [students, setStudents] = useState([]);
  const [evaluations, setEvaluations] = useState([]);
  const [classTeachers, setClassTeachers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [expandedId, setExpandedId] = useState(null);
  const [scores, setScores] = useState({});
  const [busyId, setBusyId] = useState(null);
  const [showBulletins, setShowBulletins] = useState(false);

  useEffect(() => {
    if (!canManage) return;
    loadClasses();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!canManage || !classId) return;
    loadClassData();
    if (isAdmin) {
      fetchClassTeachers(classId)
        .then((data) => setClassTeachers(data))
        .catch((err) => setError(err.message));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classId]);

  async function loadClasses() {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchClasses();
      setClasses(data);
      if (data.length === 0) {
        setLoading(false);
      } else {
        const preselected = preselectedClassId && data.some((c) => c.id === preselectedClassId);
        setClassId(preselected ? preselectedClassId : data[0].id);
      }
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  }

  async function loadClassData() {
    setLoading(true);
    setError(null);
    setExpandedId(null);
    setShowBulletins(false);
    try {
      const [studentsData, evaluationsData] = await Promise.all([
        fetchStudents({ class_id: classId }),
        fetchEvaluations({ class_id: classId }),
      ]);
      setStudents(studentsData);
      setEvaluations(evaluationsData);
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
      await createEvaluation({ ...form, class_id: classId });
      setForm(emptyForm);
      setShowForm(false);
      await loadClassData();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleExpand(evaluation) {
    if (expandedId === evaluation.id) {
      setExpandedId(null);
      return;
    }
    setExpandedId(evaluation.id);
    setError(null);
    try {
      const grades = await fetchEvaluationGrades(evaluation.id);
      const next = {};
      for (const g of grades) next[g.student_id] = { score: String(g.score), comment: g.comment || '' };
      setScores(next);
    } catch (err) {
      setError(err.message);
    }
  }

  function updateScore(studentId, field, value) {
    setScores((prev) => ({ ...prev, [studentId]: { ...prev[studentId], [field]: value } }));
  }

  async function refreshEvaluations() {
    try {
      const data = await fetchEvaluations({ class_id: classId });
      setEvaluations(data);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSaveGrades(evaluation) {
    const grades = Object.entries(scores)
      .filter(([, v]) => v?.score !== undefined && v.score !== '')
      .map(([student_id, v]) => ({ student_id, score: Number(v.score), comment: v.comment || undefined }));

    if (grades.length === 0) return;

    setBusyId(evaluation.id);
    setError(null);
    try {
      await upsertGrades(evaluation.id, { grades });
      await refreshEvaluations();
      setExpandedId(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  if (!canManage) {
    return (
      <Card padded className="text-sm text-gray-600">
        Cette section est réservée aux enseignants et aux administrateurs.
      </Card>
    );
  }

  return (
    <div>
      <PageHeader
        title="Notes"
        description="Créez des évaluations et saisissez les notes de vos élèves."
        icon={ChartBarIcon}
        accent="emerald"
        action={
          classId ? (
            <button
              type="button"
              onClick={() => setShowForm((v) => !v)}
              className="w-full rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 sm:w-auto"
            >
              {showForm ? 'Fermer' : '+ Nouvelle évaluation'}
            </button>
          ) : null
        }
      />

      {classes.length > 0 && (
        <div className="mt-6 flex flex-wrap items-end justify-between gap-3">
          <Select label="Classe" value={classId} onChange={(e) => setClassId(e.target.value)} className="w-auto">
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {c.subject ? ` — ${c.subject}` : ''}
              </option>
            ))}
          </Select>
          {students.length > 0 && (
            <button
              type="button"
              onClick={() => setShowBulletins((v) => !v)}
              className="text-sm font-medium text-emerald-600 hover:underline"
            >
              {showBulletins ? 'Masquer les bulletins' : 'Voir les bulletins de la classe'}
            </button>
          )}
        </div>
      )}

      {showBulletins && students.length > 0 && (
        <Card className="mt-4" padded>
          <h3 className="text-sm font-semibold text-gray-900">Bulletins de la classe</h3>
          <div className="mt-3 grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
            {students
              .slice()
              .sort((a, b) => `${a.last_name} ${a.first_name}`.localeCompare(`${b.last_name} ${b.first_name}`))
              .map((student) => (
                <Link
                  key={student.id}
                  to={`/bulletin/${student.id}`}
                  className="flex items-center justify-between rounded-md px-2 py-1.5 text-sm text-gray-700 hover:bg-gray-50 hover:text-emerald-700"
                >
                  <span>
                    {student.first_name} {student.last_name}
                  </span>
                  <span className="text-xs font-medium text-emerald-600">Bulletin →</span>
                </Link>
              ))}
          </div>
        </Card>
      )}

      {!loading && classes.length === 0 && (
        <Card className="mt-4">
          <EmptyState
            icon={ChartBarIcon}
            title="Aucune classe assignée"
            description="Contactez l'administration pour être affecté à une classe."
          />
        </Card>
      )}

      {showForm && classId && (
        <Card padded className="mt-6">
          <form onSubmit={handleCreate} className="space-y-4">
            {isAdmin && (
              <Select label="Enseignant" value={form.teacher_id} onChange={updateField('teacher_id')}>
                <option value="">— Choisir un enseignant —</option>
                {classTeachers.map((t) => (
                  <option key={t.users.id} value={t.users.id}>
                    {t.users.full_name}
                    {t.subject ? ` — ${t.subject}` : ''}
                  </option>
                ))}
              </Select>
            )}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <TextField label="Matière" value={form.subject} onChange={updateField('subject')} required />
              <TextField label="Titre" value={form.title} onChange={updateField('title')} required />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
              <Select label="Trimestre" value={form.term} onChange={updateField('term')}>
                <option value="1">Trimestre 1</option>
                <option value="2">Trimestre 2</option>
                <option value="3">Trimestre 3</option>
              </Select>
              <TextField
                label="Date"
                type="date"
                value={form.eval_date}
                onChange={updateField('eval_date')}
                required
              />
              <TextField label="Note max" type="number" value={form.max_score} onChange={updateField('max_score')} />
              <Select label="Type" value={form.type} onChange={updateField('type')}>
                <option value="devoir">Devoir</option>
                <option value="composition">Composition</option>
              </Select>
            </div>

            {formError && <p className="text-sm text-red-600">{formError}</p>}

            <button
              type="submit"
              disabled={submitting}
              className="flex items-center gap-2 rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {submitting && <Spinner className="h-4 w-4" />}
              {submitting ? 'Création...' : "Créer l'évaluation"}
            </button>
          </form>
        </Card>
      )}

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      {classes.length > 0 && (
        <Card className="mt-4">
          {loading ? (
            <div className="flex justify-center p-10">
              <Spinner className="h-6 w-6 text-emerald-500" />
            </div>
          ) : evaluations.length === 0 ? (
            <EmptyState icon={ChartBarIcon} title="Aucune évaluation pour le moment" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="border-b border-gray-200 bg-gray-50 text-xs uppercase text-gray-500">
                  <tr>
                    <th className="px-4 py-3">Évaluation</th>
                    <th className="px-4 py-3">Matière</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Trimestre</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3" />
                  </tr>
                </thead>
                <tbody>
                  {evaluations.map((evaluation) => (
                    <Fragment key={evaluation.id}>
                      <tr className="border-b border-gray-100 last:border-0">
                        <td className="px-4 py-3 font-medium text-gray-900">{evaluation.title}</td>
                        <td className="px-4 py-3 text-gray-600">{evaluation.subject}</td>
                        <td className="px-4 py-3 text-gray-600">
                          <Badge variant={evaluation.type === 'composition' ? 'amber' : 'gray'}>
                            {TYPE_LABELS[evaluation.type] || 'Devoir'}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-gray-600">{TERM_LABELS[evaluation.term]}</td>
                        <td className="px-4 py-3 text-gray-600">{evaluation.eval_date}</td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => toggleExpand(evaluation)}
                            className="text-sm font-medium text-emerald-600 hover:underline"
                          >
                            {expandedId === evaluation.id
                              ? 'Fermer'
                              : evaluation.grades_count > 0
                                ? 'Voir'
                                : 'Saisir les notes'}
                          </button>
                        </td>
                      </tr>
                      {expandedId === evaluation.id && (
                        <tr className="border-b border-gray-100 bg-gray-50 last:border-0">
                          <td colSpan={6} className="px-4 py-4">
                            {students.length === 0 ? (
                              <p className="text-sm text-gray-500">Aucun élève dans cette classe.</p>
                            ) : (
                              <div className="space-y-2">
                                {students.map((student) => (
                                  <div key={student.id} className="flex flex-wrap items-center gap-2">
                                    <span className="w-40 flex-none text-sm text-gray-700">
                                      {student.first_name} {student.last_name}
                                    </span>
                                    <input
                                      type="number"
                                      min="0"
                                      max={evaluation.max_score}
                                      step="0.5"
                                      placeholder={`/ ${evaluation.max_score}`}
                                      value={scores[student.id]?.score ?? ''}
                                      onChange={(e) => updateScore(student.id, 'score', e.target.value)}
                                      className="w-24 rounded-md border border-gray-300 px-2 py-1.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                                    />
                                    <input
                                      type="text"
                                      placeholder="Commentaire"
                                      value={scores[student.id]?.comment ?? ''}
                                      onChange={(e) => updateScore(student.id, 'comment', e.target.value)}
                                      className="w-48 rounded-md border border-gray-300 px-2 py-1.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                                    />
                                  </div>
                                ))}
                                <button
                                  type="button"
                                  onClick={() => handleSaveGrades(evaluation)}
                                  disabled={busyId === evaluation.id}
                                  className="mt-2 rounded-md bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                                >
                                  Enregistrer les notes
                                </button>
                              </div>
                            )}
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
      )}
    </div>
  );
}

function ParentGradesView() {
  const [children, setChildren] = useState([]);
  const [childId, setChildId] = useState('');
  const [grades, setGrades] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [termFilter, setTermFilter] = useState('');

  useEffect(() => {
    loadChildren();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!childId) return;
    loadGrades(childId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [childId]);

  async function loadChildren() {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchStudents();
      setChildren(data);
      if (data.length > 0) setChildId(data[0].id);
      else setLoading(false);
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  }

  async function loadGrades(id) {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchStudentGrades(id);
      setGrades(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const filteredGrades = (termFilter ? grades.filter((g) => g.evaluations.term === Number(termFilter)) : grades)
    .slice()
    .sort((a, b) => (a.evaluations.eval_date < b.evaluations.eval_date ? 1 : -1));

  const subjectGroups = filteredGrades.reduce((acc, g) => {
    const key = g.evaluations.subject;
    if (!acc[key]) acc[key] = [];
    acc[key].push(g);
    return acc;
  }, {});

  return (
    <div>
      <PageHeader
        title="Notes"
        description="Consultez les notes de vos enfants, devoirs et compositions."
        icon={ChartBarIcon}
        accent="amber"
        action={
          childId ? (
            <Link
              to={`/bulletin/${childId}`}
              className="w-full rounded-md bg-amber-600 px-4 py-2 text-center text-sm font-medium text-white hover:bg-amber-700 sm:w-auto"
            >
              Voir le bulletin
            </Link>
          ) : null
        }
      />

      {children.length > 1 && (
        <div className="mt-6">
          <Select label="Enfant" value={childId} onChange={(e) => setChildId(e.target.value)} className="w-auto">
            {children.map((c) => (
              <option key={c.id} value={c.id}>
                {c.first_name} {c.last_name}
              </option>
            ))}
          </Select>
        </div>
      )}

      {!loading && children.length === 0 && (
        <Card className="mt-6">
          <EmptyState icon={ChartBarIcon} title="Aucun enfant associé à votre compte" />
        </Card>
      )}

      {children.length > 0 && (
        <div className="mt-6 flex flex-wrap gap-2">
          {['', '1', '2', '3'].map((t) => (
            <button
              key={t || 'all'}
              type="button"
              onClick={() => setTermFilter(t)}
              className={`rounded-full px-3 py-1 text-xs font-medium ${
                termFilter === t ? 'bg-amber-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {t ? TERM_LABELS[t] : 'Tous les trimestres'}
            </button>
          ))}
        </div>
      )}

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      {children.length > 0 && (
        <Card className="mt-4">
          {loading ? (
            <div className="flex justify-center p-10">
              <Spinner className="h-6 w-6 text-amber-500" />
            </div>
          ) : filteredGrades.length === 0 ? (
            <EmptyState icon={ChartBarIcon} title="Aucune note enregistrée pour le moment" />
          ) : (
            <div className="divide-y divide-gray-100">
              {Object.entries(subjectGroups).map(([subject, subjectGrades]) => (
                <div key={subject} className="p-4">
                  <h3 className="text-sm font-semibold text-gray-900">{subject}</h3>
                  <div className="mt-2 overflow-x-auto">
                    <table className="w-full min-w-[520px] text-left text-sm">
                      <thead className="text-xs uppercase text-gray-500">
                        <tr>
                          <th className="py-1.5 pr-3">Évaluation</th>
                          <th className="py-1.5 pr-3">Trimestre</th>
                          <th className="py-1.5 pr-3">Date</th>
                          <th className="py-1.5 pr-3 text-right">Note</th>
                          <th className="py-1.5">Commentaire</th>
                        </tr>
                      </thead>
                      <tbody>
                        {subjectGrades.map((g) => (
                          <tr key={g.id} className="border-t border-gray-50">
                            <td className="py-1.5 pr-3 font-medium text-gray-900">{g.evaluations.title}</td>
                            <td className="py-1.5 pr-3 text-gray-600">
                              <Badge variant="amber">{TERM_LABELS[g.evaluations.term]}</Badge>
                            </td>
                            <td className="py-1.5 pr-3 text-gray-600">{g.evaluations.eval_date}</td>
                            <td className="py-1.5 pr-3 text-right font-medium text-gray-900">
                              {g.score}/{g.evaluations.max_score}
                            </td>
                            <td className="py-1.5 text-gray-500">{g.comment || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
