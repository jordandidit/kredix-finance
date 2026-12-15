// Guarantor confirmation (backend dependency 6). Nothing here calls the API yet.
//
// Agreed flow, no SMS anywhere:
// 1. The applicant gives the guarantor's details, including an email address when they have one.
// 2. Kredix emails the guarantor a one-time link that expires (initially 72 hours; staff can resend).
// 3. The guarantor proves it's them with a code sent to the same email address.
// 4. They see the loan amount, term, instalment and the applicant's name (never the applicant's
//    income), confirm their own details, enter their finances and accept or decline themselves.
// 5. When the guarantor has no email, or doesn't respond, a loan officer records the confirmation
//    and finances instead, with the method and evidence (see src/utils/guarantorRecord.js).
//
// Keep tokens, codes and financial information out of logs and persistent storage.
export function guarantorConfirmationAvailable() {
  return false
}

/**
 * Officer-recorded confirmation (backend dependency 6). Not wired to an endpoint yet,
 * so it refuses instead of pretending to save. Payload: buildOfficerGuarantorRecord().
 */
export async function recordGuarantorConfirmation() {
  throw new Error('Recording a guarantor confirmation is not available yet.')
}
