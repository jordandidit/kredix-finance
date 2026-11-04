import en from './application.en'
import rw from './application.rw'

export const dictionaries = { en, rw }

export function translate(dict, key, vars = {}) {
  const value = key.split('.').reduce((acc, part) => (acc == null ? acc : acc[part]), dict)
  if (typeof value !== 'string') return key
  return value.replace(/\{(\w+)\}/g, (_, name) => (vars[name] == null ? '' : String(vars[name])))
}
