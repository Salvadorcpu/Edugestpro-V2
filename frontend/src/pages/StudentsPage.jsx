import { Fragment, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { fetchClasses } from '../api/classes';
import { fetchStaff } from '../api/users';
import {
  fetchStudents,
  createStudent,
  updateStudent,
  fetchStudentParents,
  linkParentToStudent,
  unlinkParentFromStudent,
  fetchStudentDocuments,
  uploadStudentDocument,
  deleteStudentDocument,
} from '../api/students';
import { fileUrl } from '../api/client';
import PageHeader from '../components/ui/PageHeader';
import Card from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import EmptyState from '../components/ui/EmptyState';
import Spinner from '../components/ui/Spinner';
import TextField from '../components/ui/TextField';
import Select from '../components/ui/Select';
import { downloadCSV } from '../utils/csv';
import { UsersIcon, MailIcon, PhoneIcon } from '../components/icons';

const emptyForm = {
  first_name: '',
  last_name: '',
  date_of_birth: '',
  gender: '',
  class_id: '',
  enrollment_date: '',
};

export default function StudentsPage() {
  const { user } = useAuth();
  const isTeacher = user?.role === 'teacher';

  if (isTeacher) {
    return <TeacherStudentsView />;
  }

  return <AdminStudentsView />;
}

function AdminStudentsView() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [students, setStudents] = useState([]);
  const [classes, setClasses] = useState([]);
  const [parents, setParents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [classFilter, setClassFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [expandedId, setExpandedId] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [studentParents, setStudentParents] = useState({});
  const [linkForm, setLinkForm] = useState({ parent_id: '', relationship: '' });
  const [busyId, setBusyId] = useState(null);
  const [studentDocuments, setStudentDocuments] = useState({});
  const [docFile, setDocFile] = useState(null);
  const [docError, setDocError] = useState(null);
  const [docUploading, setDocUploading] = useState(false);

  useEffect(() => {
    if (!isAdmin) return;
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classFilter]);

  async function loadData() {
    setLoading(true);
    setError(null);
    try {
      const [studentsData, classesData, parentsData] = await Promise.all([
        fetchStudents(classFilter ? { class_id: classFilter } : {}),
        fetchClasses(),
        fetchStaff({ role: 'parent' }),
      ]);
      setStudents(studentsData);
      setClasses(classesData);
      setParents(parentsData);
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

  async function handleCreate(e) {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      const payload = { ...form };
      Object.keys(payload).forEach((key) => {
        if (!payload[key]) delete payload[key];
      });
      await createStudent(payload);
      setForm(emptyForm);
      setShowForm(false);
      await loadData();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleExpand(student) {
    if (expandedId === student.id) {
      setExpandedId(null);
      return;
    }
    setExpandedId(student.id);
    setEditForm({
      first_name: student.first_name,
      last_name: student.last_name,
      date_of_birth: student.date_of_birth || '',
      gender: student.gender || '',
      class_id: student.class_id || '',
      is_active: student.is_active,
    });
    setLinkForm({ parent_id: '', relationship: '' });
    setDocFile(null);
    setDocError(null);
    if (!studentParents[student.id]) {
      try {
        const data = await fetchStudentParents(student.id);
        setStudentParents((prev) => ({ ...prev, [student.id]: data }));
      } catch (err) {
        setError(err.message);
      }
    }
    if (!studentDocuments[student.id]) {
      try {
        const data = await fetchStudentDocuments(student.id);
        setStudentDocuments((prev) => ({ ...prev, [student.id]: data }));
      } catch (err) {
        setError(err.message);
      }
    }
  }

  async function handleUploadDocument(student) {
    if (!docFile) return;
    setDocError(null);
    setDocUploading(true);
    try {
      const formData = new FormData();
      formData.append('document', docFile);
      const doc = await uploadStudentDocument(student.id, formData);
      setStudentDocuments((prev) => ({ ...prev, [student.id]: [doc, ...(prev[student.id] || [])] }));
      setDocFile(null);
    } catch (err) {
      setDocError(err.message);
    } finally {
      setDocUploading(false);
    }
  }

  async function handleDeleteDocument(student, docId) {
    setDocError(null);
    try {
      await deleteStudentDocument(student.id, docId);
      setStudentDocuments((prev) => ({
        ...prev,
        [student.id]: (prev[student.id] || []).filter((d) => d.id !== docId),
      }));
    } catch (err) {
      setDocError(err.message);
    }
  }

  async function handleSaveEdit(student) {
    setBusyId(student.id);
    setError(null);
    try {
      const payload = { ...editForm };
      if (!payload.class_id) payload.class_id = null;
      const updated = await updateStudent(student.id, payload);
      setStudents((prev) => prev.map((s) => (s.id === student.id ? updated : s)));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  async function handleLinkParent(student) {
    if (!linkForm.parent_id) return;
    setBusyId(student.id);
    setError(null);
    try {
      await linkParentToStudent(student.id, linkForm);
      const data = await fetchStudentParents(student.id);
      setStudentParents((prev) => ({ ...prev, [student.id]: data }));
      setLinkForm({ parent_id: '', relationship: '' });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  async function handleUnlinkParent(student, parentId) {
    setBusyId(student.id);
    setError(null);
    try {
      await unlinkParentFromStudent(student.id, parentId);
      const data = await fetchStudentParents(student.id);
      setStudentParents((prev) => ({ ...prev, [student.id]: data }));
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

  const filteredStudents = searchQuery
    ? students.filter((s) =>
        `${s.first_name} ${s.last_name}`.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : students;

  function handleExportCSV() {
    downloadCSV(
      'eleves.csv',
      ['Prénom', 'Nom', 'Classe', 'Date de naissance', 'Genre', "Date d'inscription", 'Statut'],
      filteredStudents.map((s) => [
        s.first_name,
        s.last_name,
        classNameFor(s.class_id),
        s.date_of_birth || '',
        s.gender || '',
        s.enrollment_date || '',
        s.is_active ? 'Actif' : 'Inactif',
      ])
    );
  }

  return (
    <div>
      <PageHeader
        title="Élèves"
        description="Gérez les élèves inscrits et leurs parents associés."
        icon={UsersIcon}
        action={
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="w-full rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 sm:w-auto"
          >
            {showForm ? 'Fermer' : '+ Nouvel élève'}
          </button>
        }
      />

      {showForm && (
        <Card padded className="mt-6">
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <TextField label="Prénom" value={form.first_name} onChange={updateField('first_name')} required />
              <TextField label="Nom" value={form.last_name} onChange={updateField('last_name')} required />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <TextField
                label="Date de naissance"
                type="date"
                value={form.date_of_birth}
                onChange={updateField('date_of_birth')}
              />
              <TextField label="Genre" value={form.gender} onChange={updateField('gender')} />
              <TextField
                label="Date d'inscription"
                type="date"
                value={form.enrollment_date}
                onChange={updateField('enrollment_date')}
              />
            </div>
            <Select label="Classe" value={form.class_id} onChange={updateField('class_id')}>
              <option value="">—</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>

            {formError && <p className="text-sm text-red-600">{formError}</p>}

            <button
              type="submit"
              disabled={submitting}
              className="flex items-center gap-2 rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {submitting && <Spinner className="h-4 w-4" />}
              {submitting ? 'Enregistrement...' : "Enregistrer l'élève"}
            </button>
          </form>
        </Card>
      )}

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Select value={classFilter} onChange={(e) => setClassFilter(e.target.value)} className="w-auto">
          <option value="">Toutes les classes</option>
          {classes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
        <input
          type="text"
          placeholder="Rechercher un élève..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full max-w-xs rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/10"
        />
        <button
          type="button"
          onClick={handleExportCSV}
          className="rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
        >
          Exporter CSV
        </button>
      </div>

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      <Card className="mt-4">
        {loading ? (
          <div className="flex justify-center p-10">
            <Spinner className="h-6 w-6 text-indigo-500" />
          </div>
        ) : filteredStudents.length === 0 ? (
          <EmptyState icon={UsersIcon} title="Aucun élève pour le moment" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="border-b border-gray-200 bg-gray-50 text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-4 py-3">Élève</th>
                  <th className="px-4 py-3">Classe</th>
                  <th className="px-4 py-3">Statut</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {filteredStudents.map((student) => (
                  <Fragment key={student.id}>
                    <tr className="border-b border-gray-100 last:border-0">
                      <td className="px-4 py-3 font-medium text-gray-900">
                        {student.first_name} {student.last_name}
                      </td>
                      <td className="px-4 py-3 text-gray-600">{classNameFor(student.class_id)}</td>
                      <td className="px-4 py-3">
                        <Badge variant={student.is_active ? 'green' : 'gray'}>
                          {student.is_active ? 'Actif' : 'Inactif'}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <Link
                          to={`/bulletin/${student.id}`}
                          className="mr-3 text-sm font-medium text-indigo-600 hover:underline"
                        >
                          Bulletin
                        </Link>
                        <button
                          type="button"
                          onClick={() => toggleExpand(student)}
                          className="text-sm font-medium text-indigo-600 hover:underline"
                        >
                          {expandedId === student.id ? 'Fermer' : 'Détails'}
                        </button>
                      </td>
                    </tr>
                    {expandedId === student.id && (
                      <tr className="border-b border-gray-100 bg-gray-50 last:border-0">
                        <td colSpan={4} className="px-4 py-4">
                          <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
                            <div>
                              <h3 className="text-xs font-semibold uppercase text-gray-500">Modifier l'élève</h3>
                              <div className="mt-2 space-y-3">
                                <div className="grid grid-cols-2 gap-3">
                                  <TextField
                                    label="Prénom"
                                    value={editForm.first_name}
                                    onChange={(e) => setEditForm((f) => ({ ...f, first_name: e.target.value }))}
                                  />
                                  <TextField
                                    label="Nom"
                                    value={editForm.last_name}
                                    onChange={(e) => setEditForm((f) => ({ ...f, last_name: e.target.value }))}
                                  />
                                </div>
                                <Select
                                  label="Classe"
                                  value={editForm.class_id}
                                  onChange={(e) => setEditForm((f) => ({ ...f, class_id: e.target.value }))}
                                >
                                  <option value="">—</option>
                                  {classes.map((c) => (
                                    <option key={c.id} value={c.id}>
                                      {c.name}
                                    </option>
                                  ))}
                                </Select>
                                <Select
                                  label="Statut"
                                  value={editForm.is_active ? 'active' : 'inactive'}
                                  onChange={(e) =>
                                    setEditForm((f) => ({ ...f, is_active: e.target.value === 'active' }))
                                  }
                                >
                                  <option value="active">Actif</option>
                                  <option value="inactive">Inactif</option>
                                </Select>
                                <button
                                  type="button"
                                  onClick={() => handleSaveEdit(student)}
                                  disabled={busyId === student.id}
                                  className="rounded-md bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
                                >
                                  Enregistrer
                                </button>
                              </div>
                            </div>

                            <div>
                              <h3 className="text-xs font-semibold uppercase text-gray-500">Parents associés</h3>
                              {!studentParents[student.id] ? (
                                <p className="mt-1 text-sm text-gray-500">Chargement...</p>
                              ) : studentParents[student.id].length === 0 ? (
                                <p className="mt-1 text-sm text-gray-500">Aucun parent associé.</p>
                              ) : (
                                <ul className="mt-1 space-y-1">
                                  {studentParents[student.id].map((p) => (
                                    <li
                                      key={p.id}
                                      className="flex items-center justify-between text-sm text-gray-700"
                                    >
                                      <span>
                                        {p.users.full_name}
                                        {p.relationship ? ` (${p.relationship})` : ''}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => handleUnlinkParent(student, p.users.id)}
                                        className="text-xs font-medium text-red-600 hover:underline"
                                      >
                                        Dissocier
                                      </button>
                                    </li>
                                  ))}
                                </ul>
                              )}

                              <div className="mt-3 flex flex-wrap items-center gap-2">
                                <Select
                                  value={linkForm.parent_id}
                                  onChange={(e) => setLinkForm((f) => ({ ...f, parent_id: e.target.value }))}
                                  className="w-auto"
                                >
                                  <option value="">Choisir un parent</option>
                                  {parents.map((p) => (
                                    <option key={p.id} value={p.id}>
                                      {p.full_name}
                                    </option>
                                  ))}
                                </Select>
                                <input
                                  type="text"
                                  placeholder="Lien (père, mère...)"
                                  value={linkForm.relationship}
                                  onChange={(e) => setLinkForm((f) => ({ ...f, relationship: e.target.value }))}
                                  className="w-32 rounded-md border border-gray-300 px-2 py-1.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleLinkParent(student)}
                                  disabled={busyId === student.id}
                                  className="rounded-md border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-100 disabled:opacity-50"
                                >
                                  Associer
                                </button>
                              </div>
                            </div>

                            <div>
                              <h3 className="text-xs font-semibold uppercase text-gray-500">Dossier (documents)</h3>
                              {!studentDocuments[student.id] ? (
                                <p className="mt-1 text-sm text-gray-500">Chargement...</p>
                              ) : studentDocuments[student.id].length === 0 ? (
                                <p className="mt-1 text-sm text-gray-500">Aucun document pour le moment.</p>
                              ) : (
                                <ul className="mt-1 space-y-1">
                                  {studentDocuments[student.id].map((doc) => (
                                    <li
                                      key={doc.id}
                                      className="flex items-center justify-between text-sm text-gray-700"
                                    >
                                      <a
                                        href={fileUrl(doc.file_url)}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="truncate text-indigo-600 hover:underline"
                                      >
                                        {doc.label || 'Document'}
                                      </a>
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteDocument(student, doc.id)}
                                        className="ml-2 flex-none text-xs font-medium text-red-600 hover:underline"
                                      >
                                        Supprimer
                                      </button>
                                    </li>
                                  ))}
                                </ul>
                              )}

                              <div className="mt-3 space-y-2">
                                <input
                                  type="file"
                                  accept="image/*,application/pdf"
                                  onChange={(e) => setDocFile(e.target.files?.[0] || null)}
                                  className="block w-full text-xs text-gray-600 file:mr-2 file:rounded-md file:border-0 file:bg-indigo-50 file:px-2 file:py-1.5 file:text-xs file:font-medium file:text-indigo-600 hover:file:bg-indigo-100"
                                />
                                {docError && <p className="text-xs text-red-600">{docError}</p>}
                                <button
                                  type="button"
                                  onClick={() => handleUploadDocument(student)}
                                  disabled={!docFile || docUploading}
                                  className="rounded-md border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-100 disabled:opacity-50"
                                >
                                  {docUploading ? 'Envoi...' : 'Ajouter au dossier'}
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

function TeacherStudentsView() {
  const [searchParams] = useSearchParams();
  const requestedClassId = searchParams.get('class');
  const [classes, setClasses] = useState([]);
  const [classId, setClassId] = useState('');
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');

  const [expandedId, setExpandedId] = useState(null);
  const [studentParents, setStudentParents] = useState({});
  const [parentsLoading, setParentsLoading] = useState(false);

  useEffect(() => {
    loadClasses();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!classId) return;
    loadStudents(classId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classId]);

  async function loadClasses() {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchClasses();
      setClasses(data);
      if (requestedClassId && data.some((c) => c.id === requestedClassId)) setClassId(requestedClassId);
      else if (data.length > 0) setClassId(data[0].id);
      else setLoading(false);
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  }

  async function loadStudents(id) {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchStudents({ class_id: id });
      setStudents(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function toggleExpand(student) {
    if (expandedId === student.id) {
      setExpandedId(null);
      return;
    }
    setExpandedId(student.id);
    if (!studentParents[student.id]) {
      setParentsLoading(true);
      try {
        const data = await fetchStudentParents(student.id);
        setStudentParents((prev) => ({ ...prev, [student.id]: data }));
      } catch (err) {
        setError(err.message);
      } finally {
        setParentsLoading(false);
      }
    }
  }

  const filteredStudents = searchQuery
    ? students.filter((s) => `${s.first_name} ${s.last_name}`.toLowerCase().includes(searchQuery.toLowerCase()))
    : students;

  return (
    <div>
      <PageHeader
        title="Mes élèves"
        description="Consultez la liste de vos élèves et les contacts de leurs parents."
        icon={UsersIcon}
        accent="emerald"
      />

      {classes.length > 1 && (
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
        <Card className="mt-6">
          <EmptyState
            icon={UsersIcon}
            title="Aucune classe assignée"
            description="Contactez l'administration pour être affecté à une classe."
          />
        </Card>
      )}

      {classes.length > 0 && (
        <div className="mt-6">
          <input
            type="text"
            placeholder="Rechercher un élève..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full max-w-xs rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-emerald-500 focus:outline-none focus:ring-4 focus:ring-emerald-500/10"
          />
        </div>
      )}

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      {classes.length > 0 && (
        <Card className="mt-4">
          {loading ? (
            <div className="flex justify-center p-10">
              <Spinner className="h-6 w-6 text-emerald-500" />
            </div>
          ) : filteredStudents.length === 0 ? (
            <EmptyState icon={UsersIcon} title="Aucun élève dans cette classe" />
          ) : (
            <div className="divide-y divide-gray-100">
              {filteredStudents.map((student) => (
                <div key={student.id}>
                  <div className="flex items-center justify-between px-4 py-3">
                    <span className="font-medium text-gray-900">
                      {student.first_name} {student.last_name}
                    </span>
                    <div className="flex items-center gap-3">
                      <Link
                        to={`/bulletin/${student.id}`}
                        className="text-sm font-medium text-emerald-600 hover:underline"
                      >
                        Bulletin
                      </Link>
                      <button
                        type="button"
                        onClick={() => toggleExpand(student)}
                        className="text-sm font-medium text-emerald-600 hover:underline"
                      >
                        {expandedId === student.id ? 'Fermer' : 'Parents'}
                      </button>
                    </div>
                  </div>
                  {expandedId === student.id && (
                    <div className="border-t border-gray-100 bg-gray-50 px-4 py-3">
                      <h3 className="text-xs font-semibold uppercase text-gray-500">Parents / tuteurs</h3>
                      {parentsLoading && !studentParents[student.id] ? (
                        <p className="mt-1 text-sm text-gray-500">Chargement...</p>
                      ) : studentParents[student.id]?.length === 0 ? (
                        <p className="mt-1 text-sm text-gray-500">Aucun parent associé.</p>
                      ) : (
                        <ul className="mt-2 space-y-2">
                          {studentParents[student.id]?.map((p) => (
                            <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                              <span className="text-gray-700">
                                {p.users.full_name}
                                {p.relationship ? ` (${p.relationship})` : ''}
                              </span>
                              <span className="flex items-center gap-3">
                                {p.users.email && (
                                  <a
                                    href={`mailto:${p.users.email}`}
                                    className="flex items-center gap-1 text-xs font-medium text-emerald-600 hover:underline"
                                  >
                                    <MailIcon className="h-3.5 w-3.5" />
                                    {p.users.email}
                                  </a>
                                )}
                                {p.users.phone && (
                                  <span className="flex items-center gap-1 text-xs text-gray-500">
                                    <PhoneIcon className="h-3.5 w-3.5" />
                                    {p.users.phone}
                                  </span>
                                )}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
