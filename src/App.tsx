import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import { StoreProvider } from './context/StoreContext';
import { ShopPage } from './pages/ShopPage';
import { LoginPage } from './pages/LoginPage';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { SalesReportPage } from './pages/SalesReportPage';
import { PosPage } from './pages/PosPage';
import { SalesHistoryPage } from './pages/SalesHistoryPage';
import { StockPage } from './pages/StockPage';
import { CustomersPage } from './pages/CustomersPage';
import { CashiersPage } from './pages/CashiersPage';
import { OffersPage } from './pages/OffersPage';
import { SuppliersPage } from './pages/SuppliersPage';
import { CashLogsPage } from './pages/CashLogsPage';
import { ShiftsPage } from './pages/ShiftsPage';
import { VisitorsPage } from './pages/VisitorsPage';
import { CustomerProfilePage } from './pages/CustomerProfilePage';

export default function App() {
  return (
    <ErrorBoundary>
      <StoreProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<ShopPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/dashboard" element={<AdminDashboardPage />} />
            <Route path="/admin" element={<AdminLoginPage />} />
            <Route path="/sales-report" element={<SalesReportPage />} />
            <Route path="/shifts" element={<ShiftsPage />} />
            <Route path="/pos" element={<PosPage />} />
            <Route path="/sales-history" element={<SalesHistoryPage />} />
            <Route path="/stock" element={<StockPage />} />
            <Route path="/customers" element={<CustomersPage />} />
            <Route path="/cashiers" element={<CashiersPage />} />
            <Route path="/offers" element={<OffersPage />} />
            <Route path="/suppliers" element={<SuppliersPage />} />
            <Route path="/cash-logs" element={<CashLogsPage />} />
            <Route path="/visitors" element={<VisitorsPage />} />
            <Route path="/:username" element={<CustomerProfilePage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </StoreProvider>
    </ErrorBoundary>
  );
}
