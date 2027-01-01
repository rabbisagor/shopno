import { Navigate, useParams } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { CustomerDashboardView } from '../components/CustomerDashboardView';

export function CustomerProfilePage() {
  const { username } = useParams<{ username: string }>();
  const { user, accounts } = useStore();

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  const requested = (username ?? '').trim().toLowerCase();

  if (user.role === 'cashier') {
    return <Navigate to="/dashboard" replace />;
  }

  if (user.role === 'customer') {
    if (requested !== user.username.toLowerCase()) {
      return <Navigate to={`/${user.username}`} replace />;
    }
    return <CustomerDashboardView targetUsername={user.username} />;
  }

  // Super Admin can preview any customer's dashboard by /:username
  const matchedCustomer = accounts.find(
    (a) => a.role === 'customer' && a.username.toLowerCase() === requested
  );
  if (!matchedCustomer) {
    return <Navigate to="/dashboard" replace />;
  }
  return <CustomerDashboardView targetUsername={matchedCustomer.username} />;
}
