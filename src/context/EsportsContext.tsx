import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { User } from '@supabase/supabase-js';
import {
  AppSettings,
  BracketBestOf,
  ClubTeam,
  EsportsDatabase,
  Game,
  Player,
  TeamRoleType,
  Tournament,
} from '../types/esports';
import {
  addGame,
  addParticipantsToTournament,
  assignPlayerToTeam,
  cloneTournament,
  CloneTournamentOptions,
  createClubTeam,
  createTeamInTournament,
  createTournament,
  ClubTeamInput,
  deleteClubTeam,
  deleteGame,
  deleteMatchFromTournament,
  deletePlayerFromPool,
  deleteTeamFromTournament,
  deleteTournament,
  GameInput,
  MatchInput,
  PlayerInput,
  removeParticipantFromTournament,
  removePlayerFromTeam,
  replaceTournamentTeamsWithDistribution,
  setTeamCaptain,
  TournamentInput,
  updateGame,
  importClubTeamToTournament,
  updateTeamDetails,
  updateTeamNotes,
  updateClubTeam,
  updateTournamentGeneralNotes,
  updateTournamentMeta,
  createSingleEliminationBracket,
  updateTournamentBracketScore,
  updateExternalTournamentTeam,
  updateExternalTournamentResult,
  upsertMatchInTournament,
  upsertPlayer,
} from '../services/domain';
import {
  createEmptyDatabase,
  loadDiskDatabase,
  loadLegacyDatabase,
  LocalStorageAdapter,
  normalizeDatabase,
  saveDiskDatabase,
  StorageAdapter,
} from '../services/storage';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { generateId } from '../utils/id';
import {
  applyBulkPlayerImport,
  BulkPlayerImportRow,
  DuplicateImportStrategy,
} from '../services/bulkPlayerImport';
import {
  createDatabaseResetUndoAction,
  createGameUndoAction,
  createMatchUndoAction,
  createParticipantUndoAction,
  createPlayerUndoAction,
  createRosterRemovalUndoAction,
  createTeamUndoAction,
  createTournamentUndoAction,
  UndoAction,
  UndoMembership,
} from '../services/undo';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

interface EsportsContextValue {
  db: EsportsDatabase;
  supabaseEnabled: boolean;
  authReady: boolean;
  authUser: User | null;
  workspaceError: string;
  canMigrateLocalData: boolean;
  databaseReady: boolean;
  diskStatus: 'loading' | 'saving' | 'saved' | 'offline';
  lastSavedAt: string;
  toasts: ToastMessage[];
  undoAction: UndoAction | null;
  dismissToast: (id: string) => void;
  dismissUndo: () => void;
  undoLastDelete: () => void;
  notify: (text: string, type?: ToastMessage['type']) => void;
  handleSignIn: (email: string, password: string) => Promise<void>;
  handleSignUp: (
    clubName: string,
    email: string,
    password: string
  ) => Promise<{ requiresEmailConfirmation: boolean }>;
  handleSignOut: () => Promise<void>;
  handleRetryCloudLoad: () => void;
  handleMigrateLocalData: () => Promise<void>;

  // Games
  handleAddGame: (input: GameInput) => Game;
  handleUpdateGame: (gameId: string, input: GameInput) => void;
  handleDeleteGame: (gameId: string) => void;

  // Players
  handleUpsertPlayer: (input: PlayerInput, existingId?: string) => Player;
  handleBulkImportPlayers: (
    rows: BulkPlayerImportRow[],
    duplicateStrategy: DuplicateImportStrategy
  ) => { created: number; updated: number; skipped: number };
  handleDeletePlayer: (playerId: string) => void;

  // Tournaments
  handleCreateTournament: (input: TournamentInput) => Tournament;
  handleUpdateTournamentMeta: (tournamentId: string, input: TournamentInput) => void;
  handleSaveTournamentBracket: (
    tournamentId: string,
    teamIds: string[],
    pairings: Array<[string | null, string | null]>,
    bestOf: BracketBestOf
  ) => void;
  handleUpdateTournamentBracketScore: (
    tournamentId: string,
    matchId: string,
    score1: number,
    score2: number
  ) => void;
  handleSetExternalTournamentTeam: (tournamentId: string, teamId: string, included: boolean) => void;
  handleUpdateExternalTournamentResult: (
    tournamentId: string,
    teamId: string,
    updates: Partial<{ placement: string; notes: string }>
  ) => void;
  handleCloneTournament: (sourceId: string, options: CloneTournamentOptions) => Tournament;
  handleDeleteTournament: (tournamentId: string) => void;

  // Participants
  handleAddParticipants: (tournamentId: string, playerIds: string[]) => void;
  handleRemoveParticipant: (tournamentId: string, playerId: string) => void;

  // Teams
  handleCreateTeam: (tournamentId: string, name: string, description?: string) => void;
  handleUpdateTeam: (tournamentId: string, teamId: string, name: string, description?: string) => void;
  handleDeleteTeam: (tournamentId: string, teamId: string) => void;
  handleCreateClubTeam: (input: ClubTeamInput) => ClubTeam;
  handleUpdateClubTeam: (teamId: string, input: ClubTeamInput) => void;
  handleDeleteClubTeam: (teamId: string) => void;
  handleImportClubTeamToTournament: (tournamentId: string, clubTeamId: string) => void;
  handleReplaceTournamentTeams: (
    tournamentId: string,
    teams: Array<{ name: string; starters: string[]; substitutes: string[] }>
  ) => void;
  handleAssignPlayerToTeam: (
    tournamentId: string,
    teamId: string,
    playerId: string,
    role: TeamRoleType,
    targetIndex?: number
  ) => void;
  handleRemovePlayerFromTeam: (tournamentId: string, teamId: string, playerId: string) => void;
  handleSetTeamCaptain: (tournamentId: string, teamId: string, captainPlayerId?: string) => void;

  // Notes
  handleUpdateTournamentGeneralNotes: (tournamentId: string, notes: string) => void;
  handleUpdateTeamNotes: (tournamentId: string, teamId: string, notes: string) => void;

  // Matches
  handleUpsertMatch: (tournamentId: string, input: MatchInput, existingMatchId?: string) => void;
  handleDeleteMatch: (tournamentId: string, matchId: string) => void;

  // Settings & Backup
  handleUpdateSettings: (settings: AppSettings, showNotification?: boolean) => void;
  handleRestoreDatabase: (nextDb: EsportsDatabase) => void;
  handleResetDatabase: () => void;
}

const EsportsContext = createContext<EsportsContextValue | null>(null);

function isLocalDevelopmentHost(): boolean {
  return ['localhost', '127.0.0.1', '::1'].includes(window.location.hostname);
}

function hasSavedRecords(database: EsportsDatabase): boolean {
  return Boolean(
    database.games.length ||
    database.players.length ||
    database.tournaments.length ||
    database.clubTeams.length
  );
}

async function findLocalMigrationDatabase(): Promise<EsportsDatabase | null> {
  let diskDatabase: EsportsDatabase | null = null;
  try {
    diskDatabase = (await loadDiskDatabase()).database;
  } catch {
    // The local disk API is optional when using a hosted Supabase deployment.
  }
  if (diskDatabase && hasSavedRecords(diskDatabase)) return diskDatabase;
  const legacyDatabase = await loadLegacyDatabase();
  if (legacyDatabase && hasSavedRecords(legacyDatabase)) return legacyDatabase;
  return diskDatabase || legacyDatabase;
}

function initialClubName(user: User): string {
  const metadataClubName = user.user_metadata?.club_name;
  return typeof metadataClubName === 'string' && metadataClubName.trim()
    ? metadataClubName.trim()
    : createEmptyDatabase().settings.clubName;
}

async function saveCloudWorkspace(userId: string, database: EsportsDatabase): Promise<void> {
  if (!supabase) throw new Error('Supabase yapılandırılmamış.');
  const { error } = await supabase.from('club_workspaces').upsert(
    {
      user_id: userId,
      club_name: database.settings.clubName,
      data: database,
    },
    { onConflict: 'user_id' }
  );
  if (error) throw error;
}

export const EsportsProvider: React.FC<{
  children: React.ReactNode;
  adapter?: StorageAdapter;
}> = ({ children, adapter }) => {
  const adapterRef = useRef<StorageAdapter>(adapter);
  const supabaseEnabled = isSupabaseConfigured && !adapterRef.current;
  const legacyStorageRef = useRef(new LocalStorageAdapter());
  const [initialDb] = useState<EsportsDatabase>(
    () => adapterRef.current?.load() ?? createEmptyDatabase()
  );
  const [db, setDb] = useState<EsportsDatabase>(initialDb);
  const [databaseReady, setDatabaseReady] = useState(
    Boolean(adapterRef.current) || !supabaseEnabled
  );
  const [authReady, setAuthReady] = useState(!supabaseEnabled);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const authUserRef = useRef<User | null>(null);
  const [workspaceError, setWorkspaceError] = useState('');
  const [canMigrateLocalData, setCanMigrateLocalData] = useState(false);
  const [cloudLoadNonce, setCloudLoadNonce] = useState(0);
  const [diskStatus, setDiskStatus] = useState<'loading' | 'saving' | 'saved' | 'offline'>(
    adapterRef.current ? 'saved' : 'loading'
  );
  const [lastSavedAt, setLastSavedAt] = useState<string>(
    adapterRef.current ? initialDb.updatedAt : ''
  );
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [undoAction, setUndoAction] = useState<UndoAction | null>(null);
  const skipNextDiskSave = useRef(false);
  const skipNextCloudSave = useRef(false);
  const saveTimer = useRef<number | null>(null);
  const saveQueue = useRef<Promise<void>>(Promise.resolve());
  const saveSequence = useRef(0);
  const latestDb = useRef(initialDb);

  useEffect(() => {
    if (!supabaseEnabled || !supabase) return;
    let active = true;

    const acceptAuthUser = (nextUser: User | null) => {
      if (authUserRef.current?.id !== nextUser?.id) {
        const empty = createEmptyDatabase();
        authUserRef.current = nextUser;
        latestDb.current = empty;
        skipNextCloudSave.current = true;
        setDb(empty);
        setDatabaseReady(false);
        setWorkspaceError('');
        setCanMigrateLocalData(false);
      }
      setAuthUser(nextUser);
      setAuthReady(true);
    };

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) acceptAuthUser(session?.user || null);
    });

    void supabase.auth.getSession()
      .then(({ data, error }) => {
        if (!active) return;
        if (error) {
          console.error('Supabase oturumu okunamadı:', error);
          setAuthReady(true);
          return;
        }
        acceptAuthUser(data.session?.user || null);
      })
      .catch((error: unknown) => {
        if (!active) return;
        console.error('Supabase oturumu denetlenemedi:', error);
        setAuthReady(true);
      });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [supabaseEnabled]);

  useEffect(() => {
    if (adapterRef.current || supabaseEnabled) return;
    let active = true;

    const initialize = async () => {
      try {
        const result = await loadDiskDatabase();
        if (!active) return;
        let database = result.database;
        if (!result.initialized) {
          const legacy = await loadLegacyDatabase();
          if (legacy) {
            database = legacy;
            await saveDiskDatabase(database);
          }
        }
        if (!active) return;
        latestDb.current = database;
        skipNextDiskSave.current = true;
        setDb(database);
        setLastSavedAt(database.updatedAt);
        setDiskStatus('saved');
        setDatabaseReady(true);
      } catch (error) {
        if (!active) return;
        console.error('Disk veritabanı yüklenemedi:', error);
        try {
          const legacy = await loadLegacyDatabase();
          if (legacy) {
            latestDb.current = legacy;
            skipNextDiskSave.current = true;
            setDb(legacy);
            setLastSavedAt(legacy.updatedAt);
          } else {
            latestDb.current = createEmptyDatabase();
            skipNextDiskSave.current = true;
            setDb(latestDb.current);
          }
        } catch (migrationError) {
          console.error('Tarayıcıdaki eski veriler okunamadı:', migrationError);
          latestDb.current = createEmptyDatabase();
          skipNextDiskSave.current = true;
          setDb(latestDb.current);
        }
        setDiskStatus('offline');
        setDatabaseReady(true);
      }
    };

    void initialize();
    return () => {
      active = false;
      if (saveTimer.current !== null) window.clearTimeout(saveTimer.current);
    };
  }, [supabaseEnabled]);

  useEffect(() => {
    if (!supabaseEnabled || !supabase || !authReady) return;
    const client = supabase;
    if (!authUser) {
      setDatabaseReady(true);
      setDiskStatus('saved');
      setWorkspaceError('');
      setCanMigrateLocalData(false);
      return;
    }

    let active = true;
    setDatabaseReady(false);
    setDiskStatus('loading');
    setWorkspaceError('');

    const loadWorkspace = async () => {
      const { data: workspace, error } = await client
        .from('club_workspaces')
        .select('*')
        .eq('user_id', authUser.id)
        .single();

      let row = workspace;
      if (error && error.code !== 'PGRST116') throw error;
      if (!row) {
        const empty = createEmptyDatabase();
        const clubName = initialClubName(authUser);
        empty.settings = { ...empty.settings, clubName };
        const { data: createdWorkspace, error: createError } = await client
          .from('club_workspaces')
          .upsert(
            { user_id: authUser.id, club_name: clubName, data: empty },
            { onConflict: 'user_id' }
          )
          .select('*')
          .single();
        if (createError) throw createError;
        row = createdWorkspace;
      }

      const database = normalizeDatabase(row.data);
      const clubName =
        typeof row.club_name === 'string' && row.club_name.trim()
          ? row.club_name.trim()
          : initialClubName(authUser);
      database.settings = { ...database.settings, clubName };

      if (!active) return;
      latestDb.current = database;
      skipNextCloudSave.current = true;
      setDb(database);
      setLastSavedAt(
        typeof row.updated_at === 'string' ? row.updated_at : database.updatedAt
      );
      setDiskStatus('saved');
      setDatabaseReady(true);

      if (isLocalDevelopmentHost()) {
        try {
          const localDatabase = await findLocalMigrationDatabase();
          if (active) setCanMigrateLocalData(Boolean(localDatabase && hasSavedRecords(localDatabase)));
        } catch (error) {
          console.warn('Yerel aktarım verileri denetlenemedi:', error);
        }
      }
    };

    void loadWorkspace().catch((error: unknown) => {
      if (!active) return;
      console.error('Supabase çalışma alanı yüklenemedi:', error);
      setWorkspaceError(
        error instanceof Error ? error.message : 'Bulut çalışma alanına erişilemedi.'
      );
      setDiskStatus('offline');
    });

    return () => {
      active = false;
    };
  }, [supabaseEnabled, authReady, authUser, cloudLoadNonce]);

  useEffect(() => {
    latestDb.current = db;
  }, [db]);

  useEffect(() => {
    if (!databaseReady || adapterRef.current || supabaseEnabled) return;
    if (skipNextDiskSave.current) {
      skipNextDiskSave.current = false;
      return;
    }

    setDiskStatus('saving');
    if (saveTimer.current !== null) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      const sequence = ++saveSequence.current;
      const snapshot = db;
      saveQueue.current = saveQueue.current
        .catch(() => undefined)
        .then(() => saveDiskDatabase(snapshot))
        .then(() => {
          if (sequence !== saveSequence.current) return;
          setLastSavedAt(new Date().toISOString());
          setDiskStatus('saved');
        })
        .catch((error: unknown) => {
          if (sequence !== saveSequence.current) return;
          console.error('Disk veritabanına kaydedilemedi:', error);
          setDiskStatus('offline');
        });
    }, 400);
    return () => {
      if (saveTimer.current !== null) window.clearTimeout(saveTimer.current);
    };
  }, [db, databaseReady, supabaseEnabled]);

  useEffect(() => {
    if (!supabaseEnabled || !authUser || !databaseReady) return;
    if (skipNextCloudSave.current) {
      skipNextCloudSave.current = false;
      return;
    }

    setDiskStatus('saving');
    if (saveTimer.current !== null) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      const sequence = ++saveSequence.current;
      const snapshot = db;
      const userId = authUser.id;
      saveQueue.current = saveQueue.current
        .catch(() => undefined)
        .then(() => saveCloudWorkspace(userId, snapshot))
        .then(() => {
          if (sequence !== saveSequence.current) return;
          setLastSavedAt(new Date().toISOString());
          setDiskStatus('saved');
        })
        .catch((error: unknown) => {
          if (sequence !== saveSequence.current) return;
          console.error('Supabase çalışma alanına kaydedilemedi:', error);
          setDiskStatus('offline');
        });
    }, 500);
    return () => {
      if (saveTimer.current !== null) window.clearTimeout(saveTimer.current);
    };
  }, [db, databaseReady, authUser, supabaseEnabled]);

  useEffect(() => {
    if (!supabaseEnabled || !supabase || !authUser || !databaseReady) return;
    const retryCloudSave = () => {
      const sequence = ++saveSequence.current;
      setDiskStatus('saving');
      saveQueue.current = saveQueue.current
        .catch(() => undefined)
        .then(() => saveCloudWorkspace(authUser.id, latestDb.current))
        .then(() => {
          if (sequence !== saveSequence.current) return;
          setLastSavedAt(new Date().toISOString());
          setDiskStatus('saved');
        })
        .catch((error: unknown) => {
          if (sequence !== saveSequence.current) return;
          console.error('Bulut bağlantısı yeniden kurulamadı:', error);
          setDiskStatus('offline');
        });
    };
    window.addEventListener('online', retryCloudSave);
    return () => window.removeEventListener('online', retryCloudSave);
  }, [supabaseEnabled, authUser, databaseReady]);

  useEffect(() => {
    if (!databaseReady || adapterRef.current || supabaseEnabled) return;
    const retrySave = () => {
      const sequence = ++saveSequence.current;
      setDiskStatus('saving');
      saveQueue.current = saveQueue.current
        .catch(() => undefined)
        .then(() => saveDiskDatabase(latestDb.current))
        .then(() => {
          if (sequence !== saveSequence.current) return;
          setLastSavedAt(new Date().toISOString());
          setDiskStatus('saved');
        })
        .catch((error: unknown) => {
          if (sequence !== saveSequence.current) return;
          console.error('Disk bağlantısı yeniden kurulamadı:', error);
          setDiskStatus('offline');
        });
    };
    window.addEventListener('online', retrySave);
    return () => window.removeEventListener('online', retrySave);
  }, [databaseReady, supabaseEnabled]);

  useEffect(() => {
    if (!databaseReady || adapterRef.current || supabaseEnabled) return;
    const checkDiskConnection = async () => {
      try {
        const response = await fetch('/api/db', { method: 'HEAD' });
        if (!response.ok) {
          throw new Error(`Yerel veritabanı bağlantısı kesildi (HTTP ${response.status}).`);
        }
        if (diskStatus !== 'offline') return;

        const sequence = ++saveSequence.current;
        setDiskStatus('saving');
        saveQueue.current = saveQueue.current
          .catch(() => undefined)
          .then(() => saveDiskDatabase(latestDb.current))
          .then(() => {
            if (sequence !== saveSequence.current) return;
            setLastSavedAt(new Date().toISOString());
            setDiskStatus('saved');
          })
          .catch((error: unknown) => {
            if (sequence !== saveSequence.current) return;
            console.error('Disk veritabanı eşitlenemedi:', error);
            setDiskStatus('offline');
          });
      } catch (error) {
        if (diskStatus !== 'offline') {
          console.error('Disk bağlantısı denetlenemedi:', error);
          setDiskStatus('offline');
        }
      }
    };

    const timer = window.setInterval(() => {
      void checkDiskConnection();
    }, 10_000);
    return () => window.clearInterval(timer);
  }, [databaseReady, diskStatus, supabaseEnabled]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback((text: string, type: ToastMessage['type'] = 'success') => {
    const id = generateId('toast');
    setToasts((prev) => [...prev, { id, type, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  }, []);

  const handleSignIn = useCallback(async (email: string, password: string) => {
    if (!supabaseEnabled || !supabase) {
      throw new Error('Supabase yapılandırılmamış; yerel modda giriş yapılmaz.');
    }
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
  }, [supabaseEnabled]);

  const handleSignUp = useCallback(
    async (clubName: string, email: string, password: string) => {
      if (!supabaseEnabled || !supabase) {
        throw new Error('Supabase yapılandırılmamış; yerel modda kulüp kaydı kullanılamaz.');
      }
      const cleanClubName = clubName.trim();
      if (!cleanClubName) throw new Error('Kulüp / üniversite adı zorunludur.');
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { club_name: cleanClubName } },
      });
      if (error) throw error;

      if (data.session && data.user) {
        const empty = createEmptyDatabase();
        empty.settings = { ...empty.settings, clubName: cleanClubName };
        await saveCloudWorkspace(data.user.id, empty);
      }
      return { requiresEmailConfirmation: !data.session };
    },
    [supabaseEnabled]
  );

  const handleSignOut = useCallback(async () => {
    if (!supabaseEnabled || !supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  }, [supabaseEnabled]);

  const handleRetryCloudLoad = useCallback(() => {
    setCloudLoadNonce((current) => current + 1);
  }, []);

  const handleMigrateLocalData = useCallback(async () => {
    if (!supabaseEnabled || !supabase || !authUser) {
      throw new Error('Yerel aktarım için Supabase hesabıyla giriş yapın.');
    }
    if (!isLocalDevelopmentHost()) {
      throw new Error('Yerel veri aktarımı yalnızca localhost üzerinde kullanılabilir.');
    }
    const localDatabase = await findLocalMigrationDatabase();
    if (!localDatabase || !hasSavedRecords(localDatabase)) {
      setCanMigrateLocalData(false);
      throw new Error('Aktarılabilecek yerel kayıt bulunamadı.');
    }

    const database = normalizeDatabase(localDatabase);
    await saveCloudWorkspace(authUser.id, database);
    skipNextCloudSave.current = true;
    latestDb.current = database;
    setDb(database);
    setLastSavedAt(new Date().toISOString());
    setDiskStatus('saved');
    setCanMigrateLocalData(false);
    notify('Yerel veriler bu kulüp hesabına aktarıldı.');
  }, [supabaseEnabled, authUser, notify]);

  const publishUndoAction = useCallback((action: UndoAction) => {
    setUndoAction(action);
  }, []);

  const commitDb = useCallback((updater: (prev: EsportsDatabase) => EsportsDatabase) => {
    setDb((prev) => {
      const next = updater(prev);
      const stamped: EsportsDatabase = {
        ...next,
        updatedAt: new Date().toISOString(),
      };
      if (adapterRef.current) {
        adapterRef.current.save(stamped);
      } else if (!supabaseEnabled) {
        try {
          legacyStorageRef.current.save(stamped);
        } catch (error) {
          console.warn('Tarayıcı önbelleğine ek yedek yazılamadı:', error);
        }
      }
      if (adapterRef.current) setLastSavedAt(stamped.updatedAt);
      return stamped;
    });
  }, [supabaseEnabled]);

  const handleAddGame = useCallback(
    (input: GameInput): Game => {
      let created!: Game;
      commitDb((prev) => {
        const res = addGame(prev, input);
        created = res.game;
        return res.db;
      });
      notify(`"${created.name}" oyunu eklendi.`);
      return created;
    },
    [commitDb, notify]
  );

  const handleSaveTournamentBracket = useCallback(
    (
      tournamentId: string,
      teamIds: string[],
      pairings: Array<[string | null, string | null]>,
      bestOf: BracketBestOf
    ) => {
      const tournament = db.tournaments.find((item) => item.id === tournamentId);
      if (!tournament || tournament.category !== 'internal') {
        throw new Error('İç saha turnuvası bulunamadı.');
      }
      if (
        teamIds.length !== tournament.teams.length ||
        teamIds.some((teamId) => !tournament.teams.some((team) => team.id === teamId))
      ) {
        throw new Error('Turnuva ağacında yalnızca bu turnuvanın takımları kullanılabilir.');
      }
      const bracketRounds = createSingleEliminationBracket(teamIds, pairings, bestOf);
      commitDb((prev) =>
        prev.tournaments.some((item) => item.id === tournamentId && item.category === 'internal')
          ? {
              ...prev,
              tournaments: prev.tournaments.map((item) =>
                item.id === tournamentId
                  ? { ...item, bracketRounds, updatedAt: new Date().toISOString() }
                  : item
              ),
            }
          : prev
      );
      notify('Turnuva ağacı kaydedildi.');
    },
    [db.tournaments, commitDb, notify]
  );

  const handleUpdateTournamentBracketScore = useCallback(
    (tournamentId: string, matchId: string, score1: number, score2: number) => {
      commitDb((prev) => updateTournamentBracketScore(prev, tournamentId, matchId, score1, score2));
    },
    [commitDb]
  );

  const handleSetExternalTournamentTeam = useCallback(
    (tournamentId: string, teamId: string, included: boolean) => {
      commitDb((prev) => updateExternalTournamentTeam(prev, tournamentId, teamId, included));
    },
    [commitDb]
  );

  const handleUpdateExternalTournamentResult = useCallback(
    (tournamentId: string, teamId: string, updates: Partial<{ placement: string; notes: string }>) => {
      commitDb((prev) => updateExternalTournamentResult(prev, tournamentId, teamId, updates));
    },
    [commitDb]
  );

  const handleUpdateGame = useCallback(
    (gameId: string, input: GameInput) => {
      commitDb((prev) => updateGame(prev, gameId, input));
      notify('Oyun bilgileri güncellendi.');
    },
    [commitDb, notify]
  );

  const handleDeleteGame = useCallback(
    (gameId: string) => {
      const index = db.games.findIndex((game) => game.id === gameId);
      if (index < 0) return;
      const game = db.games[index];
      commitDb((prev) => deleteGame(prev, gameId));
      publishUndoAction(createGameUndoAction(game, index));
    },
    [db.games, commitDb, publishUndoAction]
  );

  const handleUpsertPlayer = useCallback(
    (input: PlayerInput, existingId?: string): Player => {
      let resultPlayer!: Player;
      commitDb((prev) => {
        const res = upsertPlayer(prev, input, existingId);
        resultPlayer = res.player;
        return res.db;
      });
      notify(
        existingId
          ? `"${resultPlayer.nickname}" güncellendi.`
          : `"${resultPlayer.nickname}" oyuncu havuzuna eklendi.`
      );
      return resultPlayer;
    },
    [commitDb, notify]
  );

  const handleBulkImportPlayers = useCallback(
    (
      rows: BulkPlayerImportRow[],
      duplicateStrategy: DuplicateImportStrategy
    ): { created: number; updated: number; skipped: number } => {
      let result = { created: 0, updated: 0, skipped: 0 };
      commitDb((prev) => {
        const imported = applyBulkPlayerImport(prev, rows, duplicateStrategy);
        result = {
          created: imported.created,
          updated: imported.updated,
          skipped: imported.skipped,
        };
        return imported.db;
      });
      notify(
        `İçe aktarma tamamlandı: ${result.created} yeni, ${result.updated} güncellendi, ${result.skipped} atlandı.`
      );
      return result;
    },
    [commitDb, notify]
  );

  const handleDeletePlayer = useCallback(
    (playerId: string) => {
      const index = db.players.findIndex((player) => player.id === playerId);
      if (index < 0) return;
      const player = db.players[index];
      commitDb((prev) => deletePlayerFromPool(prev, playerId));
      publishUndoAction(createPlayerUndoAction(player, index));
    },
    [db.players, commitDb, publishUndoAction]
  );

  const handleCreateTournament = useCallback(
    (input: TournamentInput): Tournament => {
      let created!: Tournament;
      commitDb((prev) => {
        const res = createTournament(prev, input);
        created = res.tournament;
        return res.db;
      });
      notify(`"${created.name}" turnuvası oluşturuldu.`);
      return created;
    },
    [commitDb, notify]
  );

  const handleUpdateTournamentMeta = useCallback(
    (tournamentId: string, input: TournamentInput) => {
      commitDb((prev) => updateTournamentMeta(prev, tournamentId, input));
      notify('Turnuva bilgileri güncellendi.');
    },
    [commitDb, notify]
  );

  const handleCloneTournament = useCallback(
    (sourceId: string, options: CloneTournamentOptions): Tournament => {
      let cloned!: Tournament;
      commitDb((prev) => {
        const res = cloneTournament(prev, sourceId, options);
        cloned = res.tournament;
        return res.db;
      });
      notify(`"${cloned.name}" olarak kopyalandı.`);
      return cloned;
    },
    [commitDb, notify]
  );

  const handleDeleteTournament = useCallback(
    (tournamentId: string) => {
      const index = db.tournaments.findIndex((tournament) => tournament.id === tournamentId);
      if (index < 0) return;
      const tournament = db.tournaments[index];
      commitDb((prev) => deleteTournament(prev, tournamentId));
      publishUndoAction(createTournamentUndoAction(tournament, index));
    },
    [db.tournaments, commitDb, publishUndoAction]
  );

  const handleAddParticipants = useCallback(
    (tournamentId: string, playerIds: string[]) => {
      if (playerIds.length === 0) return;
      commitDb((prev) => addParticipantsToTournament(prev, tournamentId, playerIds));
      notify(`${playerIds.length} oyuncu turnuvaya eklendi.`);
    },
    [commitDb, notify]
  );

  const handleRemoveParticipant = useCallback(
    (tournamentId: string, playerId: string) => {
      const tournament = db.tournaments.find((item) => item.id === tournamentId);
      const participantIndex =
        tournament?.participants.findIndex((item) => item.playerId === playerId) ?? -1;
      if (!tournament || participantIndex < 0) return;
      const participant = tournament.participants[participantIndex];
      const memberships: UndoMembership[] = tournament.teams.flatMap<UndoMembership>((team) => {
        const starterIndex = team.starters.indexOf(playerId);
        const substituteIndex = team.substitutes.indexOf(playerId);
        if (starterIndex >= 0) {
          return [{
            teamId: team.id,
            role: 'starter' as const,
            index: starterIndex,
            wasCaptain: team.captainPlayerId === playerId,
          }];
        }
        if (substituteIndex >= 0) {
          return [{
            teamId: team.id,
            role: 'substitute' as const,
            index: substituteIndex,
            wasCaptain: false,
          }];
        }
        return [];
      });
      commitDb((prev) => removeParticipantFromTournament(prev, tournamentId, playerId));
      publishUndoAction(
        createParticipantUndoAction(tournamentId, participant, participantIndex, memberships)
      );
    },
    [db.tournaments, commitDb, publishUndoAction]
  );

  const handleCreateTeam = useCallback(
    (tournamentId: string, name: string, description?: string) => {
      commitDb((prev) => createTeamInTournament(prev, tournamentId, name, description).db);
      notify(`"${name.trim()}" takımı oluşturuldu.`);
    },
    [commitDb, notify]
  );

  const handleCreateClubTeam = useCallback(
    (input: ClubTeamInput): ClubTeam => {
      let created!: ClubTeam;
      commitDb((prev) => {
        const result = createClubTeam(prev, input);
        created = result.team;
        return result.db;
      });
      notify(`"${input.name.trim()}" kulüp takımı oluşturuldu.`);
      return created;
    },
    [commitDb, notify]
  );

  const handleUpdateClubTeam = useCallback(
    (teamId: string, input: ClubTeamInput) => {
      commitDb((prev) => updateClubTeam(prev, teamId, input));
      notify('Kulüp takımı güncellendi.');
    },
    [commitDb, notify]
  );

  const handleDeleteClubTeam = useCallback(
    (teamId: string) => {
      commitDb((prev) => deleteClubTeam(prev, teamId));
      notify('Kulüp takımı silindi.');
    },
    [commitDb, notify]
  );

  const handleImportClubTeamToTournament = useCallback(
    (tournamentId: string, clubTeamId: string) => {
      commitDb((prev) => importClubTeamToTournament(prev, tournamentId, clubTeamId));
      notify('Kulüp takımı ve kadrosu turnuvaya aktarıldı.');
    },
    [commitDb, notify]
  );

  const handleUpdateTeam = useCallback(
    (tournamentId: string, teamId: string, name: string, description?: string) => {
      commitDb((prev) => updateTeamDetails(prev, tournamentId, teamId, name, description));
      notify('Takım bilgileri güncellendi.');
    },
    [commitDb, notify]
  );

  const handleDeleteTeam = useCallback(
    (tournamentId: string, teamId: string) => {
      const tournament = db.tournaments.find((item) => item.id === tournamentId);
      const index = tournament?.teams.findIndex((team) => team.id === teamId) ?? -1;
      if (!tournament || index < 0) return;
      const team = tournament.teams[index];
      commitDb((prev) => deleteTeamFromTournament(prev, tournamentId, teamId));
      publishUndoAction(createTeamUndoAction(tournamentId, team, index));
    },
    [db.tournaments, commitDb, publishUndoAction]
  );

  const handleReplaceTournamentTeams = useCallback(
    (
      tournamentId: string,
      teams: Array<{ name: string; starters: string[]; substitutes: string[] }>
    ) => {
      commitDb((prev) => replaceTournamentTeamsWithDistribution(prev, tournamentId, teams));
      notify('Rastgele takım dağılımı kaydedildi.');
    },
    [commitDb, notify]
  );

  const handleAssignPlayerToTeam = useCallback(
    (
      tournamentId: string,
      teamId: string,
      playerId: string,
      role: TeamRoleType,
      targetIndex?: number
    ) => {
      commitDb((prev) =>
        assignPlayerToTeam(prev, tournamentId, teamId, playerId, role, targetIndex)
      );
    },
    [commitDb]
  );

  const handleRemovePlayerFromTeam = useCallback(
    (tournamentId: string, teamId: string, playerId: string) => {
      const tournament = db.tournaments.find((item) => item.id === tournamentId);
      const team = tournament?.teams.find((item) => item.id === teamId);
      if (!tournament || !team) return;
      const starterIndex = team.starters.indexOf(playerId);
      const substituteIndex = team.substitutes.indexOf(playerId);
      const role = starterIndex >= 0 ? 'starter' : 'substitute';
      const index = starterIndex >= 0 ? starterIndex : substituteIndex;
      if (index < 0) return;
      const nickname =
        tournament.participants.find((item) => item.playerId === playerId)?.playerSnapshot.nickname ||
        'Oyuncu';
      const wasCaptain = team.captainPlayerId === playerId;
      commitDb((prev) => removePlayerFromTeam(prev, tournamentId, teamId, playerId));
      publishUndoAction(
        createRosterRemovalUndoAction(
          tournamentId,
          teamId,
          playerId,
          nickname,
          role,
          index,
          wasCaptain
        )
      );
    },
    [db.tournaments, commitDb, publishUndoAction]
  );

  const handleSetTeamCaptain = useCallback(
    (tournamentId: string, teamId: string, captainPlayerId?: string) => {
      commitDb((prev) => setTeamCaptain(prev, tournamentId, teamId, captainPlayerId));
      notify(captainPlayerId ? 'Takım kaptanı atandı.' : 'Takım kaptanı kaldırıldı.');
    },
    [commitDb, notify]
  );

  const handleUpdateTournamentGeneralNotes = useCallback(
    (tournamentId: string, notes: string) => {
      commitDb((prev) => updateTournamentGeneralNotes(prev, tournamentId, notes));
    },
    [commitDb]
  );

  const handleUpdateTeamNotes = useCallback(
    (tournamentId: string, teamId: string, notes: string) => {
      commitDb((prev) => updateTeamNotes(prev, tournamentId, teamId, notes));
    },
    [commitDb]
  );

  const handleUpsertMatch = useCallback(
    (tournamentId: string, input: MatchInput, existingMatchId?: string) => {
      commitDb((prev) => upsertMatchInTournament(prev, tournamentId, input, existingMatchId));
      notify(existingMatchId ? 'Maç güncellendi.' : 'Maç fikstüre eklendi.');
    },
    [commitDb, notify]
  );

  const handleDeleteMatch = useCallback(
    (tournamentId: string, matchId: string) => {
      const tournament = db.tournaments.find((item) => item.id === tournamentId);
      const index = tournament?.matches.findIndex((match) => match.id === matchId) ?? -1;
      if (!tournament || index < 0) return;
      const match = tournament.matches[index];
      commitDb((prev) => deleteMatchFromTournament(prev, tournamentId, matchId));
      publishUndoAction(createMatchUndoAction(tournamentId, match, index));
    },
    [db.tournaments, commitDb, publishUndoAction]
  );

  const handleUpdateSettings = useCallback(
    (settings: AppSettings, showNotification = true) => {
      commitDb((prev) => ({ ...prev, settings }));
      if (showNotification) notify('Ayarlar kaydedildi.');
    },
    [commitDb, notify]
  );

  const handleRestoreDatabase = useCallback(
    (nextDb: EsportsDatabase) => {
      commitDb(() => nextDb);
      notify('Yedek başarıyla geri yüklendi.');
    },
    [commitDb, notify]
  );

  const handleResetDatabase = useCallback(() => {
    const snapshot = structuredClone(db);
    commitDb(() => createEmptyDatabase());
    publishUndoAction(createDatabaseResetUndoAction(snapshot));
  }, [db, commitDb, publishUndoAction]);

  const dismissUndo = useCallback(() => {
    setUndoAction(null);
  }, []);

  const undoLastDelete = useCallback(() => {
    if (!undoAction) return;
    const result = undoAction.restore(db);
    if (result.restored) {
      commitDb(() => result.db);
      setUndoAction(null);
      notify(`${undoAction.message.replace(/ silindi\.?$/, '')} geri alındı.`);
    } else {
      notify('Kayıt geri yüklenemedi; mevcut veriler korunuyor.', 'error');
    }
  }, [db, undoAction, commitDb, notify]);

  const value = useMemo<EsportsContextValue>(
    () => ({
      db,
      supabaseEnabled,
      authReady,
      authUser,
      workspaceError,
      canMigrateLocalData,
      databaseReady,
      diskStatus,
      lastSavedAt,
      toasts,
      undoAction,
      handleSignIn,
      handleSignUp,
      handleSignOut,
      handleRetryCloudLoad,
      handleMigrateLocalData,
      dismissToast,
      dismissUndo,
      undoLastDelete,
      notify,
      handleAddGame,
      handleUpdateGame,
      handleDeleteGame,
      handleUpsertPlayer,
      handleBulkImportPlayers,
      handleDeletePlayer,
      handleCreateTournament,
      handleUpdateTournamentMeta,
      handleSaveTournamentBracket,
      handleUpdateTournamentBracketScore,
      handleSetExternalTournamentTeam,
      handleUpdateExternalTournamentResult,
      handleCloneTournament,
      handleDeleteTournament,
      handleAddParticipants,
      handleRemoveParticipant,
      handleCreateTeam,
      handleCreateClubTeam,
      handleUpdateClubTeam,
      handleDeleteClubTeam,
      handleImportClubTeamToTournament,
      handleUpdateTeam,
      handleDeleteTeam,
      handleReplaceTournamentTeams,
      handleAssignPlayerToTeam,
      handleRemovePlayerFromTeam,
      handleSetTeamCaptain,
      handleUpdateTournamentGeneralNotes,
      handleUpdateTeamNotes,
      handleUpsertMatch,
      handleDeleteMatch,
      handleUpdateSettings,
      handleRestoreDatabase,
      handleResetDatabase,
    }),
    [
      db,
      supabaseEnabled,
      authReady,
      authUser,
      workspaceError,
      canMigrateLocalData,
      databaseReady,
      diskStatus,
      lastSavedAt,
      toasts,
      undoAction,
      handleSignIn,
      handleSignUp,
      handleSignOut,
      handleRetryCloudLoad,
      handleMigrateLocalData,
      dismissToast,
      dismissUndo,
      undoLastDelete,
      notify,
      handleAddGame,
      handleUpdateGame,
      handleDeleteGame,
      handleUpsertPlayer,
      handleBulkImportPlayers,
      handleDeletePlayer,
      handleCreateTournament,
      handleUpdateTournamentMeta,
      handleSaveTournamentBracket,
      handleUpdateTournamentBracketScore,
      handleSetExternalTournamentTeam,
      handleUpdateExternalTournamentResult,
      handleCloneTournament,
      handleDeleteTournament,
      handleAddParticipants,
      handleRemoveParticipant,
      handleCreateTeam,
      handleCreateClubTeam,
      handleUpdateClubTeam,
      handleDeleteClubTeam,
      handleImportClubTeamToTournament,
      handleUpdateTeam,
      handleDeleteTeam,
      handleReplaceTournamentTeams,
      handleAssignPlayerToTeam,
      handleRemovePlayerFromTeam,
      handleSetTeamCaptain,
      handleUpdateTournamentGeneralNotes,
      handleUpdateTeamNotes,
      handleUpsertMatch,
      handleDeleteMatch,
      handleUpdateSettings,
      handleRestoreDatabase,
      handleResetDatabase,
    ]
  );

  return <EsportsContext.Provider value={value}>{children}</EsportsContext.Provider>;
};

export function useEsports(): EsportsContextValue {
  const ctx = useContext(EsportsContext);
  if (!ctx) {
    throw new Error('useEsports must be used inside EsportsProvider');
  }
  return ctx;
}
