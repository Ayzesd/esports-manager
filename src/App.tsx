import React, { useEffect, useState } from 'react';
import {
  Gamepad2,
  Home,
  Menu,
  Settings,
  Shield,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { EsportsProvider, useEsports } from './context/EsportsContext';
import { AppSection, TournamentTab } from './types/esports';
import { DashboardPage } from './pages/DashboardPage';
import { PlayersPage } from './pages/PlayersPage';
import { TournamentsPage } from './pages/TournamentsPage';
import { GamesPage } from './pages/GamesPage';
import { SettingsPage } from './pages/SettingsPage';
import { ClubTeamsPage } from './pages/ClubTeamsPage';
import { ToastContainer } from './components/ToastContainer';
import { PlayerFormModal } from './components/PlayerFormModal';
import { GameFormModal } from './components/GameFormModal';
import { TournamentFormModal } from './components/TournamentFormModal';
import { applyThemeToDocument } from './themes/themes';
import { APPLICATION_NAME } from './constants/brand';
import { AuthPage } from './components/AuthPage';

const AppShell: React.FC = () => {
  const {
    db,
    databaseReady,
    diskStatus,
    lastSavedAt,
    supabaseEnabled,
    authReady,
    authUser,
    workspaceError,
    handleSignIn,
    handleSignUp,
    handleSignOut,
    handleRetryCloudLoad,
    notify,
    handleAddGame,
    handleUpsertPlayer,
    handleCreateTournament,
  } = useEsports();
  const { themeId, clubName, clubSlogan, profileImageDataUrl } = db.settings;

  const [section, setSection] = useState<AppSection>('dashboard');
  const [selectedTournamentId, setSelectedTournamentId] = useState<string | null>(null);
  const [tournamentTab, setTournamentTab] = useState<TournamentTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Quick modals from Dashboard
  const [quickGameOpen, setQuickGameOpen] = useState(false);
  const [quickPlayerOpen, setQuickPlayerOpen] = useState(false);
  const [quickTournamentOpen, setQuickTournamentOpen] = useState(false);

  useEffect(() => {
    applyThemeToDocument(themeId);
  }, [themeId]);

  useEffect(() => {
    document.title = APPLICATION_NAME;
  }, []);

  if (supabaseEnabled && !authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface-app text-sm text-zinc-400">
        Bulut oturumu denetleniyor...
      </div>
    );
  }

  if (supabaseEnabled && !authUser) {
    return <AuthPage onSignIn={handleSignIn} onSignUp={handleSignUp} />;
  }

  if (supabaseEnabled && authUser && workspaceError) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-surface-app px-4 text-zinc-100">
        <section className="w-full max-w-lg rounded-2xl border border-rose-900/70 bg-[#13151c] p-6">
          <h1 className="text-lg font-semibold">Bulut çalışma alanı açılamadı</h1>
          <p className="mt-2 text-sm text-zinc-400">{workspaceError}</p>
          <p className="mt-3 text-xs text-zinc-500">
            Supabase SQL Editor'da <code>supabase/schema.sql</code> şemasının kurulu ve RLS politikalarının etkin olduğunu kontrol edin.
          </p>
          <div className="mt-5 flex gap-2">
            <button
              type="button"
              onClick={handleRetryCloudLoad}
              className="rounded-lg bg-rose-800 px-3 py-2 text-sm font-medium hover:bg-rose-700"
            >
              Yeniden Dene
            </button>
            <button
              type="button"
              onClick={() => {
                void handleSignOut().catch((error: unknown) =>
                  notify(error instanceof Error ? error.message : 'Çıkış yapılamadı.', 'error')
                );
              }}
              className="rounded-lg border border-zinc-700 px-3 py-2 text-sm text-zinc-300 hover:bg-zinc-800"
            >
              Çıkış Yap
            </button>
          </div>
        </section>
      </main>
    );
  }

  if (!databaseReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface-app text-sm text-zinc-400">
        {supabaseEnabled ? 'Bulut çalışma alanı yükleniyor...' : 'Yerel veritabanı yükleniyor...'}
      </div>
    );
  }

  const navItems: Array<{
    id: AppSection;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }> = [
    { id: 'dashboard', label: 'Ana Sayfa', icon: <Home className="h-4 w-4" /> },
    {
      id: 'players',
      label: 'Oyuncu Havuzu',
      icon: <Users className="h-4 w-4" />,
      badge: db.players.length,
    },
    {
      id: 'teams',
      label: 'Takımlar',
      icon: <Shield className="h-4 w-4" />,
      badge: db.clubTeams.length,
    },
    {
      id: 'tournaments',
      label: 'Turnuvalar',
      icon: <Trophy className="h-4 w-4" />,
      badge: db.tournaments.length,
    },
    {
      id: 'games',
      label: 'Oyun Yönetimi',
      icon: <Gamepad2 className="h-4 w-4" />,
      badge: db.games.length,
    },
    {
      id: 'settings',
      label: 'Ayarlar / Yedekleme',
      icon: <Settings className="h-4 w-4" />,
    },
  ];

  const navigateTo = (target: AppSection) => {
    setSection(target);
    if (target !== 'tournaments') {
      setSelectedTournamentId(null);
    }
    setMobileMenuOpen(false);
  };

  const openTournament = (tournamentId: string) => {
    setSelectedTournamentId(tournamentId);
    setTournamentTab('overview');
    setSection('tournaments');
    setMobileMenuOpen(false);
  };

  return (
    <div className="flex min-h-screen bg-surface-app text-zinc-100">
      {/* Mobile Header */}
      <header className="fixed inset-x-0 top-0 z-30 flex h-14 items-center justify-between border-b border-zinc-800 bg-surface-sidebar px-4 lg:hidden">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-rose-700/60 bg-rose-900/80 text-white">
            <Gamepad2 className="h-4 w-4" />
          </div>
          <span className="font-bold tracking-tight text-zinc-100">{APPLICATION_NAME}</span>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen((v) => !v)}
          className="rounded-lg p-2 text-zinc-300 hover:bg-zinc-800"
          aria-label="Menüyü aç/kapat"
        >
          {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </header>

      {/* Mobile Overlay */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/60 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 shrink-0 flex-col border-r border-zinc-800/90 bg-surface-sidebar transition-transform duration-150 lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center gap-3 border-b border-zinc-800/90 px-5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-rose-700/60 bg-rose-900/80 text-white shadow-sm">
            <Gamepad2 className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-bold tracking-wide text-zinc-100">
              {APPLICATION_NAME}
            </div>
          </div>
        </div>

        <section
          aria-label="Aktif Kulüp Profili"
          className="mx-3 mt-3 rounded-xl border border-zinc-800 bg-[#13151c] p-3"
        >
          <div className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
            Aktif Kulüp Profili
          </div>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-accent-700/50 bg-accent-tint-15 text-accent-300">
              {profileImageDataUrl ? (
                <img src={profileImageDataUrl} alt={clubName} className="h-full w-full object-cover" />
              ) : (
                <Shield className="h-5 w-5" />
              )}
            </div>
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-zinc-100">{clubName}</div>
              <div className="truncate text-[11px] text-zinc-400">
                {clubSlogan || 'Kulüp sloganı eklenmedi'}
              </div>
            </div>
          </div>
        </section>

        <nav className="flex-1 space-y-1 p-3">
          {navItems.map((item) => {
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTo(item.id)}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? 'border border-rose-800/70 bg-rose-950/60 text-white'
                    : 'border border-transparent text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <span className={active ? 'text-rose-400' : 'text-zinc-500'}>
                    {item.icon}
                  </span>
                  {item.label}
                </span>
                {item.badge !== undefined && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] ${
                      active
                        ? 'bg-rose-900/80 text-rose-100'
                        : 'bg-zinc-900 text-zinc-400'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-zinc-800/90 p-4 text-[11px] text-zinc-500">
          <div
            className="flex items-center gap-2 text-zinc-300"
            title={
              supabaseEnabled
                ? `Son bulut kayıt: ${lastSavedAt ? new Date(lastSavedAt).toLocaleString() : 'Henüz kaydedilmedi'}`
                : `Son kayıt: ${lastSavedAt ? new Date(lastSavedAt).toLocaleString() : 'Henüz kaydedilmedi'}\nKonum: data/esports-db.json`
            }
            role="status"
            aria-live="polite"
          >
            <span
              className={`h-2 w-2 shrink-0 rounded-full ${
                diskStatus === 'saved'
                  ? 'bg-emerald-500'
                  : diskStatus === 'offline'
                    ? 'bg-red-500'
                    : 'animate-pulse bg-amber-400'
              }`}
            />
            {supabaseEnabled
              ? diskStatus === 'saved'
                ? 'Bulut Veritabanı Aktif (Supabase)'
                : diskStatus === 'offline'
                  ? 'Bulut Bağlantısı Yok'
                  : diskStatus === 'saving'
                    ? "Buluta kaydediliyor..."
                    : 'Bulut veritabanı yükleniyor...'
              : diskStatus === 'saved'
                ? 'Yerel Veritabanı Aktif (Disk)'
                : diskStatus === 'offline'
                  ? 'Disk Bağlantısı Yok'
                  : diskStatus === 'saving'
                    ? "Disk'e kaydediliyor..."
                    : 'Disk veritabanı yükleniyor...'}
          </div>
          {supabaseEnabled && authUser && (
            <div className="mt-3 border-t border-zinc-800 pt-3">
              <div className="truncate font-medium text-zinc-200">{clubName}</div>
              <div className="mt-0.5 truncate text-zinc-500">{authUser.email}</div>
              <button
                type="button"
                onClick={() => {
                  void handleSignOut().catch((error: unknown) =>
                    notify(error instanceof Error ? error.message : 'Çıkış yapılamadı.', 'error')
                  );
                }}
                className="mt-2 rounded-md border border-zinc-700 px-2.5 py-1 text-[11px] text-zinc-300 hover:border-rose-800 hover:text-rose-200"
              >
                Çıkış Yap
              </button>
            </div>
          )}
          <div className="mt-3 border-t border-zinc-800 pt-3 font-medium tracking-wide text-zinc-400">
            Yapımcı: Ayazesd
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="min-w-0 flex-1 pt-14 lg:pt-0">
        <div className="mx-auto max-w-7xl p-4 pb-16 sm:p-6 sm:pb-16 lg:p-8">
          {section === 'dashboard' && (
            <DashboardPage
              onNavigate={navigateTo}
              onOpenTournament={openTournament}
              onNewGame={() => setQuickGameOpen(true)}
              onNewPlayer={() => setQuickPlayerOpen(true)}
              onNewTournament={() => setQuickTournamentOpen(true)}
            />
          )}
          {section === 'players' && <PlayersPage />}
          {section === 'teams' && <ClubTeamsPage />}
          {section === 'tournaments' && (
            <TournamentsPage
              selectedTournamentId={selectedTournamentId}
              onSelectTournament={setSelectedTournamentId}
              activeTab={tournamentTab}
              onChangeTab={setTournamentTab}
            />
          )}
          {section === 'games' && <GamesPage />}
          {section === 'settings' && <SettingsPage />}
        </div>
        <footer className="fixed inset-x-0 bottom-0 z-20 border-t border-zinc-800/80 bg-surface-sidebar/95 px-4 py-2 text-center text-[11px] tracking-wide text-zinc-500 backdrop-blur-sm lg:hidden">
          Yapımcı: Ayazesd
        </footer>
      </main>

      {/* Quick Action Modals from Dashboard */}
      <GameFormModal
        isOpen={quickGameOpen}
        onClose={() => setQuickGameOpen(false)}
        onSave={(input) => handleAddGame(input)}
      />

      <PlayerFormModal
        isOpen={quickPlayerOpen}
        games={db.games}
        onClose={() => setQuickPlayerOpen(false)}
        onSave={(input) => handleUpsertPlayer(input)}
      />

      <TournamentFormModal
        isOpen={quickTournamentOpen}
        games={db.games}
        onClose={() => setQuickTournamentOpen(false)}
        onSave={(input) => {
          const created = handleCreateTournament(input);
          openTournament(created.id);
        }}
      />

      <ToastContainer />
    </div>
  );
};

export function App() {
  return (
    <EsportsProvider>
      <AppShell />
    </EsportsProvider>
  );
}

export default App;
