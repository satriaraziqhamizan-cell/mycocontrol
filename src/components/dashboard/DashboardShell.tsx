import { lazy, Suspense, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import {
  Activity,
  Cpu,
  FlaskConical,
  History,
  Layers,
  LogOut,
  Menu,
  Settings,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useMycoRealtimeData } from '../../hooks/useMycoRealtimeData';
import { EmailVerificationBanner } from '../EmailVerificationBanner';
import { DeviceSection } from './DeviceSection';
import { BatchesSection } from './BatchesSection';
import { HistorySection } from './HistorySection';
import { GuideSettingsSection } from './GuideSettingsSection';
import type { DashboardSection } from '../../types/myco';

const OverviewSection = lazy(() =>
  import('./OverviewSection').then((m) => ({ default: m.OverviewSection })),
);
const MaterialTestingSection = lazy(() =>
  import('./MaterialTestingSection').then((m) => ({
    default: m.MaterialTestingSection,
  })),
);

const LOGO_URL = '/images/mycoplast-logo.webp';

interface DashboardShellProps {
  onBackToLanding: () => void;
  onOpenLogin: () => void;
}

const NAV_ITEMS: Array<{
  id: DashboardSection;
  label: string;
  icon: typeof Activity;
}> = [
  { id: 'ringkasan', label: 'Ringkasan', icon: Activity },
  { id: 'perangkat', label: 'Monitoring Perangkat', icon: Cpu },
  { id: 'batch', label: 'Batch Produksi', icon: Layers },
  { id: 'pengujian', label: 'Pengujian Material', icon: FlaskConical },
  { id: 'riwayat', label: 'Riwayat', icon: History },
  { id: 'panduan', label: 'Panduan & Pengaturan', icon: Settings },
];

const ROLE_LABEL = {
  admin: 'Admin',
  peneliti: 'Peneliti',
  tamu: 'Tamu',
  device: 'Perangkat',
} as const;

const VALID_SECTIONS: DashboardSection[] = [
  'ringkasan',
  'perangkat',
  'batch',
  'pengujian',
  'riwayat',
  'panduan',
];

export function DashboardShell({
  onBackToLanding,
  onOpenLogin,
}: DashboardShellProps) {
  const { user, firebaseUser, isGuest, isAdmin, canWrite, needsEmailVerification, logout } =
    useAuth();
  const data = useMycoRealtimeData('MYCOBOX-001', Boolean(firebaseUser));
  const navigate = useNavigate();
  const { section } = useParams<{ section: string }>();

  const [drawerOpen, setDrawerOpen] = useState(false);

  const isValidSection = Boolean(
    section && (VALID_SECTIONS as readonly string[]).includes(section),
  );
  if (!isValidSection) {
    return <Navigate to="/app/ringkasan" replace />;
  }
  const activeSection = section as DashboardSection;

  // Jangan menyimpan email di created_by / author
  const authorLabel = user?.displayName || 'Pengguna';

  const handleSelectSection = (id: DashboardSection) => {
    navigate(`/app/${id}`);
    setDrawerOpen(false);
  };

  const handleLogout = async () => {
    await logout();
    onBackToLanding();
  };

  return (
    <div className="min-h-screen bg-[#FAFAF8] text-[#1A231C] flex">
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 border-r border-[#E4E0D8] bg-white sticky top-0 h-screen">
        <div className="h-16 px-5 border-b border-[#E4E0D8] flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => handleSelectSection('ringkasan')}
            className="inline-flex items-center gap-2.5 text-left cursor-pointer"
          >
            <img
              src={LOGO_URL}
              alt="Logo MYCOPLAST"
              className="w-8 h-8 rounded-full object-cover border border-[#E4E0D8]"
            />
            <span className="font-display font-semibold tracking-tight text-base text-[#1A231C]">
              MYCOCONTROL
            </span>
          </button>
        </div>

        <nav aria-label="Menu dashboard" className="flex-1 overflow-y-auto p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectSection(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors text-left cursor-pointer ${
                  isActive
                    ? 'bg-[#244F31] text-white'
                    : 'text-[#5A635C] hover:bg-[#F3F1EC] hover:text-[#1A231C]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#E4E0D8] space-y-3">
          <div>
            <p className="text-sm font-medium text-[#1A231C] truncate">
              {user?.displayName || 'Tamu'}
            </p>
            <p className="text-xs text-[#5A635C] mt-0.5">
              Peran:{' '}
              <span className="font-medium text-[#244F31]">
                {user ? ROLE_LABEL[user.role] : 'Tamu'}
              </span>
            </p>
          </div>
          {isGuest ? (
            <div className="flex flex-col gap-1.5">
              <button
                type="button"
                onClick={onOpenLogin}
                className="w-full py-2 px-3 text-xs font-medium bg-[#244F31] text-white rounded-lg hover:bg-[#193A23] transition-colors cursor-pointer"
              >
                Masuk dengan Akun
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-medium text-[#5A635C] hover:bg-[#F3F1EC] rounded-lg transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Keluar dari Mode Tamu
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleLogout}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-medium text-[#5A635C] border border-[#E4E0D8] hover:bg-[#F3F1EC] rounded-lg transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Keluar
            </button>
          )}
        </div>
      </aside>

      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#1A231C]/40"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-white border-r border-[#E4E0D8] flex flex-col h-full">
            <div className="h-16 px-4 border-b border-[#E4E0D8] flex items-center justify-between">
              <div className="inline-flex items-center gap-2.5">
                <img
                  src={LOGO_URL}
                  alt="Logo MYCOPLAST"
                  className="w-8 h-8 rounded-full object-cover border border-[#E4E0D8]"
                />
                <span className="font-display font-semibold text-base text-[#1A231C]">
                  MYCOCONTROL
                </span>
              </div>
              <button
                type="button"
                aria-label="Tutup menu"
                onClick={() => setDrawerOpen(false)}
                className="p-2 rounded-lg text-[#5A635C] hover:bg-[#F3F1EC] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <nav aria-label="Menu seluler dashboard" className="flex-1 overflow-y-auto p-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectSection(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-3 rounded-lg text-sm font-medium transition-colors text-left cursor-pointer ${
                      isActive
                        ? 'bg-[#244F31] text-white'
                        : 'text-[#5A635C] hover:bg-[#F3F1EC] hover:text-[#1A231C]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="p-4 border-t border-[#E4E0D8] space-y-2.5">
              <p className="text-sm font-medium text-[#1A231C] truncate">
                {user?.displayName || 'Tamu'} ·{' '}
                <span className="text-[#244F31]">
                  {user ? ROLE_LABEL[user.role] : 'Tamu'}
                </span>
              </p>
              {isGuest && (
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    onOpenLogin();
                  }}
                  className="w-full py-2.5 px-3 text-xs font-medium bg-[#244F31] text-white rounded-lg cursor-pointer"
                >
                  Masuk dengan Akun
                </button>
              )}
              <button
                type="button"
                onClick={handleLogout}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-medium text-[#5A635C] border border-[#E4E0D8] rounded-lg cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                {isGuest ? 'Keluar dari Mode Tamu' : 'Keluar'}
              </button>
            </div>
          </aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="lg:hidden sticky top-0 z-20 h-14 px-4 bg-white border-b border-[#E4E0D8] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              aria-label="Buka menu dashboard"
              onClick={() => setDrawerOpen(true)}
              className="p-2 -ml-2 rounded-lg text-[#1A231C] hover:bg-[#F3F1EC] cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="font-display font-semibold text-base text-[#1A231C] truncate">
              MYCOCONTROL
            </span>
          </div>
          <span className="text-xs font-medium text-[#244F31] whitespace-nowrap shrink-0">
            {user ? ROLE_LABEL[user.role] : 'Tamu'}
          </span>
        </header>

        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          <EmailVerificationBanner />

          {data.device.sensors?.is_simulation && (
            <div className="mb-6 p-4 rounded-xl bg-[#A15C16]/10 border border-[#A15C16]/30 text-xs sm:text-sm font-medium text-[#A15C16]">
              MODE SIMULASI: angka sensor yang tampil adalah data buatan untuk uji coba, bukan hasil pengukuran alat.
            </div>
          )}

          {data.dbError && (
            <div className="mb-6 p-4 rounded-xl bg-[#9B2C2C]/8 border border-[#9B2C2C]/25 text-xs sm:text-sm text-[#7F1D1D] leading-relaxed">
              {data.dbError}
            </div>
          )}

          {activeSection === 'ringkasan' && (
            <Suspense fallback={<p className="text-sm text-[#5A635C]">Memuat ringkasan...</p>}>
              <OverviewSection
                device={data.device}
                activeBatch={data.activeBatch}
                activeThreshold={data.activeThreshold}
                condition={data.condition}
                loading={data.loading}
                fetchHistoryRange={data.fetchHistoryRange}
                onGoToBatches={() => handleSelectSection('batch')}
                onGoToSettings={() => handleSelectSection('panduan')}
              />
            </Suspense>
          )}

          {activeSection === 'perangkat' && (
            <DeviceSection
              device={data.device}
              condition={data.condition}
              offlineTimeoutSeconds={data.offlineTimeoutSeconds}
            />
          )}

          {activeSection === 'batch' && (
            <BatchesSection
              batches={data.batches}
              activeBatchIds={data.device.activeBatchIds}
              thresholds={data.thresholds}
              canWrite={canWrite}
              isAdmin={isAdmin}
              needsEmailVerification={needsEmailVerification}
              authorLabel={authorLabel}
              fetchHistoryRange={data.fetchHistoryRange}
              fetchBatchPhotos={data.fetchBatchPhotos}
              onToggleActiveBatch={data.toggleActiveBatchOnDevice}
              onCreateBatch={data.createBatch}
              onUpdateBatch={data.updateBatch}
              onDeleteBatch={data.deleteBatch}
              onAddObservation={data.addBatchObservation}
            />
          )}

          {activeSection === 'pengujian' && (
            <Suspense fallback={<p className="text-sm text-[#5A635C]">Memuat pengujian material...</p>}>
              <MaterialTestingSection
                tests={data.materialTests}
                batches={data.batches}
                thresholds={data.thresholds}
                canWrite={canWrite}
                isAdmin={isAdmin}
                authorLabel={authorLabel}
                fetchHistoryRange={data.fetchHistoryRange}
                onCreateTest={data.createMaterialTest}
                onDeleteTest={data.deleteMaterialTest}
              />
            </Suspense>
          )}

          {activeSection === 'riwayat' && (
            <HistorySection
              device={data.device}
              fetchHistoryRange={data.fetchHistoryRange}
            />
          )}

          {activeSection === 'panduan' && (
            <GuideSettingsSection
              batches={data.batches}
              thresholds={data.thresholds}
              offlineTimeoutSeconds={data.offlineTimeoutSeconds}
              isAdmin={isAdmin}
              authorLabel={authorLabel}
              onSaveThreshold={data.saveThreshold}
              onDeleteThreshold={data.deleteThreshold}
              onSaveOfflineTimeout={data.saveOfflineTimeout}
            />
          )}
        </main>

        <footer className="border-t border-[#E4E0D8] px-4 sm:px-6 lg:px-8 py-4 text-xs text-[#5A635C] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
          <span>MYCOCONTROL · MYCOPLAST</span>
          <span>Prototipe penelitian, belum tervalidasi</span>
        </footer>
      </div>
    </div>
  );
}
