import { useAuth } from '../context/AuthContext';
import PageHeader from '../components/ui/PageHeader';
import AdminDashboard from '../components/dashboard/AdminDashboard';
import TeacherDashboard from '../components/dashboard/TeacherDashboard';
import ParentDashboard from '../components/dashboard/ParentDashboard';
import { HomeIcon } from '../components/icons';

const ROLE_CONTENT = {
  admin: {
    title: 'Tableau de bord administrateur',
    description: 'Gérez les enseignants, parents, classes et élèves de votre école.',
    accent: 'indigo',
  },
  teacher: {
    title: 'Tableau de bord enseignant',
    description: 'Consultez vos classes, prenez les présences et saisissez les notes.',
    accent: 'emerald',
  },
  parent: {
    title: 'Tableau de bord parent',
    description: "Suivez l'assiduité et les notes de vos enfants.",
    accent: 'amber',
  },
};

export default function DashboardPage() {
  const { user } = useAuth();
  const content = ROLE_CONTENT[user?.role] ?? { title: 'Tableau de bord', description: '', accent: 'indigo' };

  return (
    <div>
      <PageHeader title={content.title} description={content.description} icon={HomeIcon} accent={content.accent} />

      {user?.role === 'admin' && <AdminDashboard />}
      {user?.role === 'teacher' && <TeacherDashboard />}
      {user?.role === 'parent' && <ParentDashboard />}
    </div>
  );
}
