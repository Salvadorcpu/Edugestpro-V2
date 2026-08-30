import { Fragment, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { fetchClasses, fetchClassTeachers } from '../api/classes';
import { fetchStudents } from '../api/students';
import {
  fetchSessions,
  createSession,
  fetchSessionRecords,
  upsertAttendanceRecords,
  fetchStudentAttendanceHistory,
} from '../api/attendance';
import PageHeader from '../components/ui/PageHeader';
import Card from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import EmptyState from '../components/ui/EmptyState';
import Spinner from '../components/ui/Spinner';
import StatCard from '../components/ui/StatCard';
import TextField from '../components/ui/TextField';
import Select from '../components/ui/Select';
import { CalendarCheckIcon, ChartBarIcon } from '../components/icons';

const STATUS_OPTIONS = [
  { value: 'present', label: 'Présent' },
  { value: 'absent', label: 'Absent' },
  { value: 'late', label: 'Retard' },
  { value: 'excused', label: 'Excusé' },
];

const STATUS_LABELS = {
  present: { label: 'Présent', variant: 'green' },
  absent: { label: 'Absent', variant: 'red' },
  late: { label: 'Retard', variant: 'amber' },
  excused: { label: 'Excusé', variant: 'gray' },
};

const emptyForm = { subject: '', session_date: '', start_time: '', end_time: '', teacher_id: '' };

export default function AttendancePage() {
  const { user } = useAuth();
  const isParent = user?.role === 'parent';

  if (isParent) {
    return <ParentAttendanceView />;
  }

  return <StaffAttendanceView />;
}

function StaffAttendanceView() {
  const { user } = useAuth();
  const isTeacher = user?.role === 'teacher';
  const isAdmin = user?.role === 'admin';
  const canManage = isTeacher || isAdmin;
  const [searchParams] = useSearchParams();
  const preselectedClassId = searchParams.get('class');

  const [classes, setClasses] = useState([]);
  const [classId, setClassId] = useState('');
  const [students, setStudents] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [classTeachers, setClassTeachers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [expandedId, setExpandedId] = useState(null);
  const [records, setRecords] = useState({});
  const [busyId, setBusyId] = useState(null);
  const [savedId, setSavedId] = useState(null);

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
    try {
      const [studentsData, sessionsData] = await Promise.all([
        fetchStudents({ class_id: classId }),
        fetchSessions({ class_id: classId }),
      ]);
      setStudents(studentsData);
      setSessions(sessionsData);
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
      const payload = { ...form, class_id: classId };
      Object.keys(payload).forEach((key) => {
        if (!payload[key]) delete payload[key];
      });
      await createSession(payload);
      setForm(emptyForm);
      setShowForm(false);
      await loadClassData();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleExpand(session) {
    if (expandedId === session.id) {
      setExpandedId(null);
      return;
    }
    setExpandedId(session.id);
    setError(null);
    setSavedId(null);
    try {
      const data = await fetchSessionRecords(session.id);
      const next = {};
      for (const student of students) {
        const existing = data.find((r) => r.student_id === student.id);
        next[student.id] = { status: existing?.status || 'present', note: existing?.note || '' };
      }
      setRecords(next);
    } catch (err) {
      setError(err.message);
    }
  }

  function updateRecord(studentId, field, value) {
    setSavedId(null);
    setRecords((prev) => ({ ...prev, [studentId]: { ...prev[studentId], [field]: value } }));
  }

  async function handleSaveRecords(session) {
    const entries = Object.entries(records)
      .filter(([, v]) => v?.status)
      .map(([student_id, v]) => ({ student_id, status: v.status, note: v.note || undefined }));

    if (entries.length === 0) return;

    setBusyId(session.id);
    setError(null);
    setSavedId(null);
    try {
      await upsertAttendanceRecords(session.id, { records: entries });
      setSavedId(session.id);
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
        title="Présences"
        description="Créez des sessions de cours et enregistrez la présence de vos élèves."
        icon={CalendarCheckIcon}
        accent="emerald"
        action={
          classId ? (
            <button
              type="button"
              onClick={() => setShowForm((v) => !v)}
              className="w-full rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 sm:w-auto"
            >
              {showForm ? 'Fermer' : '+ Nouvelle session'}
            </button>
          ) : null
        }
      />

      {classes.length > 0 && (
        <div className="mt-6">
          <Select label="Classe" value={classId} onChange={(e) => setClassId(e.target.value)} className="w-auto">
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {c.subject ? ` — ${c.subject}` : ''}
              </option>
            ))}
          </Select>
        </div>
      )}

      {!loading && classes.length === 0 && (
        <Card className="mt-4">
          <EmptyState
            icon={CalendarCheckIcon}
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
              <TextField label="Matière" value={form.subject} onChange={updateField('subject')} />
              <TextField
                label="Date"
                type="date"
                value={form.session_date}
                onChange={updateField('session_date')}
                required
              />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <TextField
                label="Heure de début"
                type="time"
                value={form.start_time}
                onChange={updateField('start_time')}
              />
              <TextField label="Heure de fin" type="time" value={form.end_time} onChange={updateField('end_time')} />
            </div>

            {formError && <p className="text-sm text-red-600">{formError}</p>}

            <button
              type="submit"
              disabled={submitting}
              className="flex items-center gap-2 rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {submitting && <Spinner className="h-4 w-4" />}
              {submitting ? 'Création...' : 'Créer la session'}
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
          ) : sessions.length === 0 ? (
            <EmptyState icon={CalendarCheckIcon} title="Aucune session pour le moment" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead className="border-b border-gray-200 bg-gray-50 text-xs uppercase text-gray-500">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Matière</th>
                    <th className="px-4 py-3">Horaire</th>
                    <th className="px-4 py-3" />
                  </tr>
                </thead>
                <tbody>
                  {sessions.map((session) => (
                    <Fragment key={session.id}>
                      <tr className="border-b border-gray-100 last:border-0">
                        <td className="px-4 py-3 font-medium text-gray-900">{session.session_date}</td>
                        <td className="px-4 py-3 text-gray-600">{session.subject || '—'}</td>
                        <td className="px-4 py-3 text-gray-600">
                          {session.start_time && session.end_time
                            ? `${session.start_time.slice(0, 5)} - ${session.end_time.slice(0, 5)}`
                            : '—'}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => toggleExpand(session)}
                            className="text-sm font-medium text-emerald-600 hover:underline"
                          >
                            {expandedId === session.id ? 'Fermer' : "Faire l'appel"}
                          </button>
                        </td>
                      </tr>
                      {expandedId === session.id && (
                        <tr className="border-b border-gray-100 bg-gray-50 last:border-0">
                          <td colSpan={4} className="px-4 py-4">
                            {students.length === 0 ? (
                              <p className="text-sm text-gray-500">Aucun élève dans cette classe.</p>
                            ) : (
                              <div className="space-y-2">
                                {students.map((student) => (
                                  <div key={student.id} className="flex flex-wrap items-center gap-2">
                                    <span className="w-40 flex-none text-sm text-gray-700">
                                      {student.first_name} {student.last_name}
                                    </span>
                                    <select
                                      value={records[student.id]?.status ?? 'present'}
                                      onChange={(e) => updateRecord(student.id, 'status', e.target.value)}
                                      className="rounded-md border border-gray-300 px-2 py-1.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                                    >
                                      {STATUS_OPTIONS.map((s) => (
                                        <option key={s.value} value={s.value}>
                                          {s.label}
                                        </option>
                                      ))}
                                    </select>
                                    <input
                                      type="text"
                                      placeholder="Note"
                                      value={records[student.id]?.note ?? ''}
                                      onChange={(e) => updateRecord(student.id, 'note', e.target.value)}
                                      className="w-48 rounded-md border border-gray-300 px-2 py-1.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                                    />
                                  </div>
                                ))}
                                <div className="mt-2 flex items-center gap-3">
                                  <button
                                    type="button"
                                    onClick={() => handleSaveRecords(session)}
                                    disabled={busyId === session.id}
                                    className="flex items-center gap-2 rounded-md bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                                  >
                                    {busyId === session.id && <Spinner className="h-4 w-4" />}
                                    {busyId === session.id ? 'Enregistrement...' : 'Enregistrer les présences'}
                                  </button>
                                  {savedId === session.id && (
                                    <span className="text-sm font-medium text-emerald-600">
                                      Présences enregistrées.
                                    </span>
                                  )}
                                </div>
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

function ParentAttendanceView() {
  const [children, setChildren] = useState([]);
  const [childId, setChildId] = useState('');
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [statusFilter, setStatusFilter] = useState('');

  useEffect(() => {
    loadChildren();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!childId) return;
    loadHistory(childId);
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

  async function loadHistory(id) {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchStudentAttendanceHistory(id);
      setHistory(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const counts = STATUS_OPTIONS.reduce((acc, s) => {
    acc[s.value] = history.filter((r) => r.status === s.value).length;
    return acc;
  }, {});

  const filteredHistory = (statusFilter ? history.filter((r) => r.status === statusFilter) : history)
    .slice()
    .sort((a, b) => (a.class_sessions.session_date < b.class_sessions.session_date ? 1 : -1));

  return (
    <div>
      <PageHeader
        title="Présences"
        description="Consultez l'historique de présence de vos enfants."
        icon={CalendarCheckIcon}
        accent="amber"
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
          <EmptyState icon={CalendarCheckIcon} title="Aucun enfant associé à votre compte" />
        </Card>
      )}

      {children.length > 0 && (
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard icon={ChartBarIcon} label="Présent" value={counts.present} loading={loading} color="emerald" />
          <StatCard icon={ChartBarIcon} label="Absent" value={counts.absent} loading={loading} color="rose" />
          <StatCard icon={ChartBarIcon} label="Retard" value={counts.late} loading={loading} color="amber" />
          <StatCard icon={ChartBarIcon} label="Excusé" value={counts.excused} loading={loading} color="sky" />
        </div>
      )}

      {children.length > 0 && (
        <div className="mt-6 flex flex-wrap gap-2">
          {['', ...STATUS_OPTIONS.map((s) => s.value)].map((v) => (
            <button
              key={v || 'all'}
              type="button"
              onClick={() => setStatusFilter(v)}
              className={`rounded-full px-3 py-1 text-xs font-medium ${
                statusFilter === v ? 'bg-amber-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {v ? STATUS_LABELS[v].label : 'Tous'}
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
          ) : filteredHistory.length === 0 ? (
            <EmptyState icon={CalendarCheckIcon} title="Aucun enregistrement pour le moment" />
          ) : (
            <ul className="divide-y divide-gray-100">
              {filteredHistory.map((r) => (
                <li key={r.id} className="flex items-start justify-between gap-3 px-4 py-3">
                  <span className="min-w-0">
                    <span className="block text-sm text-gray-900">
                      {r.class_sessions.session_date}
                      {r.class_sessions.subject ? ` — ${r.class_sessions.subject}` : ''}
                    </span>
                    {r.note && <span className="mt-0.5 block text-xs text-gray-500">{r.note}</span>}
                  </span>
                  <Badge variant={STATUS_LABELS[r.status].variant} className="flex-none">
                    {STATUS_LABELS[r.status].label}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
    </div>
  );
}
