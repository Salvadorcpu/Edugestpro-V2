import { Fragment, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { fetchStaff } from '../api/users';
import { fetchStudents } from '../api/students';
import {
  fetchClasses,
  createClass,
  updateClass,
  deleteClass,
  fetchClassTeachers,
  assignTeacherToClass,
  unassignTeacherFromClass,
  updateTeacherAssignment,
} from '../api/classes';
import PageHeader from '../components/ui/PageHeader';
import Card from '../components/ui/Card';
import EmptyState from '../components/ui/EmptyState';
import Spinner from '../components/ui/Spinner';
import TextField from '../components/ui/TextField';
import Select from '../components/ui/Select';
import { AcademicCapIcon, UsersIcon } from '../components/icons';

const emptyForm = { name: '', level: '', academic_year: '' };

export default function ClassesPage() {
  const { user } = useAuth();
  if (user?.role === 'teacher') return <TeacherClassesView />;
  return <AdminClassesView />;
}

function TeacherClassesView() {
  const { user } = useAuth();
  const [classes, setClasses] = useState([]);
  const [studentCounts, setStudentCounts] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [expandedId, setExpandedId] = useState(null);
  const [classTeachers, setClassTeachers] = useState({});
  const [teachersLoading, setTeachersLoading] = useState(false);

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function loadData() {
    setLoading(true);
    setError(null);
    try {
      const classesData = await fetchClasses();
      setClasses(classesData);

      const counts = await Promise.all(
        classesData.map((c) => fetchStudents({ class_id: c.id }).then((list) => [c.id, list.length]))
      );
      setStudentCounts(Object.fromEntries(counts));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function toggleExpand(klass) {
    if (expandedId === klass.id) {
      setExpandedId(null);
      return;
    }
    setExpandedId(klass.id);
    if (!classTeachers[klass.id]) {
      setTeachersLoading(true);
      try {
        const data = await fetchClassTeachers(klass.id);
        setClassTeachers((prev) => ({ ...prev, [klass.id]: data }));
      } catch (err) {
        setError(err.message);
      } finally {
        setTeachersLoading(false);
      }
    }
  }

  return (
    <div>
      <PageHeader
        title="Mes classes"
        description="Consultez les classes qui vous sont affectées."
        icon={AcademicCapIcon}
      />

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      {loading ? (
        <div className="mt-6 flex justify-center p-10">
          <Spinner className="h-6 w-6 text-indigo-500" />
        </div>
      ) : classes.length === 0 ? (
        <Card className="mt-4">
          <EmptyState icon={AcademicCapIcon} title="Aucune classe affectée pour le moment" />
        </Card>
      ) : (
        <div className="mt-4 space-y-4">
          {classes.map((klass) => (
            <Card key={klass.id} padded>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h3 className="text-base font-semibold text-gray-900">{klass.name}</h3>
                  <p className="mt-1 text-sm text-gray-500">
                    {[klass.level, klass.academic_year].filter(Boolean).join(' · ') || '—'}
                  </p>
                  {klass.subject && (
                    <p className="mt-1 text-sm text-indigo-600">Matière enseignée : {klass.subject}</p>
                  )}
                </div>
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-1.5 text-sm text-gray-600">
                    <UsersIcon className="h-4 w-4 text-gray-400" />
                    {studentCounts[klass.id] ?? '—'} élève{(studentCounts[klass.id] || 0) > 1 ? 's' : ''}
                  </div>
                  <Link
                    to={`/students?class=${klass.id}`}
                    className="text-sm font-medium text-indigo-600 hover:underline"
                  >
                    Voir les élèves
                  </Link>
                  <button
                    type="button"
                    onClick={() => toggleExpand(klass)}
                    className="text-sm font-medium text-indigo-600 hover:underline"
                  >
                    {expandedId === klass.id ? 'Fermer' : 'Enseignants'}
                  </button>
                </div>
              </div>

              {expandedId === klass.id && (
                <div className="mt-4 border-t border-gray-100 pt-4">
                  <h4 className="text-xs font-semibold uppercase text-gray-500">
                    Enseignants intervenant dans cette classe
                  </h4>
                  {teachersLoading && !classTeachers[klass.id] ? (
                    <p className="mt-2 text-sm text-gray-500">Chargement...</p>
                  ) : (
                    <ul className="mt-2 space-y-1">
                      {(classTeachers[klass.id] || []).map((t) => (
                        <li key={t.id} className="text-sm text-gray-700">
                          {t.users.full_name}
                          {t.subject ? ` — ${t.subject}` : ''}
                          {t.users.id === user?.id ? ' (vous)' : ''}
                        </li>
                      ))}
                      {(classTeachers[klass.id] || []).length === 0 && (
                        <li className="text-sm text-gray-500">Aucun enseignant affecté.</li>
                      )}
                    </ul>
                  )}
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function AdminClassesView() {
  const [classes, setClasses] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [expandedId, setExpandedId] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [classTeachers, setClassTeachers] = useState({});
  const [assignForm, setAssignForm] = useState({ teacher_id: '', subject: '', coefficient: '1' });
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function loadData() {
    setLoading(true);
    setError(null);
    try {
      const [classesData, teachersData] = await Promise.all([fetchClasses(), fetchStaff({ role: 'teacher' })]);
      setClasses(classesData);
      setTeachers(teachersData);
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
      await createClass(form);
      setForm(emptyForm);
      setShowForm(false);
      await loadData();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleExpand(klass) {
    if (expandedId === klass.id) {
      setExpandedId(null);
      return;
    }
    setExpandedId(klass.id);
    setEditForm({ name: klass.name, level: klass.level || '', academic_year: klass.academic_year });
    setAssignForm({ teacher_id: '', subject: '', coefficient: '1' });
    if (!classTeachers[klass.id]) {
      try {
        const data = await fetchClassTeachers(klass.id);
        setClassTeachers((prev) => ({ ...prev, [klass.id]: data }));
      } catch (err) {
        setError(err.message);
      }
    }
  }

  async function handleSaveEdit(klass) {
    setBusyId(klass.id);
    setError(null);
    try {
      const updated = await updateClass(klass.id, editForm);
      setClasses((prev) => prev.map((c) => (c.id === klass.id ? updated : c)));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(klass) {
    if (!window.confirm(`Supprimer la classe ${klass.name} ?`)) return;
    setBusyId(klass.id);
    setError(null);
    try {
      await deleteClass(klass.id);
      setClasses((prev) => prev.filter((c) => c.id !== klass.id));
      setExpandedId(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  async function handleAssignTeacher(klass) {
    if (!assignForm.teacher_id) return;
    setBusyId(klass.id);
    setError(null);
    try {
      await assignTeacherToClass(klass.id, assignForm);
      const data = await fetchClassTeachers(klass.id);
      setClassTeachers((prev) => ({ ...prev, [klass.id]: data }));
      setAssignForm({ teacher_id: '', subject: '', coefficient: '1' });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  async function handleUpdateCoefficient(klass, teacherId, coefficient) {
    if (!coefficient || Number(coefficient) <= 0) return;
    setBusyId(klass.id);
    setError(null);
    try {
      await updateTeacherAssignment(klass.id, teacherId, { coefficient });
      const data = await fetchClassTeachers(klass.id);
      setClassTeachers((prev) => ({ ...prev, [klass.id]: data }));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  async function handleUnassignTeacher(klass, teacherId) {
    setBusyId(klass.id);
    setError(null);
    try {
      await unassignTeacherFromClass(klass.id, teacherId);
      const data = await fetchClassTeachers(klass.id);
      setClassTeachers((prev) => ({ ...prev, [klass.id]: data }));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      <PageHeader
        title="Classes"
        description="Gérez les classes de l'école et les enseignants qui y sont affectés."
        icon={AcademicCapIcon}
        action={
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="w-full rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 sm:w-auto"
          >
            {showForm ? 'Fermer' : '+ Nouvelle classe'}
          </button>
        }
      />

      {showForm && (
        <Card padded className="mt-6">
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <TextField label="Nom" value={form.name} onChange={updateField('name')} required />
              <TextField label="Niveau" value={form.level} onChange={updateField('level')} />
              <TextField
                label="Année scolaire"
                placeholder="2026-2027"
                value={form.academic_year}
                onChange={updateField('academic_year')}
                required
              />
            </div>

            {formError && <p className="text-sm text-red-600">{formError}</p>}

            <button
              type="submit"
              disabled={submitting}
              className="flex items-center gap-2 rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {submitting && <Spinner className="h-4 w-4" />}
              {submitting ? 'Création...' : 'Créer la classe'}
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
        ) : classes.length === 0 ? (
          <EmptyState icon={AcademicCapIcon} title="Aucune classe pour le moment" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="border-b border-gray-200 bg-gray-50 text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-4 py-3">Nom</th>
                  <th className="px-4 py-3">Niveau</th>
                  <th className="px-4 py-3">Année scolaire</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {classes.map((klass) => (
                  <Fragment key={klass.id}>
                    <tr className="border-b border-gray-100 last:border-0">
                      <td className="px-4 py-3 font-medium text-gray-900">{klass.name}</td>
                      <td className="px-4 py-3 text-gray-600">{klass.level || '—'}</td>
                      <td className="px-4 py-3 text-gray-600">{klass.academic_year}</td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => toggleExpand(klass)}
                          className="text-sm font-medium text-indigo-600 hover:underline"
                        >
                          {expandedId === klass.id ? 'Fermer' : 'Détails'}
                        </button>
                      </td>
                    </tr>
                    {expandedId === klass.id && (
                      <tr className="border-b border-gray-100 bg-gray-50 last:border-0">
                        <td colSpan={4} className="px-4 py-4">
                          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                            <div>
                              <h3 className="text-xs font-semibold uppercase text-gray-500">Modifier la classe</h3>
                              <div className="mt-2 space-y-3">
                                <TextField
                                  label="Nom"
                                  value={editForm.name}
                                  onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))}
                                />
                                <TextField
                                  label="Niveau"
                                  value={editForm.level}
                                  onChange={(e) => setEditForm((f) => ({ ...f, level: e.target.value }))}
                                />
                                <TextField
                                  label="Année scolaire"
                                  value={editForm.academic_year}
                                  onChange={(e) => setEditForm((f) => ({ ...f, academic_year: e.target.value }))}
                                />
                                <div className="flex flex-wrap gap-2">
                                  <button
                                    type="button"
                                    onClick={() => handleSaveEdit(klass)}
                                    disabled={busyId === klass.id}
                                    className="rounded-md bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
                                  >
                                    Enregistrer
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDelete(klass)}
                                    disabled={busyId === klass.id}
                                    className="rounded-md border border-red-200 px-3 py-1.5 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
                                  >
                                    Supprimer
                                  </button>
                                </div>
                              </div>
                            </div>

                            <div>
                              <h3 className="text-xs font-semibold uppercase text-gray-500">Enseignants affectés</h3>
                              {!classTeachers[klass.id] ? (
                                <p className="mt-1 text-sm text-gray-500">Chargement...</p>
                              ) : classTeachers[klass.id].length === 0 ? (
                                <p className="mt-1 text-sm text-gray-500">Aucun enseignant affecté.</p>
                              ) : (
                                <ul className="mt-1 space-y-1">
                                  {classTeachers[klass.id].map((t) => (
                                    <li
                                      key={t.id}
                                      className="flex items-center justify-between gap-2 text-sm text-gray-700"
                                    >
                                      <span>
                                        {t.users.full_name}
                                        {t.subject ? ` — ${t.subject}` : ''}
                                      </span>
                                      <span className="flex items-center gap-2">
                                        <label className="flex items-center gap-1 text-xs text-gray-500">
                                          Coef
                                          <input
                                            type="number"
                                            min="0.1"
                                            step="0.5"
                                            defaultValue={t.coefficient ?? 1}
                                            onBlur={(e) => handleUpdateCoefficient(klass, t.users.id, e.target.value)}
                                            className="w-14 rounded-md border border-gray-300 px-1.5 py-1 text-xs focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                                          />
                                        </label>
                                        <button
                                          type="button"
                                          onClick={() => handleUnassignTeacher(klass, t.users.id)}
                                          className="text-xs font-medium text-red-600 hover:underline"
                                        >
                                          Retirer
                                        </button>
                                      </span>
                                    </li>
                                  ))}
                                </ul>
                              )}

                              <div className="mt-3 flex flex-wrap items-center gap-2">
                                <Select
                                  value={assignForm.teacher_id}
                                  onChange={(e) => setAssignForm((f) => ({ ...f, teacher_id: e.target.value }))}
                                  className="w-auto"
                                >
                                  <option value="">Choisir un enseignant</option>
                                  {teachers.map((t) => (
                                    <option key={t.id} value={t.id}>
                                      {t.full_name}
                                    </option>
                                  ))}
                                </Select>
                                <input
                                  type="text"
                                  placeholder="Matière"
                                  value={assignForm.subject}
                                  onChange={(e) => setAssignForm((f) => ({ ...f, subject: e.target.value }))}
                                  className="w-28 rounded-md border border-gray-300 px-2 py-1.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                                />
                                <input
                                  type="number"
                                  min="0.1"
                                  step="0.5"
                                  placeholder="Coef"
                                  value={assignForm.coefficient}
                                  onChange={(e) => setAssignForm((f) => ({ ...f, coefficient: e.target.value }))}
                                  className="w-16 rounded-md border border-gray-300 px-2 py-1.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleAssignTeacher(klass)}
                                  disabled={busyId === klass.id}
                                  className="rounded-md border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-100 disabled:opacity-50"
                                >
                                  Affecter
                                </button>
                              </div>
                            </div>
                          </div>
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
