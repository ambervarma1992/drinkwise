import { drinkCategories } from './drinks';

export const CUSTOM_DRINK = 'Custom drink';

export interface BacklogItem {
  key: number;
  drinkName: string;
  volumeMl: string;
  abv: string;
  quantity: string;
}

const presets = drinkCategories.flatMap(category => category.drinks);

const toNumber = (value: string) => parseFloat(value.replace('~', ''));

export function presetValues(drinkName: string) {
  const preset = presets.find(d => d.name === drinkName);
  if (!preset) return { volumeMl: '', abv: '' };
  return { volumeMl: String(toNumber(preset.volume)), abv: String(toNumber(preset.abv)) };
}

// Units for one serving. Presets are scaled from their listed units, so an
// unchanged preset counts the same as it does in a live session.
export function unitsPerServing(item: BacklogItem): number {
  const volume = Number(item.volumeMl);
  const abv = Number(item.abv);
  if (!(volume > 0) || !(abv > 0) || abv > 100) return 0;

  const preset = presets.find(d => d.name === item.drinkName);
  const units = preset
    ? preset.units * (volume / toNumber(preset.volume)) * (abv / toNumber(preset.abv))
    : (volume * abv) / 1000;
  return Number(units.toFixed(2));
}

// One timestamp per drink, spread evenly from the start across the duration.
export function spreadTimestamps(start: Date, durationMinutes: number, count: number): string[] {
  const step = (durationMinutes * 60000) / count;
  return Array.from({ length: count }, (_, i) => new Date(start.getTime() + i * step).toISOString());
}
