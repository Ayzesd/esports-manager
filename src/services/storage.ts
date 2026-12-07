import { AppSettings, BackupPayload, EsportsDatabase, ThemeId } from '../types/esports';
import { APPLICATION_NAME } from '../constants/brand';

export const CURRENT_SCHEMA_VERSION = 1;
export const STORAGE_KEY = 'esports_manager_db_v1';

export const DEFAULT_SETTINGS: AppSettings = {
  clubName: 'ESPOR KULÜBÜ',
  clubSlogan: '',
  applicationName: APPLICATION_NAME,
  themeId: 'bordo',
  profileImageDataUrl: '',
  defaultWinPoints: 3,
  defaultDrawPoints: 1,
  defaultLossPoints: 0,
};

const THEME_IDS: ThemeId[] = [
  'bordo',
  'kirmizi',
  'mavi',
  'lacivert',
  'mor',
  'yesil',
  'zumrut',
  'turuncu',
  'altin',
  'gri',
];

export function createEmptyDatabase(): EsportsDatabase {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    updatedAt: new Date().toISOString(),
    settings: { ...DEFAULT_SETTINGS },
    games: [],
    players: [],
    tournaments: [],
    clubTeams: [],
  };
}

export interface StorageAdapter {
  load(): EsportsDatabase;
  save(db: EsportsDatabase): void;
  clear(): void;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function normalizeDatabase(raw: unknown): EsportsDatabase {
  if (!isObject(raw)) {
    throw new Error('Geçersiz veritabanı formatı: Kök nesne bulunamadı.');
  }

  const settingsRaw = isObject(raw.settings) ? raw.settings : {};
  const savedThemeId = THEME_IDS.find((id) => id === settingsRaw.themeId);
  const settings: AppSettings = {
    clubName:
      typeof settingsRaw.clubName === 'string' && settingsRaw.clubName.trim()
        ? settingsRaw.clubName
        : DEFAULT_SETTINGS.clubName,
    clubSlogan: typeof settingsRaw.clubSlogan === 'string' ? settingsRaw.clubSlogan : '',
    applicationName: APPLICATION_NAME,
    themeId: savedThemeId || DEFAULT_SETTINGS.themeId,
    profileImageDataUrl:
      typeof settingsRaw.profileImageDataUrl === 'string' &&
      /^data:image\/(?:png|jpeg|webp);base64,/i.test(settingsRaw.profileImageDataUrl) &&
      settingsRaw.profileImageDataUrl.length <= 1_500_000
        ? settingsRaw.profileImageDataUrl
        : DEFAULT_SETTINGS.profileImageDataUrl,
    defaultWinPoints:
      typeof settingsRaw.defaultWinPoints === 'number' && Number.isFinite(settingsRaw.defaultWinPoints)
        ? settingsRaw.defaultWinPoints
        : DEFAULT_SETTINGS.defaultWinPoints,
    defaultDrawPoints:
      typeof settingsRaw.defaultDrawPoints === 'number' && Number.isFinite(settingsRaw.defaultDrawPoints)
        ? settingsRaw.defaultDrawPoints
        : DEFAULT_SETTINGS.defaultDrawPoints,
    defaultLossPoints:
      typeof settingsRaw.defaultLossPoints === 'number' && Number.isFinite(settingsRaw.defaultLossPoints)
        ? settingsRaw.defaultLossPoints
        : DEFAULT_SETTINGS.defaultLossPoints,
  };

  if (!Array.isArray(raw.games) || !Array.isArray(raw.players) || !Array.isArray(raw.tournaments)) {
    throw new Error('Geçersiz veritabanı yapısı: games, players ve tournaments dizileri zorunludur.');
  }

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
    settings,
    games: raw.games,
    players: raw.players,
    tournaments: raw.tournaments.map((value) => {
      if (!isObject(value)) {
        throw new Error('Geçersiz turnuva kaydı: Turnuva nesnesi bulunamadı.');
      }
      return {
        ...value,
        category: value.category === 'external' ? 'external' : 'internal',
        bracketRounds: Array.isArray(value.bracketRounds) ? value.bracketRounds : [],
        externalResults: Array.isArray(value.externalResults) ? value.externalResults : [],
      };
    }) as EsportsDatabase['tournaments'],
    clubTeams: Array.isArray(raw.clubTeams) ? raw.clubTeams : [],
  };
}

export class LocalStorageAdapter implements StorageAdapter {
  private readonly key: string;

  constructor(key = STORAGE_KEY) {
    this.key = key;
  }

  load(): EsportsDatabase {
    try {
      const serialized = window.localStorage.getItem(this.key);
      if (!serialized) {
        const empty = createEmptyDatabase();
        this.save(empty);
        return empty;
      }
      const parsed: unknown = JSON.parse(serialized);
      return normalizeDatabase(parsed);
    } catch (error) {
      console.error('Veri yüklenirken hata oluştu:', error);
      return createEmptyDatabase();
    }
  }

  save(db: EsportsDatabase): void {
    const payload: EsportsDatabase = {
      ...db,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      updatedAt: new Date().toISOString(),
      settings: { ...db.settings, applicationName: APPLICATION_NAME },
    };
    window.localStorage.setItem(this.key, JSON.stringify(payload));
  }

  clear(): void {
    window.localStorage.removeItem(this.key);
  }
}

export interface DiskDatabaseResponse {
  database: EsportsDatabase;
  initialized: boolean;
}

let pendingDiskLoad: Promise<DiskDatabaseResponse> | null = null;

export function loadDiskDatabase(): Promise<DiskDatabaseResponse> {
  if (!pendingDiskLoad) {
    pendingDiskLoad = fetch('/api/db')
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`Yerel veritabanı okunamadı (HTTP ${response.status}).`);
        }
        const database = normalizeDatabase(await response.json());
        return {
          database,
          initialized: response.headers.get('X-Database-Initialized') !== 'false',
        };
      })
      .finally(() => {
        pendingDiskLoad = null;
      });
  }
  return pendingDiskLoad;
}

export async function saveDiskDatabase(db: EsportsDatabase): Promise<void> {
  const response = await fetch('/api/db', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...db,
      settings: { ...db.settings, applicationName: APPLICATION_NAME },
    }),
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(detail || `Yerel veritabanı kaydedilemedi (HTTP ${response.status}).`);
  }
}

function findLegacyDatabase(value: unknown): EsportsDatabase | null {
  const candidates = Array.isArray(value) ? [...value] : [value];
  if (isObject(value)) {
    candidates.push(value.data, value.database, value.db, ...Object.values(value));
  }

  for (const candidate of candidates) {
    try {
      return normalizeDatabase(
        typeof candidate === 'string' ? JSON.parse(candidate) : candidate
      );
    } catch {
      // Ignore unrelated browser storage values while searching for the legacy database.
    }
  }
  return null;
}

function readLegacyLocalStorage(): EsportsDatabase | null {
  for (const key of [STORAGE_KEY, ...Object.keys(window.localStorage).filter((item) => item !== STORAGE_KEY)]) {
    const value = window.localStorage.getItem(key);
    if (!value) continue;
    const database = findLegacyDatabase(value);
    if (database) return database;
  }
  return null;
}

function readIndexedDatabase(name: string): Promise<EsportsDatabase | null> {
  return new Promise((resolve) => {
    const request = window.indexedDB.open(name);
    request.onerror = () => resolve(null);
    request.onblocked = () => resolve(null);
    request.onsuccess = () => {
      const database = request.result;
      const stores = Array.from(database.objectStoreNames);
      if (stores.length === 0) {
        database.close();
        resolve(null);
        return;
      }

      const transaction = database.transaction(stores, 'readonly');
      const results: unknown[] = [];
      let remaining = stores.length;
      for (const storeName of stores) {
        const getAll = transaction.objectStore(storeName).getAll();
        getAll.onsuccess = () => {
          results.push(...getAll.result);
          remaining -= 1;
          if (remaining === 0) {
            database.close();
            resolve(findLegacyDatabase(results));
          }
        };
        getAll.onerror = () => {
          remaining -= 1;
          if (remaining === 0) {
            database.close();
            resolve(findLegacyDatabase(results));
          }
        };
      }
      transaction.onerror = () => {
        database.close();
        resolve(findLegacyDatabase(results));
      };
    };
  });
}

export async function loadLegacyDatabase(): Promise<EsportsDatabase | null> {
  const localStorageDatabase = readLegacyLocalStorage();
  if (localStorageDatabase) return localStorageDatabase;

  if (!window.indexedDB) return null;
  const factory = window.indexedDB as IDBFactory & {
    databases?: () => Promise<Array<{ name?: string }>>;
  };
  if (!factory.databases) return null;

  for (const entry of await factory.databases()) {
    if (!entry.name) continue;
    const database = await readIndexedDatabase(entry.name);
    if (database) return database;
  }
  return null;
}

export function createBackupPayload(db: EsportsDatabase): BackupPayload {
  return {
    app: 'esports-manager',
    schemaVersion: CURRENT_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    data: {
      ...db,
      schemaVersion: CURRENT_SCHEMA_VERSION,
    },
  };
}

export function parseAndValidateBackup(jsonText: string): {
  database: EsportsDatabase;
  exportedAt?: string;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error('JSON dosyası okunamadı. Dosya bozuk veya geçersiz JSON formatında.');
  }

  if (!isObject(parsed)) {
    throw new Error('Yedek dosyası geçersiz formatta.');
  }

  // Support both wrapped BackupPayload and raw EsportsDatabase JSON
  if (parsed.app === 'esports-manager' && isObject(parsed.data)) {
    const database = normalizeDatabase(parsed.data);
    return {
      database,
      exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : undefined,
    };
  }

  const database = normalizeDatabase(parsed);
  return { database };
}
