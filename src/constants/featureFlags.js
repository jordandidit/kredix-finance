/** Temporary local bypasses — turn off before production enforcement. */
export const BYPASS_KYC =
  String(import.meta.env.VITE_BYPASS_KYC ?? 'true').toLowerCase() !== 'false'
