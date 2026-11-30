# Document type: Asset quotation (`ASSET_QUOTATION`)

**Date:** 2026-11-30
**Affects:** Borrower application (Documents step), borrower loan documents, staff portal document upload
**Frontend action needed:** Add `ASSET_QUOTATION` as an option in the document-type dropdown.

**Frontend status (2026-12-01):** Done — `ASSET_QUOTATION` is in borrower/staff document dropdowns and labels; Asset Finance / Finance Lease apply step shows a required Asset quotation upload; staff blocker copy uses *“Asset quotation must be uploaded and verified.”*

## Why it exists

The backend already supports this document type. The supplied Kredix documents require it:

- **Credit Policy, §9.4 Leasing / Asset Finance.** Requirements: *Quotation; Asset Registration; Insurance.*
- **Credit Policy Summary.** *Leasing and asset finance: supplier quotation, asset registration, and insurance.*

It is the supplier's quote (pro-forma) for the asset being financed, for example a vehicle, machinery or equipment.

## When it is required

The backend adds `ASSET_QUOTATION` to `requiredDocuments` / `missingDocuments` when the loan product is one of:

| Product (`productType`) | Shown to users as |
|---|---|
| `ASSET_FINANCE` | Asset Finance |
| `FINANCE_LEASE` | Finance Lease |
| `ASSET_FINANCING_LEASING` | Asset Financing / Leasing (legacy) |

It is not required for other products. Users can still pick it from the dropdown for any loan, but it only counts towards completeness for the products above.

**Don't hard-code this rule.** Keep reading `requiredDocuments` and `missingDocuments` from the draft or loan response. The dropdown only needs the option to exist.

## Dropdown option

| Value sent to API | Label | Helper text (suggested) |
|---|---|---|
| `ASSET_QUOTATION` | Asset quotation | Supplier quotation or pro-forma invoice for the asset you want to finance. |

The `value` must be exactly `ASSET_QUOTATION`. Any other string is rejected with `400`.

### Full list, for reference

If the dropdown is missing other types, this is the complete `LoanDocumentType` enum:

| Value | Label |
|---|---|
| `NATIONAL_ID_OR_PASSPORT` | National ID or passport |
| `PROOF_OF_INCOME` | Proof of income |
| `BANK_OR_MOBILE_MONEY_STATEMENT` | Bank or mobile money statement |
| `PROOF_OF_RESIDENCE` | Proof of residence |
| `PASSPORT_PHOTO` | Passport photo |
| `COLLATERAL_DOCUMENT` | Collateral document |
| `GUARANTOR_DOCUMENT` | Guarantor document |
| `EMPLOYMENT_CONFIRMATION` | Employment confirmation |
| `ASSET_QUOTATION` | Asset quotation |
| `BUSINESS_REGISTRATION` | Business registration certificate |
| `TIN_CERTIFICATE` | TIN certificate |
| `FINANCIAL_RECORDS` | Financial records |
| `BUSINESS_BANK_STATEMENT` | Business bank statement |
| `BUSINESS_LICENSE` | Business licence |
| `DIRECTOR_ID` | Director ID |
| `OTHER` | Other |

Labels are suggestions. The backend only cares about the value.

## Endpoints (unchanged)

All are `multipart/form-data` with the fields `documentType` and `file`.

| Who | Endpoint | Permission |
|---|---|---|
| Borrower, application draft | `POST /api/lending/application-drafts/{draftId}/documents` | `UPLOAD_LOAN_DOCUMENT` |
| Borrower, submitted loan | `POST /api/lending/loans/{loanId}/documents` | `UPLOAD_LOAN_DOCUMENT` |
| Staff, on behalf of borrower | `POST /api/lending/admin/loans/{loanId}/documents` (optional `receivedVia`) | `UPLOAD_STAFF_LOAN_DOCUMENT` |

Example:

```
POST /api/lending/application-drafts/{draftId}/documents
Content-Type: multipart/form-data

documentType=ASSET_QUOTATION
file=<quotation.pdf>
```

File rules are the same as for every other document type: PDF, JPEG, PNG or GIF, maximum 10 MB.

## Staff portal: it must be verified

Uploading the quotation is not enough for asset finance loans. Underwriting stays blocked until a staff member marks the document **VERIFIED**:

```
PATCH /api/lending/admin/loans/{loanId}/documents/{documentId}/status
Permission: VERIFY_LOAN_DOCUMENT
{ "status": "VERIFIED", "remarks": "optional" }
```

Until then, the loan's underwriting result shows:

- rule `LEASING_ASSET_QUOTATION`: `FAILED`
- blocker `LEASING_ASSET_QUOTATION_REQUIRED`

Suggested staff-facing message for that blocker: *"Asset quotation must be uploaded and verified."*

## How to verify

1. Start an application draft with product **Asset Finance** or **Finance Lease**.
2. `requiredDocuments` in the draft response should include `ASSET_QUOTATION`.
3. Pick "Asset quotation" in the dropdown and upload a PDF. You should get `200`, and the type should disappear from `missingDocuments`.
4. Repeat with **Salary Loan**. `ASSET_QUOTATION` should not be in `requiredDocuments`.
