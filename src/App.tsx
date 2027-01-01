import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { StoreProvider } from './context/StoreContext';
import { ShopPage } from './pages/ShopPage';
import { LoginPage } from './pages/LoginPage';
import { PosPage } from './pages/PosPage';
import { StockPage } from './pages/StockPage';

export default function App() {
  return (
    <StoreProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<ShopPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/pos" element={<PosPage />} />
          <Route path="/stock" element={<StockPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </StoreProvider>
  );
}
