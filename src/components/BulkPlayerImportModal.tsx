import React, { useMemo, useRef, useState } from 'react';
import { Download, FileUp, Upload, X } from 'lucide-react';
import {
  BulkPlayerImportRow,
  DuplicateImportStrategy,
  isOtherGameSelection,
  normalizeImportedNickname,
  parseBulkPlayerImport,
} from '../services/bulkPlayerImport';
import { downloadTextFile, exportTournamentBackupJson } from '../services/exportService';
import { EsportsDatabase } from '../types/esports';
import { getTodayIsoDate } from '../utils/date';

interface BulkPlayerImportModalProps {
  isOpen: boolean;
  db: EsportsDatabase;
  onClose: () => void;
  onImport: (
    rows: BulkPlayerImportRow[],
    strategy: DuplicateImportStrategy
  ) => { created: number; updated: number; skipped: number };
}

const rowStatusLabels = {
  new: 'Yeni Oyuncu',
  duplicate: 'Mükerrer',
  invalid: 'Hatalı Satır',
} as const;

const rowStatusClasses = {
  new: 'border-emerald-800 bg-emerald-950/50 text-emerald-300',
  duplicate: 'border-amber-800 bg-amber-950/50 text-amber-200',
  invalid: 'border-rose-800 bg-rose-950/50 text-rose-200',
} as const;

type EditableImportColumn =
  | 'nickname'
  | 'realName'
  | 'studentId'
  | 'discord'
  | 'gameName'
  | 'inGameName'
  | 'rank'
  | 'optimiId';

export const BulkPlayerImportModal: React.FC<BulkPlayerImportModalProps> = ({
  isOpen,
  db,
  onClose,
  onImport,
}) => {
  const [text, setText] = useState('');
  const [strategy, setStrategy] = useState<DuplicateImportStrategy>('skip');
  const [fileError, setFileError] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [rowOverrides, setRowOverrides] = useState<
    Record<number, Partial<Pick<BulkPlayerImportRow, EditableImportColumn>>>
  >({});
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const parsedRows = useMemo(
    () => parseBulkPlayerImport(text, db.players),
    [text, db.players]
  );
  const rows = useMemo(
    () => {
      const seenNicknames = new Map(
        db.players.map((player) => [
          player.nickname.trim().toLocaleLowerCase('tr-TR'),
          player.id,
        ])
      );

      return parsedRows.map((parsedRow) => {
        const row = { ...parsedRow, ...rowOverrides[parsedRow.rowNumber] };
        const normalized = normalizeImportedNickname(row.nickname, row.inGameName);
        row.nickname = normalized.nickname;
        row.inGameName = normalized.inGameName;

        if (!row.nickname) {
          return { ...row, status: 'invalid' as const, error: 'Kullanıcı adı boş.' };
        }
        if ((row.inGameName || row.rank || row.role || row.score) && !row.gameName) {
          return {
            ...row,
            status: 'invalid' as const,
            error: 'Oyun içi kullanıcı adı, rank veya puan girildiğinde Oyun Adı da gereklidir.',
          };
        }

        const key = row.nickname.toLocaleLowerCase('tr-TR');
        const matchedPlayerId = seenNicknames.get(key);
        if (matchedPlayerId) {
          return { ...row, status: 'duplicate' as const, matchedPlayerId };
        }
        seenNicknames.set(key, `pending:${row.rowNumber}`);
        return { ...row, status: 'new' as const, error: undefined, matchedPlayerId: undefined };
      });
    },
    [parsedRows, rowOverrides, db.players]
  );
  const newCount = rows.filter((row) => row.status === 'new').length;
  const duplicateCount = rows.filter((row) => row.status === 'duplicate').length;
  const invalidCount = rows.filter((row) => row.status === 'invalid').length;

  if (!isOpen) return null;

  const handleFileSelected = async (event: React.ChangeEvent<HTMLInputElement>) => {
    setFileError(null);
    setImportError(null);
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const contents = await file.text();
      setText(contents);
      setRowOverrides({});
    } catch (error) {
      setFileError(error instanceof Error ? error.message : 'Dosya okunamadı.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleImport = () => {
    setImportError(null);
    try {
      onImport(rows, strategy);
      setText('');
      setRowOverrides({});
      setStrategy('skip');
      onClose();
    } catch (error) {
      setImportError(error instanceof Error ? error.message : 'Oyuncular içe aktarılamadı.');
    }
  };

  const handleDownloadBackup = () => {
    const backup = exportTournamentBackupJson(db);
    downloadTextFile(
      `esports-manager-yedek-${getTodayIsoDate()}.json`,
      backup,
      'application/json;charset=utf-8'
    );
  };

  const updateRow = (rowNumber: number, column: EditableImportColumn, value: string) => {
    setRowOverrides((previous) => ({
      ...previous,
      [rowNumber]: { ...previous[rowNumber], [column]: value },
    }));
  };

  const renderEditableCell = (
    row: BulkPlayerImportRow,
    column: EditableImportColumn,
    label: string,
    value: string | undefined
  ) => (
    <input
      type="text"
      aria-label={`${label}, satır ${row.rowNumber}`}
      value={value || ''}
      onChange={(event) => updateRow(row.rowNumber, column, event.target.value)}
      className="w-full min-w-24 rounded border border-zinc-700 bg-[#0d0f14] px-2 py-1 text-zinc-100 focus:border-rose-700 focus:outline-none"
    />
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bulk-player-import-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col rounded-xl border border-zinc-800 bg-[#14161d] p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-zinc-800 pb-3">
          <div>
            <h2 id="bulk-player-import-title" className="text-base font-semibold text-zinc-100">
              Toplu Oyuncu İçe Aktarma
            </h2>
            <p className="mt-1 text-xs text-zinc-400">
              Tek sütunda kullanıcı adlarını veya Google Forms dahil virgül/sekme ayrımlı oyuncu verilerini yapıştırın.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
            aria-label="İçe aktarmayı kapat"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800">
            <FileUp className="h-3.5 w-3.5" />
            CSV / TXT Dosyası Seç
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values,text/plain"
              onChange={handleFileSelected}
              className="hidden"
            />
          </label>
          <button
            type="button"
            onClick={handleDownloadBackup}
            className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 px-3 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
          >
            <Download className="h-3.5 w-3.5" />
            Önce JSON Yedeği İndir
          </button>
        </div>

        {fileError && (
          <div role="alert" className="mt-2 text-xs text-rose-300">{fileError}</div>
        )}

        <textarea
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setRowOverrides({});
            setImportError(null);
          }}
          placeholder={'Timestamp,Genel Takma Ad / Nickname (Etiketsiz),Ad Soyad,Öğrenci No,Discord Kullanıcı Adı,Oynadığınız Oyunu Seçin,Seçtiğiniz Oyundaki Oyun İçi Adınız (Etiket Dahil),Seçtiğiniz Oyundaki Güncel Rankınız / Liginiz,Optimi ID\n2025-03-01 10:30:00,ayaz#TR,Ayaz Demir,202400123,ayaz.discord,Valorant,Ayaz#TR1,Elmas,OPT-123'}
          rows={5}
          aria-label="CSV veya Google Form verisi"
          className="mt-3 w-full resize-y rounded-lg border border-zinc-700 bg-[#0d0f14] p-3 font-mono text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-rose-700 focus:outline-none"
        />

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-3 text-xs">
            <span className="text-emerald-300">Yeni: {newCount}</span>
            <span className="text-amber-200">Mükerrer: {duplicateCount}</span>
            <span className="text-rose-300">Hatalı: {invalidCount}</span>
          </div>
          <label className="flex items-center gap-2 text-xs text-zinc-300">
            Mükerrer kayıtlar:
            <select
              value={strategy}
              onChange={(event) => setStrategy(event.target.value as DuplicateImportStrategy)}
              className="rounded-lg border border-zinc-700 bg-[#0d0f14] px-2.5 py-1.5 text-xs text-zinc-100 focus:border-rose-700 focus:outline-none"
            >
              <option value="skip">Atla</option>
              <option value="update">Dolu alanları güncelle</option>
            </select>
          </label>
        </div>

        <div className="mt-3 min-h-0 flex-1 overflow-auto rounded-lg border border-zinc-800">
          {rows.length === 0 ? (
            <div className="p-8 text-center text-xs text-zinc-500">
              Önizlemeyi görmek için oyuncu verisi yapıştırın veya CSV/TXT dosyası seçin.
            </div>
          ) : (
            <table className="w-full min-w-[1120px] border-collapse text-left text-xs">
              <thead className="sticky top-0 bg-[#101218] text-zinc-400">
                <tr>
                  <th className="px-3 py-2 font-medium">Satır</th>
                  <th className="px-3 py-2 font-medium">Durum</th>
                  <th className="px-3 py-2 font-medium">Takma Ad</th>
                  <th className="px-3 py-2 font-medium">Ad Soyad</th>
                  <th className="px-3 py-2 font-medium">Öğrenci No</th>
                  <th className="px-3 py-2 font-medium">Discord</th>
                  <th className="px-3 py-2 font-medium">Oyun</th>
                  <th className="px-3 py-2 font-medium">Oyun İçi Ad</th>
                  <th className="px-3 py-2 font-medium">Rank</th>
                  <th className="px-3 py-2 font-medium">Optimi ID</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.rowNumber} className="border-t border-zinc-800/80">
                    <td className="px-3 py-2 text-zinc-500">{row.rowNumber}</td>
                    <td className="px-3 py-2">
                      <span className={`inline-flex rounded border px-2 py-1 ${rowStatusClasses[row.status]}`}>
                        {row.status === 'duplicate'
                          ? `${rowStatusLabels.duplicate} - ${strategy === 'skip' ? 'Atlanacak' : 'Güncellenecek'}`
                          : rowStatusLabels[row.status]}
                      </span>
                      {row.error && <div className="mt-1 max-w-48 text-[10px] text-rose-300">{row.error}</div>}
                    </td>
                    <td className="px-3 py-2">{renderEditableCell(row, 'nickname', 'Takma Ad', row.nickname)}</td>
                    <td className="px-3 py-2">{renderEditableCell(row, 'realName', 'Ad Soyad', row.realName)}</td>
                    <td className="px-3 py-2">{renderEditableCell(row, 'studentId', 'Öğrenci No', row.studentId)}</td>
                    <td className="px-3 py-2">{renderEditableCell(row, 'discord', 'Discord', row.discord)}</td>
                    <td className="px-3 py-2">
                      {renderEditableCell(
                        row,
                        'gameName',
                        'Oyun',
                        isOtherGameSelection(row.gameName) ? 'DİĞER' : row.gameName
                      )}
                    </td>
                    <td className="px-3 py-2">{renderEditableCell(row, 'inGameName', 'Oyun İçi Ad', row.inGameName)}</td>
                    <td className="px-3 py-2">{renderEditableCell(row, 'rank', 'Rank', row.rank)}</td>
                    <td className="px-3 py-2">{renderEditableCell(row, 'optimiId', 'Optimi ID', row.optimiId)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {importError && (
          <div role="alert" className="mt-3 rounded-lg border border-rose-800 bg-rose-950/40 p-3 text-xs text-rose-200">
            {importError}
          </div>
        )}

        <div className="mt-4 flex justify-end gap-2 border-t border-zinc-800 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-zinc-700 px-3.5 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
          >
            İptal
          </button>
          <button
            type="button"
            onClick={handleImport}
            disabled={newCount + (strategy === 'update' ? duplicateCount : 0) === 0}
            className="inline-flex items-center gap-2 rounded-lg bg-rose-800 px-3.5 py-2 text-xs font-medium text-white hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Upload className="h-3.5 w-3.5" />
            İçe Aktar
          </button>
        </div>
      </div>
    </div>
  );
};
