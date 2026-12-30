export const SPECIES_PRESETS = [
  'Pleurotus ostreatus',
  'Ganoderma lucidum',
] as const;

export const SPECIES_OTHER_OPTION = 'Lainnya';

export function resolveSpeciesValue(choice: string, customText: string): string {
  if (choice === SPECIES_OTHER_OPTION) {
    return customText.trim();
  }
  return choice.trim();
}

export function splitSpeciesValue(species: string): { choice: string; customText: string } {
  const trimmed = species.trim();
  if ((SPECIES_PRESETS as readonly string[]).includes(trimmed)) {
    return { choice: trimmed, customText: '' };
  }
  if (!trimmed) {
    return { choice: SPECIES_PRESETS[0], customText: '' };
  }
  return { choice: SPECIES_OTHER_OPTION, customText: trimmed };
}
