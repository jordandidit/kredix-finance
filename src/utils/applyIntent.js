import { LOAN_PRODUCTS } from './applicationConfig.js'

const APPLY_INTENT_KEY = 'kredix.apply.intent'

/**
 * Financing interest captured on the public short form (or after claim).
 * Shape: { amount, tenureMonths, productType?, savedAt }
 */
export function saveApplyIntent(intent) {
  if (typeof sessionStorage === 'undefined') return
  const amount = intent?.amount
  const tenureMonths = String(intent?.tenureMonths || '').trim()
  if (amount === '' || amount == null || !tenureMonths) return
  sessionStorage.setItem(
    APPLY_INTENT_KEY,
    JSON.stringify({
      amount,
      tenureMonths,
      productType: intent?.productType || '',
      savedAt: Date.now(),
    }),
  )
}

export function loadApplyIntent() {
  if (typeof sessionStorage === 'undefined') return null
  try {
    const raw = sessionStorage.getItem(APPLY_INTENT_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed || (parsed.amount !== 0 && !parsed.amount) || !parsed.tenureMonths) return null
    return {
      amount: parsed.amount,
      tenureMonths: String(parsed.tenureMonths),
      productType: parsed.productType ? String(parsed.productType) : '',
    }
  } catch {
    return null
  }
}

export function clearApplyIntent() {
  if (typeof sessionStorage === 'undefined') return
  sessionStorage.removeItem(APPLY_INTENT_KEY)
}

/** Product picked on the homepage (/apply?product=…). Unknown values are ignored. */
export function productFromSearch(search) {
  const product = new URLSearchParams(search).get('product') || ''
  return LOAN_PRODUCTS.includes(product) ? product : ''
}

export function applyIntentToDefaults(values, intent) {
  if (!intent) return values
  return {
    ...values,
    financing: {
      ...values.financing,
      amount: values.financing?.amount || intent.amount || '',
      period: values.financing?.period || intent.tenureMonths || '',
      productType: values.financing?.productType || intent.productType || '',
    },
  }
}
