export type TextTreatment = 'Shadow' | 'Submerged' | 'Off';

export interface PondSettings {
  depth: number; shadowOpacity: number; textTreatment: TextTreatment;
  refraction: number; waveStrength: number; waveSpeed: number;
  rippleRadius: number; cursorForce: number; damping: number;
  ambientStrength: number; wavelength: number; waveDirection: number;
  lightDirection: number; lightAngle: number; lightSpread: number; caustics: number;
  refractionAmount: number; surfaceGloss: number;
  fishSpeed: number; fishVisibility: number; fishWake: number; fishShadow: number;
}

export const defaultPondSettings: Readonly<PondSettings> = {
  depth: 12, shadowOpacity: 0.12, textTreatment: 'Submerged',
  refraction: 1.333, waveStrength: 1, waveSpeed: 0.55,
  rippleRadius: 18, cursorForce: 0.65, damping: 2,
  ambientStrength: 0.45, wavelength: 0.55, waveDirection: 115,
  lightDirection: 45, lightAngle: 22, lightSpread: 2, caustics: 0.55,
  refractionAmount: 5, surfaceGloss: 0.5,
  fishSpeed: 1, fishVisibility: 0.7, fishWake: 0.4, fishShadow: 0.2,
};

export const pondRanges = {
  depth: [2, 18], shadowOpacity: [0, 0.3], refraction: [1, 1.5],
  waveStrength: [0.3, 3], waveSpeed: [0.25, 1.5], rippleRadius: [10, 45],
  cursorForce: [0, 3], damping: [0.1, 2], ambientStrength: [0, 1.2],
  wavelength: [0.3, 3], waveDirection: [0, 360], lightDirection: [0, 360],
  lightAngle: [0, 65], lightSpread: [0.25, 6], caustics: [0, 1],
  refractionAmount: [0, 8], surfaceGloss: [0, 1],
  fishSpeed: [0.3, 1.8], fishVisibility: [0.2, 1], fishWake: [0, 2], fishShadow: [0, 0.4],
} as const;

export function normalizePondSettings(input: unknown): PondSettings {
  const result = { ...defaultPondSettings };
  if (!input || typeof input !== 'object') return result;
  const values = input as Record<string, unknown>;
  for (const key of Object.keys(pondRanges) as (keyof typeof pondRanges)[]) {
    const value = values[key];
    if (typeof value === 'number' && Number.isFinite(value)) {
      const [min, max] = pondRanges[key];
      result[key] = Math.max(min, Math.min(max, value));
    }
  }
  if (values.textTreatment === 'Shadow' || values.textTreatment === 'Submerged' || values.textTreatment === 'Off') {
    result.textTreatment = values.textTreatment;
  }
  return result;
}
