/** Local-only bypass, off unless VITE_BYPASS_KYC=true. The server enforces KYC on its own. */
export const BYPASS_KYC =
  String(import.meta.env.VITE_BYPASS_KYC ?? 'false').toLowerCase() === 'true'
