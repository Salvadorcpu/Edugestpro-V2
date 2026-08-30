import StaffRolePage from './StaffRolePage';
import { HeartHandIcon } from '../components/icons';

export default function ParentsPage() {
  return (
    <StaffRolePage
      role="parent"
      title="Parents"
      description="Gérez les comptes des parents et tuteurs."
      icon={HeartHandIcon}
      createLabel="+ Nouveau parent"
      emptyTitle="Aucun parent pour le moment"
    />
  );
}
