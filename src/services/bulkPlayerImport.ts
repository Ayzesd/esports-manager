import { EsportsDatabase, Game, Player, PlayerGameProfile } from '../types/esports';
import { generateId } from '../utils/id';

export type BulkImportRowStatus = 'new' | 'duplicate' | 'invalid';

export interface BulkPlayerImportRow {
  rowNumber: number;
  nickname: string;
  realName?: string;
  studentId?: string;
  discord?: string;
  gameName?: string;
  inGameName?: string;
  rank?: string;
  role?: string;
  score?: string;
  optimiId?: string;
  status: BulkImportRowStatus;
  error?: string;
  matchedPlayerId?: string;
}

export interface BulkImportResult {
  db: EsportsDatabase;
  created: number;
  updated: number;
  skipped: number;
}

export type DuplicateImportStrategy = 'skip' | 'update';

type ImportColumn =
  | 'nickname'
  | 'realName'
  | 'studentId'
  | 'discord'
  | 'gameName'
  | 'inGameName'
  | 'rank'
  | 'role'
  | 'score'
  | 'optimiId';

const HEADER_ALIASES: Record<ImportColumn, string[]> = {
  nickname: [
    'kullaniciadi',
    'genelkullaniciadi',
    'genelkullaniciadiusername',
    'geneltakmaad',
    'geneltakmaadnickname',
    'geneltakmaadnicknameetiketsiz',
    'generalusername',
    'username',
    'nickname',
    'nick',
    'oyuncuadi',
    'oyuncu',
    'ad',
  ],
  realName: [
    'gercekisim',
    'realname',
    'fullname',
    'isimsoyisim',
    'adsoyad',
    'adsoyadfullname',
  ],
  studentId: [
    'ogrencino',
    'ogrencinostudentid',
    'ogrencinumara',
    'ogrencinumarasi',
    'studentid',
    'studentno',
    'studentnumber',
    'schoolid',
  ],
  discord: [
    'discord',
    'discordadi',
    'discordkullaniciadi',
    'discordusername',
    'discordtag',
  ],
  gameName: [
    'oyunadi',
    'oyun',
    'oyunsecimi',
    'oyunsecimigame',
    'oynadiginizoyunusecin',
    'game',
    'gamename',
  ],
  inGameName: [
    'oyunici',
    'oyuniciadi',
    'oyunicikullaniciadi',
    'oyunicikullaniciadiign',
    'oyuniciusername',
    'oyuniciid',
    'ingamename',
    'ingameusername',
    'ingameid',
    'gamername',
    'ign',
    'sectiginizoyundakioyuniciadinizetiketdahil',
  ],
  rank: [
    'rank',
    'rütbe',
    'rutbe',
    'lig',
    'tier',
    'mevcutranklig',
    'sectiginizoyundakiguncelrankinizliginiz',
  ],
  role: [
    'rol',
    'mevki',
    'rolmevki',
    'role',
    'roleposition',
    'position',
    'primaryrole',
    'anaerol',
  ],
  score: ['puan', 'score', 'ozelpuan', 'customscore', 'rating'],
  optimiId: ['optimiid', 'optimi', 'optimiidentifier'],
};

function normalizeText(value: string): string {
  return value.trim().toLocaleLowerCase('tr-TR');
}

function normalizeHeader(value: string): string {
  return normalizeText(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ı/g, 'i')
    .replace(/[^a-z0-9]/g, '');
}

export function isOtherGameSelection(value: string | undefined): boolean {
  return value !== undefined && normalizeHeader(value) === 'diger';
}

function splitRecords(text: string, delimiter: ',' | '\t'): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  const input = text.replace(/^\uFEFF/, '');

  for (let index = 0; index < input.length; index += 1) {
    const character = input[index];
    if (character === '"') {
      if (inQuotes && input[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (inQuotes) {
        inQuotes = false;
      } else if (field.length === 0) {
        inQuotes = true;
      } else {
        field += character;
      }
    } else if (character === delimiter && !inQuotes) {
      row.push(field.trim());
      field = '';
    } else if ((character === '\n' || character === '\r') && !inQuotes) {
      if (character === '\r' && input[index + 1] === '\n') index += 1;
      row.push(field.trim());
      if (row.some((cell) => cell.length > 0)) rows.push(row);
      row = [];
      field = '';
    } else {
      field += character;
    }
  }
  row.push(field.trim());
  if (row.some((cell) => cell.length > 0)) rows.push(row);
  return rows;
}

function countDelimitersOutsideQuotes(value: string, delimiter: ',' | '\t'): number {
  let inQuotes = false;
  let count = 0;
  for (let index = 0; index < value.length; index += 1) {
    const character = value[index];
    if (character === '"') {
      if (inQuotes && value[index + 1] === '"') index += 1;
      else inQuotes = !inQuotes;
    } else if (character === delimiter && !inQuotes) {
      count += 1;
    }
  }
  return count;
}

function getColumnIndexes(header: string[]): Partial<Record<ImportColumn, number>> | null {
  const indexes: Partial<Record<ImportColumn, number>> = {};
  header.forEach((value, index) => {
    const normalized = normalizeHeader(value);
    for (const column of Object.keys(HEADER_ALIASES) as ImportColumn[]) {
      if (HEADER_ALIASES[column].includes(normalized)) {
        indexes[column] = index;
        break;
      }
    }
  });
  return indexes.nickname !== undefined ? indexes : null;
}

function getCell(
  cells: string[],
  indexes: Partial<Record<ImportColumn, number>>,
  column: ImportColumn
): string {
  const index = indexes[column];
  return index === undefined ? '' : (cells[index] || '').trim();
}

function looksLikeTimestamp(value: string): boolean {
  const trimmed = value.trim();
  return /^\d{1,4}[-/.]\d{1,2}[-/.]\d{1,4}(?:\s|$)/.test(trimmed);
}

function looksLikeStudentId(value: string | undefined): boolean {
  const trimmed = value?.trim() || '';
  return trimmed.length >= 3 && /\d/.test(trimmed) && /^[A-Za-z0-9/-]+$/.test(trimmed);
}

export function normalizeImportedNickname(
  nickname: string,
  inGameName?: string
): { nickname: string; inGameName?: string } {
  const trimmedNickname = nickname.trim();
  const tagIndex = trimmedNickname.indexOf('#');
  if (tagIndex < 0) {
    return { nickname: trimmedNickname, inGameName: inGameName?.trim() || undefined };
  }

  const fullNickname = trimmedNickname;
  return {
    nickname: trimmedNickname.slice(0, tagIndex).trim(),
    inGameName: inGameName?.trim() || fullNickname,
  };
}

export function parseBulkPlayerImport(
  text: string,
  players: Player[]
): BulkPlayerImportRow[] {
  const trimmedText = text.trim();
  if (!trimmedText) return [];

  const firstLine = trimmedText.split(/\r?\n/, 1)[0];
  const tabCount = countDelimitersOutsideQuotes(firstLine, '\t');
  const commaCount = countDelimitersOutsideQuotes(firstLine, ',');
  const delimiter: ',' | '\t' = tabCount > commaCount ? '\t' : ',';
  const records = splitRecords(trimmedText, delimiter);
  if (records.length === 0) return [];

  const headerIndexes = getColumnIndexes(records[0]);
  const hasHeader = headerIndexes !== null;
  const firstRecordIsTimestamped =
    !hasHeader && records[0].length >= 7 && looksLikeTimestamp(records[0][0]);
  const positionalOffset = firstRecordIsTimestamped ? 1 : 0;
  const hasPreviousStudentLayout =
    !hasHeader &&
    (firstRecordIsTimestamped
      ? records[0].length === 8 &&
        (looksLikeStudentId(records[0][2]) ||
          (!records[0][2]?.trim() && /\s/.test(records[0][1] || '')))
      : records[0].length >= 7 &&
        (looksLikeStudentId(records[0][1]) ||
          (!records[0][1]?.trim() && /\s/.test(records[0][0] || ''))));
  const hasNewFormsLayout =
    !hasHeader &&
    ((firstRecordIsTimestamped && records[0].length >= 9) ||
      (!firstRecordIsTimestamped &&
        records[0].length >= 8 &&
        !hasPreviousStudentLayout));
  const isLegacyShortFormsRow =
    firstRecordIsTimestamped && records[0].length === 7;
  const isFormsSevenColumn =
    !hasHeader &&
    (records[0].length - positionalOffset >= 7 ||
      (firstRecordIsTimestamped && records[0].length - positionalOffset >= 6));
  let indexes: Partial<Record<ImportColumn, number>>;
  if (headerIndexes) {
    indexes = headerIndexes;
  } else if (hasNewFormsLayout) {
    indexes = {
      nickname: positionalOffset,
      realName: positionalOffset + 1,
      studentId: positionalOffset + 2,
      discord: positionalOffset + 3,
      gameName: positionalOffset + 4,
      inGameName: positionalOffset + 5,
      rank: positionalOffset + 6,
      optimiId: positionalOffset + 7,
    };
  } else if (hasPreviousStudentLayout) {
    indexes = {
      realName: positionalOffset,
      studentId: positionalOffset + 1,
      nickname: positionalOffset + 2,
      gameName: positionalOffset + 3,
      inGameName: positionalOffset + 4,
      rank: positionalOffset + 5,
      role: positionalOffset + 6,
      optimiId: positionalOffset + 7,
    };
  } else if (isLegacyShortFormsRow) {
    indexes = {
      realName: positionalOffset,
      nickname: positionalOffset + 1,
      gameName: positionalOffset + 2,
      inGameName: positionalOffset + 3,
      rank: positionalOffset + 4,
      role: positionalOffset + 5,
    };
  } else if (isFormsSevenColumn) {
    indexes = {
      nickname: positionalOffset,
      realName: positionalOffset + 1,
      discord: positionalOffset + 2,
      gameName: positionalOffset + 3,
      inGameName: positionalOffset + 4,
      rank: positionalOffset + 5,
      optimiId: positionalOffset + 6,
    };
  } else {
    indexes = {
      nickname: positionalOffset,
      realName: positionalOffset + 1,
      discord: positionalOffset + 2,
      gameName: positionalOffset + 3,
      rank: positionalOffset + 4,
      score: positionalOffset + 5,
    };
  }
  const dataRows = hasHeader ? records.slice(1) : records;
  const seenNicknames = new Map(
    players.map((player) => [normalizeText(player.nickname), player.id])
  );

  return dataRows.map((cells, index) => {
    const rawNickname = getCell(cells, indexes, 'nickname');
    const rawInGameName = getCell(cells, indexes, 'inGameName') || undefined;
    const normalizedNickname = normalizeImportedNickname(rawNickname, rawInGameName);
    const row: BulkPlayerImportRow = {
      rowNumber: index + (hasHeader ? 2 : 1),
      nickname: normalizedNickname.nickname,
      realName: getCell(cells, indexes, 'realName') || undefined,
      studentId: getCell(cells, indexes, 'studentId') || undefined,
      discord: getCell(cells, indexes, 'discord') || undefined,
      gameName: getCell(cells, indexes, 'gameName') || undefined,
      inGameName: normalizedNickname.inGameName,
      rank: getCell(cells, indexes, 'rank') || undefined,
      role: getCell(cells, indexes, 'role') || undefined,
      score: getCell(cells, indexes, 'score') || undefined,
      optimiId: getCell(cells, indexes, 'optimiId') || undefined,
      status: 'new',
    };

    if (!row.nickname) {
      return { ...row, status: 'invalid', error: 'Kullanıcı adı boş.' };
    }
    if ((row.inGameName || row.rank || row.role || row.score) && !row.gameName) {
      return {
        ...row,
        status: 'invalid',
        error: 'Oyun içi kullanıcı adı, rank veya puan girildiğinde Oyun Adı da gereklidir.',
      };
    }

    const duplicateId = seenNicknames.get(normalizeText(row.nickname));
    if (duplicateId) {
      row.status = 'duplicate';
      row.matchedPlayerId = duplicateId;
    } else {
      seenNicknames.set(normalizeText(row.nickname), `pending:${row.rowNumber}`);
    }
    return row;
  });
}

function findGameProfile(
  player: Player,
  game: Game | undefined,
  gameName: string
): PlayerGameProfile | undefined {
  return player.gameProfiles.find((profile) =>
    game
      ? profile.gameId === game.id
      : normalizeText(profile.gameNameSnapshot) === normalizeText(gameName)
  );
}

function mergeImportedProfile(
  player: Player,
  game: Game | undefined,
  gameName: string,
  inGameName: string | undefined,
  rank: string | undefined,
  score: string | undefined,
  role: string | undefined
): PlayerGameProfile[] {
  if (!gameName || isOtherGameSelection(gameName)) return player.gameProfiles;
  const existing = findGameProfile(player, game, gameName);
  const importedFields = {
    gameId: game?.id || '',
    gameNameSnapshot: game?.name || gameName,
    inGameName: inGameName || '',
    rank: rank || '',
    primaryRole: role || '',
    secondaryRole: '',
    customScore: score || '',
    notes: '',
  };

  if (!existing) {
    return [
      ...player.gameProfiles,
      {
        id: generateId('gp'),
        ...importedFields,
      },
    ];
  }

  return player.gameProfiles.map((profile) =>
    profile.id === existing.id
      ? {
          ...profile,
          gameNameSnapshot: game?.name || profile.gameNameSnapshot || gameName,
          inGameName: inGameName || profile.inGameName,
          rank: rank || '',
          primaryRole: role || profile.primaryRole,
          customScore: score || profile.customScore,
        }
      : profile
  );
}

export function applyBulkPlayerImport(
  db: EsportsDatabase,
  rows: BulkPlayerImportRow[],
  duplicateStrategy: DuplicateImportStrategy
): BulkImportResult {
  let players = [...db.players];
  let created = 0;
  let updated = 0;
  let skipped = 0;

  for (const row of rows) {
    if (row.status === 'invalid' || !row.nickname.trim()) {
      skipped += 1;
      continue;
    }

    const existingIndex = players.findIndex(
      (player) => normalizeText(player.nickname) === normalizeText(row.nickname)
    );
    if (existingIndex >= 0) {
      if (duplicateStrategy === 'skip') {
        skipped += 1;
        continue;
      }

      const existing = players[existingIndex];
      const game = db.games.find(
        (item) => normalizeText(item.name) === normalizeText(row.gameName || '')
      );
      const importedCustomFields = mergeOptimiId(existing.customFields, row.optimiId);
      players[existingIndex] = {
        ...existing,
        realName: row.realName || existing.realName,
        studentId: row.studentId || existing.studentId,
        discord: row.discord || existing.discord,
        gameProfiles: mergeImportedProfile(
          existing,
          game,
          row.gameName || '',
          row.inGameName,
          row.rank,
          row.score,
          row.role
        ),
        customFields: importedCustomFields,
        updatedAt: new Date().toISOString(),
      };
      updated += 1;
      continue;
    }

    const game = db.games.find(
      (item) => normalizeText(item.name) === normalizeText(row.gameName || '')
    );
    const now = new Date().toISOString();
    const player: Player = {
      id: generateId('player'),
      nickname: row.nickname.trim(),
      realName: row.realName || undefined,
      studentId: row.studentId || undefined,
      discord: row.discord || undefined,
      status: 'active',
      gameProfiles: mergeImportedProfile(
        {
          id: '',
          nickname: row.nickname.trim(),
          status: 'active',
          gameProfiles: [],
          customFields: [],
          createdAt: now,
          updatedAt: now,
        },
        game,
        row.gameName || '',
        row.inGameName,
        row.rank,
        row.score,
        row.role
      ),
      customFields: mergeOptimiId([], row.optimiId),
      createdAt: now,
      updatedAt: now,
    };
    players.unshift(player);
    created += 1;
  }

  return {
    db: { ...db, players },
    created,
    updated,
    skipped,
  };
}

function mergeOptimiId(
  customFields: Player['customFields'],
  optimiId: string | undefined
): Player['customFields'] {
  if (!optimiId) return customFields;
  const existing = customFields.find(
    (field) => normalizeHeader(field.title) === normalizeHeader('Optimi ID')
  );
  if (existing) {
    return customFields.map((field) =>
      field.id === existing.id ? { ...field, title: 'Optimi ID', value: optimiId } : field
    );
  }
  return [...customFields, { id: generateId('cf'), title: 'Optimi ID', value: optimiId }];
}
