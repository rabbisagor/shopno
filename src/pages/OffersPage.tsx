import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { AdminHeader } from '../components/AdminHeaderMenu';
import { OffersManager } from '../components/OffersManager';
import { toBnNumber } from '../utils/bn';

export function OffersPage() {
  const { user, offers } = useStore();
  const [modalOpen, setModalOpen] = useState(false);

  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'super_admin') return <Navigate to={user.role === 'cashier' ? '/pos' : '/'} replace />;

  const activeCount = offers.filter((o) => o.active).length;

  return (
    <div className="min-h-screen flex flex-col bg-neutral-50 text-neutral-900 pt-16">
      <AdminHeader title="অফার" />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="bg-white border border-neutral-200 rounded-xl px-5 py-3">
              <div className="text-xs text-neutral-500">মোট অফার</div>
              <div className="text-xl font-bold tabular-nums">{toBnNumber(offers.length)}</div>
            </div>
            <div className="bg-white border border-neutral-200 rounded-xl px-5 py-3">
              <div className="text-xs text-neutral-500">পাবলিশড</div>
              <div className="text-xl font-bold text-[#DC0015] tabular-nums">
                {toBnNumber(activeCount)}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#DC0015] hover:bg-[#B80012] text-white text-sm font-medium whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>নতুন অফার</span>
          </button>
        </div>

        <OffersManager
          modalOpen={modalOpen}
          onCloseModal={() => setModalOpen(false)}
          onOpenNew={() => setModalOpen(true)}
        />
      </main>
    </div>
  );
}
