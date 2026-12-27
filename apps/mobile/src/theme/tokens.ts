/** Colours, type and spacing taken from the Zerify website (light is the default there and here). */

export type ToneName = 'purple' | 'pink' | 'indigo' | 'emerald' | 'amber' | 'rose' | 'cyan' | 'blue' | 'slate';

export interface Tone {
  bg: string;
  border: string;
  text: string;
  solid: string;
}

export interface Colors {
  canvas: string;
  card: string;
  muted: string;
  subtle: string;
  border: string;
  borderStrong: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  placeholder: string;
  grid: string;
  overlay: string;
  skeleton: string;
  accent: string;
  accentText: string;
  danger: string;
  shadow: string;
}

export interface Theme {
  mode: 'light' | 'dark';
  colors: Colors;
  tones: Record<ToneName, Tone>;
}

const solids: Record<ToneName, string> = {
  purple: '#9333EA',
  pink: '#DB2777',
  indigo: '#4F46E5',
  emerald: '#059669',
  amber: '#D97706',
  rose: '#E11D48',
  cyan: '#0891B2',
  blue: '#2563EB',
  slate: '#475569',
};

const tone = (name: ToneName, bg: string, border: string, text: string): Tone => ({ bg, border, text, solid: solids[name] });

export const lightTheme: Theme = {
  mode: 'light',
  colors: {
    canvas: '#F1F3F7',
    card: '#FFFFFF',
    muted: '#EEF1F6',
    subtle: '#F8FAFC',
    border: '#E2E6EE',
    borderStrong: '#CBD3E0',
    text: '#0F172A',
    textSecondary: '#334155',
    textMuted: '#5B6A80',
    placeholder: '#94A0B4',
    grid: 'rgba(124,58,237,0.07)',
    overlay: 'rgba(15,23,42,0.45)',
    skeleton: '#E3E8F0',
    accent: '#9333EA',
    accentText: '#7E22CE',
    danger: '#E11D48',
    shadow: '#0F172A',
  },
  tones: {
    purple: tone('purple', '#FAF5FF', '#E9D5FF', '#7E22CE'),
    pink: tone('pink', '#FDF2F8', '#FBCFE8', '#BE185D'),
    indigo: tone('indigo', '#EEF2FF', '#C7D2FE', '#4338CA'),
    emerald: tone('emerald', '#ECFDF5', '#A7F3D0', '#047857'),
    amber: tone('amber', '#FFFBEB', '#FDE68A', '#B45309'),
    rose: tone('rose', '#FFF1F2', '#FECDD3', '#BE123C'),
    cyan: tone('cyan', '#ECFEFF', '#A5F3FC', '#0E7490'),
    blue: tone('blue', '#EFF6FF', '#BFDBFE', '#1D4ED8'),
    slate: tone('slate', '#F1F5F9', '#E2E8F0', '#475569'),
  },
};

export const darkTheme: Theme = {
  mode: 'dark',
  colors: {
    canvas: '#07090E',
    card: '#0C111C',
    muted: '#151B29',
    subtle: '#101624',
    border: 'rgba(255,255,255,0.10)',
    borderStrong: 'rgba(255,255,255,0.20)',
    text: '#F3F4F6',
    textSecondary: '#CBD5E1',
    textMuted: '#94A3B8',
    placeholder: '#64748B',
    grid: 'rgba(168,85,247,0.10)',
    overlay: 'rgba(0,0,0,0.65)',
    skeleton: '#1A2233',
    accent: '#A855F7',
    accentText: '#D8B4FE',
    danger: '#FB7185',
    shadow: '#000000',
  },
  tones: {
    purple: tone('purple', 'rgba(168,85,247,0.12)', 'rgba(168,85,247,0.30)', '#D8B4FE'),
    pink: tone('pink', 'rgba(236,72,153,0.12)', 'rgba(236,72,153,0.30)', '#F9A8D4'),
    indigo: tone('indigo', 'rgba(99,102,241,0.14)', 'rgba(99,102,241,0.32)', '#A5B4FC'),
    emerald: tone('emerald', 'rgba(16,185,129,0.12)', 'rgba(16,185,129,0.30)', '#6EE7B7'),
    amber: tone('amber', 'rgba(245,158,11,0.12)', 'rgba(245,158,11,0.30)', '#FCD34D'),
    rose: tone('rose', 'rgba(244,63,94,0.12)', 'rgba(244,63,94,0.30)', '#FDA4AF'),
    cyan: tone('cyan', 'rgba(6,182,212,0.12)', 'rgba(6,182,212,0.30)', '#67E8F9'),
    blue: tone('blue', 'rgba(59,130,246,0.12)', 'rgba(59,130,246,0.30)', '#93C5FD'),
    slate: tone('slate', 'rgba(148,163,184,0.12)', 'rgba(148,163,184,0.25)', '#CBD5E1'),
  },
};

export const gradients = {
  brand: ['#9333EA', '#DB2777', '#4F46E5'],
  primary: ['#9333EA', '#DB2777'],
  emerald: ['#059669', '#0D9488'],
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 } as const;
export const radius = { sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, full: 999 } as const;

export const fonts = {
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  extrabold: 'PlusJakartaSans_800ExtraBold',
  serif: 'PlayfairDisplay_600SemiBold',
  serifItalic: 'PlayfairDisplay_600SemiBold_Italic',
} as const;

export type FontWeight = 'regular' | 'medium' | 'semibold' | 'bold' | 'extrabold';
