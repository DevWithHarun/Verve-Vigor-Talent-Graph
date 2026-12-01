export const VERIFICATION_LEVELS = ['L0', 'L1', 'L2', 'L3', 'L4'] as const;
export type VerificationLevel = (typeof VERIFICATION_LEVELS)[number];

export const DEFAULT_VERIFICATION_LEVEL = 'L3 - Official Source Confirmed';

export const VERIFICATION_LEVEL_OPTIONS = [
  {
    value: 'L2 - Organization Confirmed',
    label: 'L2 Organization Confirmed (Club/Academy)',
  },
  {
    value: 'L3 - Official Source Confirmed',
    label: 'L3 Official Source Confirmed (Federation/League)',
  },
  {
    value: 'L4 - Multi-Source Confirmed',
    label: 'L4 Multi-Source Confirmed (Consensus Verification)',
  },
] as const;
