import { scorePassword } from './passwordStrength.js'

/** First problem with the form, or '' when it can be sent. The server checks again. */
export function changePasswordProblem({ current, next, confirm }) {
  if (!current) return 'Enter your current password.'
  if (next.length < 12 || next.length > 128) return 'Use a new password between 12 and 128 characters.'
  if (!scorePassword(next).meetsPolicy) {
    return 'Use upper and lower case letters, a number and a symbol in your new password.'
  }
  if (next === current) return 'Choose a new password that is different from the current one.'
  if (next !== confirm) return 'The new passwords do not match.'
  return ''
}
