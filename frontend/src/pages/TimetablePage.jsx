import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { fetchClasses, fetchClassTeachers } from '../api/classes';
import { fetchTimetable, createTimetableSlot, deleteTimetableSlot } from '../api/timetable';
import PageHeader from '../components/ui/PageHeader';
import Card from '../components/ui/Card';
import EmptyState from '../components/ui/EmptyState';
import Spinner from '../components/ui/Spinner';
import TextField from '../components/ui/TextField';
import Select from '../components/ui/Select';
import { CalendarIcon } from '../components/icons';

const DAYS = [
  { value: 1, label: 'Lundi' },
  { value: 2, label: 'Mardi' },
  { value: 3, label: 'Mercredi' },
  { value: 4, label: 'Jeudi' },
  { value: 5, label: 'Vendredi' },
  { value: 6, label: 'Samedi' },
];

const emptyForm = { teacher_id: '', subject: '', day_of_week: '1', start_time: '', end_time: '', is_break: false };

function timeLabel(value) {
  return value ? value.slice(0, 5) : '';
}

export default function TimetablePage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const isTeacher = user?.role === 'teacher';

  const [classes, setClasses] = useState([]);
  const [classId, setClassId] = useState('');
  const [classTeachers, setClassTeachers] = useState([]);
  const [slots, setSlots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    if (isAdmin) {
      loadClasses();
    } else {
      loadSlots();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!isAdmin || !classId) return;
    loadSlots();
    fetchClassTeachers(classId)
      .then((data) => setClassTeachers(data))
      .catch((err) => setError(err.message));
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
        setClassId(data[0].id);
      }
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  }

  async function loadSlots() {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchTimetable(isAdmin ? { class_id: classId } : {});
      setSlots(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function updateField(field) {
    return (e) => {
      const value = e.target.value;
      setForm((f) => {
        if (field === 'teacher_id') {
          const teacher = classTeachers.find((t) => t.users.id === value);
          return { ...f, teacher_id: value, subject: teacher?.subject || f.subject };
        }
        return { ...f, [field]: value };
      });
    };
  }

  async function handleCreate(e) {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      const payload = { ...form, class_id: classId, day_of_week: Number(form.day_of_week) };
      if (!payload.teacher_id) delete payload.teacher_id;
      await createTimetableSlot(payload);
      setForm(emptyForm);
      setShowForm(false);
      await loadSlots();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(slot) {
    setBusyId(slot.id);
    setError(null);
    try {
      await deleteTimetableSlot(slot.id);
      setSlots((prev) => prev.filter((s) => s.id !== slot.id));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  const slotsByDay = DAYS.map((day) => ({
    ...day,
    slots: slots.filter((s) => s.day_of_week === day.value).sort((a, b) => a.start_time.localeCompare(b.start_time)),
  }));

  return (
    <div>
      <PageHeader
        title="Emploi du temps"
        description={
          isAdmin
            ? "Construisez l'emploi du temps hebdomadaire de chaque classe."
            : "Votre emploi du temps hebdomadaire."
        }
        icon={CalendarIcon}
        action={
          isAdmin && classId ? (
            <button
              type="button"
              onClick={() => setShowForm((v) => !v)}
              className="w-full rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 sm:w-auto"
            >
              {showForm ? 'Fermer' : '+ Nouveau créneau'}
            </button>
          ) : null
        }
      />

      {isAdmin && classes.length > 0 && (
        <div className="mt-6">
          <Select label="Classe" value={classId} onChange={(e) => setClassId(e.target.value)} className="w-auto">
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </div>
      )}

      {isAdmin && !loading && classes.length === 0 && (
        <Card className="mt-4">
          <EmptyState
            icon={CalendarIcon}
            title="Aucune classe"
            description="Créez une classe avant de construire son emploi du temps."
          />
        </Card>
      )}

      {isAdmin && showForm && classId && (
        <Card padded className="mt-6">
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setForm((f) => ({ ...f, is_break: false }))}
                className={`rounded-md px-3 py-1.5 text-sm font-medium ${
                  !form.is_break ? 'bg-indigo-600 text-white' : 'border border-gray-300 text-gray-600 hover:bg-gray-50'
                }`}
              >
                Cours
              </button>
              <button
                type="button"
                onClick={() => setForm((f) => ({ ...f, is_break: true, teacher_id: '', subject: '' }))}
                className={`rounded-md px-3 py-1.5 text-sm font-medium ${
                  form.is_break ? 'bg-amber-500 text-white' : 'border border-gray-300 text-gray-600 hover:bg-gray-50'
                }`}
              >
                Récréation
              </button>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Select label="Jour" value={form.day_of_week} onChange={updateField('day_of_week')}>
                {DAYS.map((d) => (
                  <option key={d.value} value={d.value}>
                    {d.label}
                  </option>
                ))}
              </Select>
              {!form.is_break && (
                <Select label="Enseignant (optionnel)" value={form.teacher_id} onChange={updateField('teacher_id')}>
                  <option value="">—</option>
                  {classTeachers.map((t) => (
                    <option key={t.users.id} value={t.users.id}>
                      {t.users.full_name}
                      {t.subject ? ` — ${t.subject}` : ''}
                    </option>
                  ))}
                </Select>
              )}
            </div>
            {!form.is_break && (
              <TextField label="Matière" value={form.subject} onChange={updateField('subject')} />
            )}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <TextField
                label="Heure de début"
                type="time"
                value={form.start_time}
                onChange={updateField('start_time')}
                required
              />
              <TextField
                label="Heure de fin"
                type="time"
                value={form.end_time}
                onChange={updateField('end_time')}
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
              {submitting ? 'Ajout...' : 'Ajouter le créneau'}
            </button>
          </form>
        </Card>
      )}

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      {loading ? (
        <div className="mt-6 flex justify-center p-10">
          <Spinner className="h-6 w-6 text-indigo-500" />
        </div>
      ) : slots.length === 0 && (!isAdmin || classId) ? (
        <Card className="mt-6">
          <EmptyState icon={CalendarIcon} title="Aucun créneau pour le moment" />
        </Card>
      ) : (
        (isAdmin ? classId : true) && (
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            {slotsByDay.map((day) => (
              <Card key={day.value} padded>
                <h3 className="text-sm font-semibold text-gray-900">{day.label}</h3>
                {day.slots.length === 0 ? (
                  <p className="mt-3 text-xs text-gray-400">Aucun cours</p>
                ) : (
                  <ul className="mt-3 space-y-2">
                    {day.slots.map((slot) => (
                      <li
                        key={slot.id}
                        className={`rounded-lg p-2.5 text-xs ${
                          slot.is_break ? 'bg-amber-50' : 'bg-gray-50'
                        }`}
                      >
                        <p className="font-medium text-gray-900">
                          {timeLabel(slot.start_time)} - {timeLabel(slot.end_time)}
                        </p>
                        <p className={`mt-0.5 ${slot.is_break ? 'font-medium text-amber-700' : 'text-gray-600'}`}>
                          {slot.is_break ? 'Récréation' : slot.subject || 'Matière non précisée'}
                        </p>
                        {!isAdmin && slot.classes?.name && (
                          <p className="text-gray-500">{slot.classes.name}</p>
                        )}
                        {!slot.is_break && !isTeacher && slot.users?.full_name && (
                          <p className="text-gray-500">{slot.users.full_name}</p>
                        )}
                        {slot.room && <p className="text-gray-400">Salle {slot.room}</p>}
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => handleDelete(slot)}
                            disabled={busyId === slot.id}
                            className="mt-1.5 text-xs font-medium text-red-600 hover:underline disabled:opacity-50"
                          >
                            Supprimer
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            ))}
          </div>
        )
      )}
    </div>
  );
}
