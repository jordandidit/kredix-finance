export const COUNTRY_CODES = [
  { iso: 'RW', name: 'Rwanda', dial: '+250' },
  { iso: 'AO', name: 'Angola', dial: '+244' },
  { iso: 'BE', name: 'Belgium', dial: '+32' },
  { iso: 'BI', name: 'Burundi', dial: '+257' },
  { iso: 'BW', name: 'Botswana', dial: '+267' },
  { iso: 'CA', name: 'Canada', dial: '+1' },
  { iso: 'CD', name: 'DR Congo', dial: '+243' },
  { iso: 'CM', name: 'Cameroon', dial: '+237' },
  { iso: 'CN', name: 'China', dial: '+86' },
  { iso: 'DE', name: 'Germany', dial: '+49' },
  { iso: 'EG', name: 'Egypt', dial: '+20' },
  { iso: 'ET', name: 'Ethiopia', dial: '+251' },
  { iso: 'FR', name: 'France', dial: '+33' },
  { iso: 'GB', name: 'United Kingdom', dial: '+44' },
  { iso: 'GH', name: 'Ghana', dial: '+233' },
  { iso: 'IN', name: 'India', dial: '+91' },
  { iso: 'KE', name: 'Kenya', dial: '+254' },
  { iso: 'MW', name: 'Malawi', dial: '+265' },
  { iso: 'MZ', name: 'Mozambique', dial: '+258' },
  { iso: 'NG', name: 'Nigeria', dial: '+234' },
  { iso: 'NL', name: 'Netherlands', dial: '+31' },
  { iso: 'SS', name: 'South Sudan', dial: '+211' },
  { iso: 'TZ', name: 'Tanzania', dial: '+255' },
  { iso: 'UG', name: 'Uganda', dial: '+256' },
  { iso: 'US', name: 'United States', dial: '+1' },
  { iso: 'ZA', name: 'South Africa', dial: '+27' },
  { iso: 'ZM', name: 'Zambia', dial: '+260' },
  { iso: 'ZW', name: 'Zimbabwe', dial: '+263' },
]

export function countryByIso(iso) {
  return COUNTRY_CODES.find((country) => country.iso === iso) || COUNTRY_CODES[0]
}

export function toE164(iso, localNumber) {
  const country = countryByIso(iso)
  let digits = String(localNumber || '').trim()
  if (digits.startsWith('+')) {
    return `+${digits.replace(/\D/g, '')}`
  }
  digits = digits.replace(/\D/g, '').replace(/^0+/, '')
  const dialDigits = country.dial.replace(/\D/g, '')
  if (digits.startsWith(dialDigits)) {
    return `+${digits}`
  }
  return digits ? `${country.dial}${digits}` : ''
}
