import { PlayerCustomField } from '../types/esports';

export function normalizePlayerIdentifierLabel(value: string): string {
  return value
    .trim()
    .toLocaleLowerCase('tr-TR')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ı/g, 'i')
    .replace(/[^a-z0-9]/g, '');
}

export function getOptimiId(customFields: PlayerCustomField[]): string | undefined {
  return customFields.find(
    (field) => normalizePlayerIdentifierLabel(field.title) === 'optimiid'
  )?.value;
}
