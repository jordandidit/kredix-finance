# Kredix API — Endpoint & Request Body Reference

> Generated from the controller and DTO source code on branch `feat/kredix-ratios-01-engine` (2026-10-22).
> When this file and the code disagree, the code wins — please report the mismatch to the backend team.

## Contents

1. [Conventions](#conventions)
2. [Authentication service](#authentication-service)
3. [Lending service](#lending-service)
4. [Transaction service](#transaction-service)
5. [Notification service](#notification-service)
6. [Audit service](#audit-service)
7. [Request schemas](#request-schemas)
8. [Enums](#enums)
9. [Not for frontend use](#not-for-frontend-use)

## Conventions

- **Base URL:** all paths go through the API gateway (e.g. `https://<gateway-host>/api/...`). Never call a service directly.
- **Auth header:** `Authorization: Bearer <accessToken>` (from `POST /api/auth/open/signin`). Refresh with `POST /api/auth/open/refresh-token`.
- **Access column:**
  - `Public` — the gateway lets the request through without a JWT.
  - `JWT` — a valid JWT is required at the gateway. Anything after `·` is the extra permission check in the service:
    `any user` = any signed-in user; `` `PERMISSION` `` = the user must hold that permission (alternatives are joined with "or"); expressions in code style are shown as written in the code (`principal.id == #userId` means "or the caller is that user").
  - Some endpoints have no permission annotation. The service may still check ownership in code.
- **Query / form params:** `name` = required, `name?` = optional, `name=value` = optional with that default. Paging defaults are `page=0`, `limit=100` unless shown otherwise. Path params are shown in the path (`{loanId}`), all UUIDs unless noted.
- **Request body:** a link to the JSON schema under [Request schemas](#request-schemas). `—` means no body. Send JSON with `Content-Type: application/json` unless the body says `multipart/form-data`.
- **Schema "Required":** `yes` means bean validation rejects a missing or null value (`@NotNull`/`@NotBlank`/`@NotEmpty`). Blank means optional at the validation layer. Business rules in the service can still reject a request.
- **Types:** `uuid` and dates are JSON strings. `number` amounts are decimals (send a JSON number). Enum values are case-sensitive strings.
- **Defaults:** `default` values come from field initialisers in the DTO.
- **Responses:** the auth, transaction, notification and audit services wrap success responses as `{ "success": true, "message": "...", "data": ... }`. The lending service returns the response object directly, without that wrapper. Lending list endpoints return a Spring `Page` (`content`, `totalElements`, `totalPages`, `number`, `size`, ...). Document `/content` endpoints return the file bytes.
- **Errors:** lending errors return `{ "success": false, "message", "code", "status", ... }`. Depending on the `code`, they can also carry fields such as `blockers`, `pendingMandatoryConditionIds`, `requiredAuthority` or `currentVersion` (`409 DRAFT_VERSION_CONFLICT`). The gateway returns `401` for missing, expired or invalid tokens, and `404` for internal paths.
- **Rate limits:** the gateway rate-limits sign-in, OTP send/verify, refresh-token, PIN validation, password/PIN reset and public pre-application submits per client. Handle `429`.

<a id="authentication-service"></a>
## Authentication service (`/api/auth`, `/api/contracts`, `/api/admin/contracts`, `/api/marketing`)

### Sign-up, sign-in and account activation

| Method | Path | Access | Query / form params | Request body |
|---|---|---|---|---|
| `POST` | `/api/auth/open/register` | Public | — | [RegisterUserDTO](#authentication-registeruserdto) |
| `GET` | `/api/auth/open/account-status/{phoneNumber}` | JWT | — | — |
| `POST` | `/api/auth/open/signin` | Public | — | [LoginDTO](#authentication-logindto) |
| `POST` | `/api/auth/open/refresh-token` | Public | `refreshToken` (string) | — |
| `POST` | `/api/auth/open/resend-activation-otp` | Public | — | [ResendOtpDTO](#authentication-resendotpdto) |
| `POST` | `/api/auth/open/confirm-delete-account` | Public | `token` (string) | — |
| `GET` | `/api/auth/open/confirm-delete-account` | Public | `token`? (string) | — |
| `POST` | `/api/auth/open/activate-privileged-invite` | Public | — | [PrivilegedActivationRequestDTO](#authentication-privilegedactivationrequestdto) |
| `GET` | `/api/auth/open/activate-privileged-mfa-setup` | Public | `token` (string) | — |

### MFA

| Method | Path | Access | Query / form params | Request body |
|---|---|---|---|---|
| `POST` | `/api/auth/mfa/enroll` | JWT · any user | — | — |
| `POST` | `/api/auth/mfa/confirm` | JWT · any user | — | [MfaVerifyRequest](#authentication-mfaverifyrequest) |

### Beneficiaries

| Method | Path | Access | Query / form params | Request body |
|---|---|---|---|---|
| `GET` | `/api/auth/users/beneficiaries` | JWT · any user | `page`=0 (integer), `limit`=100 (integer), `sortBy`=name (string), `order`=ASC (string) | — |
| `GET` | `/api/auth/users/beneficiaries/all` | JWT · any user | — | — |
| `GET` | `/api/auth/users/beneficiaries/{beneficiaryId}` | JWT · any user | — | — |
| `POST` | `/api/auth/users/beneficiaries` | JWT · any user | — | [BeneficiaryDTO](#authentication-beneficiarydto) |
| `PUT` | `/api/auth/users/beneficiaries/{beneficiaryId}` | JWT · any user | — | [BeneficiaryDTO](#authentication-beneficiarydto) |
| `DELETE` | `/api/auth/users/beneficiaries/{beneficiaryId}` | JWT · any user | — | — |

### Contracts (admin)

| Method | Path | Access | Query / form params | Request body |
|---|---|---|---|---|
| `POST` | `/api/admin/contracts` | JWT · `hasRole('ADMIN') or hasRole('TRUST_ADMIN')` | — | [ContractCreateDTO](#authentication-contractcreatedto) |
| `POST` | `/api/admin/contracts/{id}/activate` | JWT · `hasRole('ADMIN') or hasRole('TRUST_ADMIN')` | — | — |
| `GET` | `/api/admin/contracts/types/{type}/versions` | JWT · `hasRole('ADMIN') or hasRole('TRUST_ADMIN')` | — | — |

### Contracts (user)

| Method | Path | Access | Query / form params | Request body |
|---|---|---|---|---|
| `GET` | `/api/contracts/user/wallet/active` | JWT | — | — |
| `POST` | `/api/contracts/user/wallet/accept` | JWT | — | — |

### KYC

| Method | Path | Access | Query / form params | Request body |
|---|---|---|---|---|
| `GET` | `/api/auth/kyc/details` | JWT · any user | — | — |
| `GET` | `/api/auth/kyc/status` | JWT · any user | — | — |
| `GET` | `/api/auth/kyc/status/{userId}` | JWT · any user | — | — |
| `POST` | `/api/auth/kyc/start` | JWT · any user | — | `multipart/form-data`: `country`=RW (string), `idType`=IDENTITY_CARD (string), `selfie` (file), `liveness` (file[]), `document` (file), `documentBack`? (file) |
| `GET` | `/api/auth/kyc/persona-config` | JWT | — | — |

### Marketing banners

| Method | Path | Access | Query / form params | Request body |
|---|---|---|---|---|
| `GET` | `/api/marketing/home-banner` | JWT | — | — |
| `POST` | `/api/marketing/home-banners` | JWT · any user | — | [CreateHomeBannerRequest](#authentication-createhomebannerrequest) |

### Permissions

| Method | Path | Access | Query / form params | Request body |
|---|---|---|---|---|
| `GET` | `/api/auth/permissions/all` | JWT | `page`=0 (integer), `limit`=100 (integer), `sortBy`=name (string), `order`=DESC (string) | — |

### User preferences

| Method | Path | Access | Query / form params | Request body |
|---|---|---|---|---|
| `GET` | `/api/auth/users/preferences` | JWT · any user | — | — |
| `PUT` | `/api/auth/users/preferences` | JWT · any user | — | [UserPreferencesDTO](#authentication-userpreferencesdto) |

### Privileged access (portal)

| Method | Path | Access | Query / form params | Request body |
|---|---|---|---|---|
| `POST` | `/api/auth/users/portal/privileged/provision` | JWT · any user | — | [PrivilegedProvisionRequestDTO](#authentication-privilegedprovisionrequestdto) |
| `POST` | `/api/auth/users/portal/privileged/requests/{requestId}/approve` | JWT · any user | — | — |
| `POST` | `/api/auth/users/portal/privileged/requests/{requestId}/reject` | JWT · any user | — | [PrivilegedApprovalDecisionDTO](#authentication-privilegedapprovaldecisiondto) |
| `POST` | `/api/auth/users/portal/privileged/revoke/{userId}/{roleType}` | JWT · any user | — | [PrivilegedRevokeRequestDTO](#authentication-privilegedrevokerequestdto) |
| `POST` | `/api/auth/users/portal/privileged/invites/resend/{userId}` | JWT · any user | — | — |
| `GET` | `/api/auth/users/portal/privileged/dashboard` | JWT · any user | — | — |

### Roles

| Method | Path | Access | Query / form params | Request body |
|---|---|---|---|---|
| `POST` | `/api/auth/roles/add-new` | JWT · `CREATE_ROLE` | — | [CreateRoleDTO](#authentication-createroledto) |
| `GET` | `/api/auth/roles/all` | JWT · `VIEW_ROLES` | — | — |
| `GET` | `/api/auth/roles/by-id/{id}` | JWT | — | — |
| `POST` | `/api/auth/roles/add-permissions` | JWT · `CAN_ADD_PERMISSION_TO_ROLE` | — | [RolePermissionDTO](#authentication-rolepermissiondto) |
| `POST` | `/api/auth/roles/remove-permissions` | JWT · `CAN_REMOVE_PERMISSION_FROM_ROLE` | — | [RolePermissionDTO](#authentication-rolepermissiondto) |
| `DELETE` | `/api/auth/roles/delete/{id}` | JWT · `DELETE_ROLE` | — | — |
| `PUT` | `/api/auth/roles/update/{id}` | JWT · `CREATE_ROLE` | — | [CreateRoleDTO](#authentication-createroledto) |

### Service categories

| Method | Path | Access | Query / form params | Request body |
|---|---|---|---|---|
| `GET` | `/api/auth/services` | JWT · any user | — | — |

### Users, passwords and transaction PIN

| Method | Path | Access | Query / form params | Request body |
|---|---|---|---|---|
| `POST` | `/api/auth/users/forgot-password` | Public | — | [ForgotPasswordDTO](#authentication-forgotpassworddto) |
| `POST` | `/api/auth/users/reset-password` | Public | — | [ResetPassword](#authentication-resetpassword) |
| `POST` | `/api/auth/users/reset-password-by-token` | Public | — | [ResetPasswordByTokenRequest](#authentication-resetpasswordbytokenrequest) |
| `PUT` | `/api/auth/users/change-password` | JWT · any user | — | [ChangePasswordDTO](#authentication-changepassworddto) |
| `POST` | `/api/auth/users/verify-password` | JWT · any user | — | [VerifyPasswordDTO](#authentication-verifypassworddto) |
| `POST` | `/api/auth/users/change-current-password` | JWT | — | [ChangeCurrentPasswordDTO](#authentication-changecurrentpassworddto) |
| `POST` | `/api/auth/users/forgot-transaction-pin` | Public | — | [ForgotTransactionPinDTO](#authentication-forgottransactionpindto) |
| `POST` | `/api/auth/users/reset-transaction-pin` | Public | — | [ResetTransactionPinDTO](#authentication-resettransactionpindto) |
| `POST` | `/api/auth/users/reset-pin-by-token` | Public | — | [ResetPinByTokenRequest](#authentication-resetpinbytokenrequest) |
| `GET` | `/api/auth/users/user-info/{phoneNumber}` | JWT · any user | — | — |
| `GET` | `/api/auth/users/user-info/by-id/{userId}` | JWT · any user | — | — |
| `GET` | `/api/auth/users/user-info/by-name/{name}` | JWT · any user | — | — |
| `GET` | `/api/auth/users/user-info/by-email/{email}` | JWT · any user | — | — |
| `GET` | `/api/auth/users/{userId}` | JWT · `hasAnyAuthority('VIEW_USERS') or principal.id == #userId` | — | — |
| `GET` | `/api/auth/users/current-user` | JWT · any user | — | — |
| `GET` | `/api/auth/users/me/account-closure-eligibility` | JWT · any user | — | — |
| `GET` | `/api/auth/users/check-user-exists/{phoneNumber}` | JWT | — | — |
| `PUT` | `/api/auth/users/update/{userId}` | JWT · `hasAnyAuthority('UPDATE_USER') or principal.id == #userId` | — | [UpdateUserDTO](#authentication-updateuserdto) |
| `POST` | `/api/auth/users/verify-otp` | Public | — | [VerifyOtpDTO](#authentication-verifyotpdto) |
| `GET` | `/api/auth/users/all` | JWT · `VIEW_USERS` | `page`=0 (integer), `limit`=100 (integer), `sortBy`=firstname (string), `order`=ASC (string), `firstName`? (string), `lastName`? (string), `province`? (string), `district`? (string), `sector`? (string), `phoneNumber`? (string) | — |
| `GET` | `/api/auth/users/portal/clients` | JWT · `VIEW_USERS` | `page`=0 (integer), `limit`=100 (integer), `sortBy`=firstname (string), `order`=ASC (string), `firstName`? (string), `lastName`? (string), `province`? (string), `district`? (string), `sector`? (string), `phoneNumber`? (string) | — |
| `GET` | `/api/auth/users/by-ids` | JWT · `VIEW_USERS` | `ids` (string[]) | — |
| `GET` | `/api/auth/users/by-phone-numbers` | JWT · `VIEW_USERS` | `phoneNumbers` (string[]) | — |
| `GET` | `/api/auth/users/by-permission` | JWT · `VIEW_USERS` | `permissionName` (string) | — |
| `POST` | `/api/auth/users/set-user-password/{passwordAccessToken}` | JWT | — | [NewUserPasswordDTO](#authentication-newuserpassworddto) |
| `POST` | `/api/auth/users/create-user-apikey/{phoneNumber}` | JWT · `CAN_CREATE_API_KEY` | `keyName` (string) | — |
| `DELETE` | `/api/auth/users/delete-apikey/{apiKey}` | JWT · `CAN_DELETE_API_KEY` | — | — |
| `GET` | `/api/auth/users/get-token-for-apikey/{encodedApiKey}` | JWT | — | — |
| `GET` | `/api/auth/users/{userId}/api-keys` | JWT · `hasAnyAuthority('CAN_CREATE_API_KEY','CAN_DELETE_API_KEY') or principal.id == #userId` | — | — |
| `DELETE` | `/api/auth/users/{phoneNumber}` | JWT · `DELETE_USER` | — | — |
| `POST` | `/api/auth/users/request-delete-by-email` | JWT · any user | — | — |
| `DELETE` | `/api/auth/users/me` | JWT · any user | — | [SelfDeleteRequest](#authentication-selfdeleterequest) |
| `POST` | `/api/auth/users/portal/update-user-role/{userId}` | JWT · `ASSIGN_ROLE_TO_USER` | — | [UpdateUserRoleDTO](#authentication-updateuserroledto) |
| `GET` | `/api/auth/users/total-users` | JWT · `VIEW_USERS` | — | — |
| `POST` | `/api/auth/users/set-transaction-pin-by-contact` | JWT · `UPDATE_USER` | — | [SetTransactionPinByContactDTO](#authentication-settransactionpinbycontactdto) |
| `POST` | `/api/auth/users/validate-transaction-pin` | JWT · any user | — | [ValidateTransactionPinDTO](#authentication-validatetransactionpindto) |
| `POST` | `/api/auth/users/set-transaction-pin` | JWT · any user | — | [SetTransactionPinDTO](#authentication-settransactionpindto) |
| `POST` | `/api/auth/users/change-transaction-pin` | JWT · any user | — | [ChangeTransactionPinDTO](#authentication-changetransactionpindto) |

<a id="lending-service"></a>
## Lending service (`/api/lending`)

### Bank catalogue

| Method | Path | Access | Query / form params | Request body |
|---|---|---|---|---|
| `GET` | `/api/lending/banks` | JWT · `VIEW_OWN_LOANS` or `VIEW_ALL_LOANS` or `VIEW_LOAN_FINANCIALS` | — | — |

### Credit score

| Method | Path | Access | Query / form params | Request body |
|---|---|---|---|---|
| `GET` | `/api/lending/credit/score` | JWT · `VIEW_OWN_LOANS` | — | — |

### Loans (staff / back office)

| Method | Path | Access | Query / form params | Request body |
|---|---|---|---|---|
| `GET` | `/api/lending/admin/loans` | JWT · `VIEW_ALL_LOANS` | `page`? (integer), `limit`? (integer), `sortBy`=createdAt (string), `order`=DESC (string), `status`? ([LoanStatus](#lending-loanstatus)), `userId`? (uuid), `assessmentOutcome`? ([AssessmentOutcome](#lending-assessmentoutcome)), `productType`? ([KredixLoanProductType](#lending-kredixloanproducttype)), `dueBefore`? (date (YYYY-MM-DD)), `dueAfter`? (date (YYYY-MM-DD)), `overdueOnly`? (boolean), `defaultedOnly`? (boolean), `outstandingOnly`? (boolean), `referredToCommittee`? (boolean), `informationResponseReceived`? (boolean) | — |
| `GET` | `/api/lending/admin/portfolio/summary` | JWT · `VIEW_ALL_LOANS` | — | — |
| `GET` | `/api/lending/admin/financials/loans` | JWT · `VIEW_LOAN_FINANCIALS` | `page`? (integer), `limit`? (integer) | — |
| `GET` | `/api/lending/admin/financials/loans/{loanId}` | JWT · `VIEW_LOAN_FINANCIALS` | — | — |
| `GET` | `/api/lending/admin/monitoring/upcoming` | JWT · `VIEW_ALL_LOANS` or `VIEW_LOAN_FINANCIALS` | `days`=7 (integer) | — |
| `GET` | `/api/lending/admin/loans/{id}` | JWT · `VIEW_ALL_LOANS` | — | — |
| `GET` | `/api/lending/admin/loans/{loanId}/documents` | JWT · `VIEW_ALL_LOANS` | — | — |
| `POST` | `/api/lending/admin/loans/{loanId}/documents` | JWT · `UPLOAD_STAFF_LOAN_DOCUMENT` | — | `multipart/form-data`: `documentType` ([LoanDocumentType](#lending-loandocumenttype)), `receivedVia`? ([DocumentReceivedVia](#lending-documentreceivedvia)), `file` (file) |
| `GET` | `/api/lending/admin/loans/{loanId}/documents/{documentId}/content` | JWT · `VIEW_ALL_LOANS` | — | — |
| `PATCH` | `/api/lending/admin/loans/{loanId}/documents/{documentId}/status` | JWT · `VERIFY_LOAN_DOCUMENT` | — | [UpdateDocumentStatusRequest](#lending-updatedocumentstatusrequest) |
| `GET` | `/api/lending/admin/loans/{loanId}/assessment` | JWT · `VIEW_ALL_LOANS` | — | — |
| `PATCH` | `/api/lending/admin/loans/{loanId}/crb` | JWT · `APPRAISE_LOAN_SECURITY` | — | [UpdateCrbStatusRequest](#lending-updatecrbstatusrequest) |
| `GET` | `/api/lending/admin/loans/{loanId}/collateral-assessments` | JWT · `VIEW_ALL_LOANS` | — | — |
| `GET` | `/api/lending/admin/loans/{loanId}/collateral/{collateralId}/assessment` | JWT · `VIEW_ALL_LOANS` | — | — |
| `PUT` | `/api/lending/admin/loans/{loanId}/collateral/{collateralId}/assessment` | JWT · `APPRAISE_LOAN_SECURITY` | — | [UpsertCollateralAssessmentRequest](#lending-upsertcollateralassessmentrequest) |
| `GET` | `/api/lending/admin/loans/{loanId}/guarantor-assessments` | JWT · `VIEW_ALL_LOANS` | — | — |
| `GET` | `/api/lending/admin/loans/{loanId}/guarantors/{guarantorId}/assessment` | JWT · `VIEW_ALL_LOANS` | — | — |
| `PUT` | `/api/lending/admin/loans/{loanId}/guarantors/{guarantorId}/assessment` | JWT · `APPRAISE_LOAN_SECURITY` | — | [UpsertGuarantorAssessmentRequest](#lending-upsertguarantorassessmentrequest) |
| `GET` | `/api/lending/admin/loans/{loanId}/reviews` | JWT · `VIEW_ALL_LOANS` | — | — |
| `POST` | `/api/lending/admin/loans/{loanId}/request-information` | JWT · `DEFER_LOAN` | — | [RequestInformationRequest](#lending-requestinformationrequest) |
| `POST` | `/api/lending/admin/loans/{loanId}/information-requests` | JWT · `DEFER_LOAN` | — | [CreateInformationRequestRequest](#lending-createinformationrequestrequest) |
| `GET` | `/api/lending/admin/loans/{loanId}/information-requests` | JWT · `VIEW_ALL_LOANS` | — | — |
| `POST` | `/api/lending/admin/loans/{loanId}/information-requests/{requestId}/staff-response` | JWT · `UPLOAD_STAFF_LOAN_DOCUMENT` | — | [StaffInformationResponseRequest](#lending-staffinformationresponserequest) |
| `POST` | `/api/lending/admin/loans/{loanId}/information-requests/{requestId}/return` | JWT · `DEFER_LOAN` | — | [ReturnInformationRequestRequest](#lending-returninformationrequestrequest) |
| `POST` | `/api/lending/admin/loans/{loanId}/information-requests/{requestId}/resolve` | JWT · `DEFER_LOAN` | — | [ResolveInformationRequestRequest](#lending-resolveinformationrequestrequest) _(optional)_ |
| `POST` | `/api/lending/admin/loans/{loanId}/information-requests/{requestId}/cancel` | JWT · `DEFER_LOAN` | — | [CancelInformationRequestRequest](#lending-cancelinformationrequestrequest) |
| `GET` | `/api/lending/admin/loans/{loanId}/appraisal-checklist` | JWT · `VIEW_ALL_LOANS` | — | — |
| `GET` | `/api/lending/admin/loans/{loanId}/appraisal-checklist/history` | JWT · `VIEW_ALL_LOANS` | — | — |
| `PUT` | `/api/lending/admin/loans/{loanId}/appraisal-checklist` | JWT · `RECOMMEND_LOAN` | — | [UpdateAppraisalChecklistRequest](#lending-updateappraisalchecklistrequest) |
| `POST` | `/api/lending/admin/loans/{loanId}/recommend` | JWT · `RECOMMEND_LOAN` | — | [RecommendLoanRequest](#lending-recommendloanrequest) |
| `GET` | `/api/lending/admin/loans/{id}/schedule` | JWT · `VIEW_ALL_LOANS` or `VIEW_LOAN_FINANCIALS` | — | — |
| `GET` | `/api/lending/admin/loans/{id}/repayment-history` | JWT · `VIEW_ALL_LOANS` or `VIEW_LOAN_FINANCIALS` | — | — |
| `GET` | `/api/lending/admin/loans/{loanId}/key-facts` | JWT · `VIEW_ALL_LOANS` | — | — |
| `GET` | `/api/lending/admin/loans/{loanId}/offer` | JWT · `VIEW_ALL_LOANS` | — | — |
| `GET` | `/api/lending/admin/loans/{loanId}/agreement` | JWT · `VIEW_ALL_LOANS` | — | — |
| `GET` | `/api/lending/admin/loans/{loanId}/conditions` | JWT · `VIEW_ALL_LOANS` | — | — |
| `POST` | `/api/lending/admin/loans/{loanId}/conditions` | JWT · `APPROVE_LOAN` | — | [ApprovalConditionRequest](#lending-approvalconditionrequest) |
| `PATCH` | `/api/lending/admin/loans/{loanId}/conditions/{conditionId}` | JWT · `APPROVE_LOAN` | — | [UpdateApprovalConditionRequest](#lending-updateapprovalconditionrequest) |
| `POST` | `/api/lending/admin/loans/{loanId}/conditions/{conditionId}/confirm-guarantee` | JWT · `CONFIRM_GUARANTEE_EXECUTION` | — | [ConfirmGuaranteeExecutionRequest](#lending-confirmguaranteeexecutionrequest) _(optional)_ |
| `GET` | `/api/lending/admin/loans/{loanId}/disbursement-readiness` | JWT · `VIEW_ALL_LOANS` or `DISBURSE_LOAN` | — | — |
| `POST` | `/api/lending/admin/loans/{loanId}/disburse` | JWT · `DISBURSE_LOAN` | — | [DisburseLoanRequest](#lending-disburseloanrequest) |
| `POST` | `/api/lending/admin/loans/{loanId}/repay` | JWT · `RECORD_BANK_REPAYMENT` | — | [RecordBankRepaymentRequest](#lending-recordbankrepaymentrequest) |
| `GET` | `/api/lending/admin/loans/{loanId}/underwriting` | JWT · `VIEW_ALL_LOANS` | — | — |
| `GET` | `/api/lending/admin/loans/{loanId}/approval-authority` | JWT · `VIEW_ALL_LOANS` | — | — |
| `POST` | `/api/lending/admin/loans/{loanId}/committee-referral` | JWT · `REFER_LOAN_TO_COMMITTEE` | — | [ReferLoanToCommitteeRequest](#lending-referloantocommitteerequest) |
| `GET` | `/api/lending/admin/loans/{loanId}/committee-referral` | JWT · `VIEW_ALL_LOANS` | — | — |
| `POST` | `/api/lending/admin/loans/{loanId}/governance-decisions` | JWT · `RECORD_COMMITTEE_EVIDENCE` | — | [GovernanceDecisionRequest](#lending-governancedecisionrequest) |
| `GET` | `/api/lending/admin/loans/{loanId}/governance-decisions` | JWT · `VIEW_ALL_LOANS` | — | — |
| `POST` | `/api/lending/admin/loans/{id}/approve` | JWT · `APPROVE_LOAN` | — | [ApproveLoanRequest](#lending-approveloanrequest) |
| `POST` | `/api/lending/admin/loans/{id}/reject` | JWT · `REJECT_LOAN` | — | [RejectLoanRequest](#lending-rejectloanrequest) |

### Loan application drafts (borrower)

| Method | Path | Access | Query / form params | Request body |
|---|---|---|---|---|
| `POST` | `/api/lending/application-drafts` | JWT · `APPLY_LOAN` | — | — |
| `GET` | `/api/lending/application-drafts/current` | JWT · `APPLY_LOAN` | — | — |
| `GET` | `/api/lending/application-drafts/{draftId}` | JWT · `APPLY_LOAN` | — | — |
| `PATCH` | `/api/lending/application-drafts/{draftId}` | JWT · `APPLY_LOAN` | — | [LoanApplicationDraftUpdateRequest](#lending-loanapplicationdraftupdaterequest) |
| `DELETE` | `/api/lending/application-drafts/{draftId}` | JWT · `APPLY_LOAN` | — | — |
| `POST` | `/api/lending/application-drafts/{draftId}/submit` | JWT · `APPLY_LOAN` | — | — |
| `POST` | `/api/lending/application-drafts/{draftId}/documents` | JWT · `UPLOAD_LOAN_DOCUMENT` | — | `multipart/form-data`: `documentType` ([LoanDocumentType](#lending-loandocumenttype)), `file` (file) |
| `GET` | `/api/lending/application-drafts/{draftId}/documents` | JWT · `APPLY_LOAN` | — | — |
| `GET` | `/api/lending/application-drafts/{draftId}/documents/{documentId}/content` | JWT · `APPLY_LOAN` | — | — |
| `DELETE` | `/api/lending/application-drafts/{draftId}/documents/{documentId}` | JWT · `UPLOAD_LOAN_DOCUMENT` | — | — |

### Loans (borrower)

| Method | Path | Access | Query / form params | Request body |
|---|---|---|---|---|
| `POST` | `/api/lending/loans/apply` | JWT · `APPLY_LOAN` | — | [ApplyLoanRequest](#lending-applyloanrequest) |
| `POST` | `/api/lending/loans/{loanId}/documents` | JWT · `UPLOAD_LOAN_DOCUMENT` | — | `multipart/form-data`: `documentType` ([LoanDocumentType](#lending-loandocumenttype)), `file` (file) |
| `GET` | `/api/lending/loans/{loanId}/documents` | JWT · `VIEW_OWN_LOANS` | — | — |
| `GET` | `/api/lending/loans/{loanId}/documents/{documentId}/content` | JWT · `VIEW_OWN_LOANS` | — | — |
| `GET` | `/api/lending/loans/{loanId}/assessment` | JWT · `VIEW_OWN_LOANS` | — | — |
| `POST` | `/api/lending/loans/{loanId}/assessment/refresh` | JWT · `UPLOAD_LOAN_DOCUMENT` | — | — |
| `GET` | `/api/lending/loans/{loanId}/information-requests` | JWT · `VIEW_OWN_LOANS` | — | — |
| `POST` | `/api/lending/loans/{loanId}/information-requests/{requestId}/response` | JWT · `UPLOAD_LOAN_DOCUMENT` | — | [InformationResponseRequest](#lending-informationresponserequest) |
| `POST` | `/api/lending/loans/{id}/repay` | JWT · `REPAY_LOAN` | — | [RepayLoanRequest](#lending-repayloanrequest) |
| `POST` | `/api/lending/loans/{id}/accept` | JWT · `ACCEPT_LOAN` | — | [AcceptLoanRequest](#lending-acceptloanrequest) |
| `POST` | `/api/lending/loans/{id}/decline` | JWT · `DECLINE_LOAN` | — | — |
| `GET` | `/api/lending/loans/{loanId}/key-facts` | JWT · `VIEW_OWN_LOANS` | — | — |
| `POST` | `/api/lending/loans/{loanId}/key-facts/acknowledge` | JWT · `ACCEPT_LOAN` | — | — |
| `GET` | `/api/lending/loans/{loanId}/offer` | JWT · `VIEW_OWN_LOANS` | — | — |
| `GET` | `/api/lending/loans/{loanId}/agreement` | JWT · `VIEW_OWN_LOANS` | — | — |
| `GET` | `/api/lending/loans` | JWT · `VIEW_OWN_LOANS` | `page`? (integer), `limit`? (integer), `sortBy`=createdAt (string), `order`=DESC (string) | — |
| `GET` | `/api/lending/loans/{id}` | JWT · `VIEW_OWN_LOANS` | — | — |
| `GET` | `/api/lending/loans/{id}/schedule` | JWT · `VIEW_OWN_LOANS` | — | — |
| `GET` | `/api/lending/loans/{loanId}/settlement-quote` | JWT · `VIEW_OWN_LOANS` | — | — |
| `GET` | `/api/lending/loans/{id}/repayment-history` | JWT · `VIEW_OWN_LOANS` | — | — |
| `GET` | `/api/lending/limits/me` | JWT · `VIEW_OWN_LOANS` | — | — |

### Pre-applications (staff)

| Method | Path | Access | Query / form params | Request body |
|---|---|---|---|---|
| `GET` | `/api/lending/admin/pre-applications` | JWT · `VIEW_ALL_LOANS` | `page`? (integer), `limit`? (integer), `status`? ([LoanPreApplicationStatus](#lending-loanpreapplicationstatus)) | — |
| `GET` | `/api/lending/admin/pre-applications/{id}` | JWT · `VIEW_ALL_LOANS` | — | — |
| `POST` | `/api/lending/admin/pre-applications/{id}/follow-ups` | JWT · `DEFER_LOAN` | — | [PreApplicationFollowUpRequest](#lending-preapplicationfollowuprequest) |
| `POST` | `/api/lending/admin/pre-applications/{id}/documents` | JWT · `UPLOAD_STAFF_LOAN_DOCUMENT` | — | `multipart/form-data`: `documentType` ([LoanDocumentType](#lending-loandocumenttype)), `receivedVia` ([DocumentReceivedVia](#lending-documentreceivedvia)), `file` (file) |
| `POST` | `/api/lending/admin/pre-applications/{id}/close` | JWT · `DEFER_LOAN` | — | [ClosePreApplicationRequest](#lending-closepreapplicationrequest) |

### Pre-applications (public + borrower)

| Method | Path | Access | Query / form params | Request body |
|---|---|---|---|---|
| `POST` | `/api/lending/open/pre-applications` | Public | — | [PreApplicationSubmitRequest](#lending-preapplicationsubmitrequest) |
| `POST` | `/api/lending/pre-applications/claim` | JWT · `APPLY_LOAN` | — | [PreApplicationClaimRequest](#lending-preapplicationclaimrequest) |
| `GET` | `/api/lending/pre-applications` | JWT · `VIEW_OWN_LOANS` | — | — |

### Loan status catalogue

| Method | Path | Access | Query / form params | Request body |
|---|---|---|---|---|
| `GET` | `/api/lending/loan-statuses` | JWT · `VIEW_OWN_LOANS` or `VIEW_ALL_LOANS` or `VIEW_LOAN_FINANCIALS` | — | — |

<a id="transaction-service"></a>
## Transaction service (`/api/transactions`, `/api/escrows`, `/api/evidence`, `/api/debts`, `/api/credits`, `/api/wallet`, `/api/admin`)

### Commissions (admin)

| Method | Path | Access | Query / form params | Request body |
|---|---|---|---|---|
| `GET` | `/api/admin/commissions` | JWT · `VIEW_ALL_TRANSACTIONS` or `VIEW_LOGS` | `page`=0 (integer), `limit`=100 (integer), `sortBy`=accruedAt (string), `order`=DESC (string), `sourceType`? ([CommissionSourceType](#transaction-commissionsourcetype)), `status`? ([CommissionStatus](#transaction-commissionstatus)), `collectedFrom`? (datetime (ISO, no offset)), `collectedTo`? (datetime (ISO, no offset)) | — |
| `GET` | `/api/admin/commissions/revenue` | JWT · `VIEW_ALL_TRANSACTIONS` or `VIEW_LOGS` | `from`? (datetime (ISO, no offset)), `to`? (datetime (ISO, no offset)) | — |
| `GET` | `/api/admin/commissions/{id}` | JWT · `VIEW_ALL_TRANSACTIONS` or `VIEW_LOGS` | — | — |

### Admin operations

| Method | Path | Access | Query / form params | Request body |
|---|---|---|---|---|
| `GET` | `/api/admin/transactions/by-type/{type}` | JWT · `VIEW_TRANSACTIONS` | — | — |
| `GET` | `/api/admin/transactions/all` | JWT · `VIEW_ALL_TRANSACTIONS` | `page`=0 (integer), `limit`=100 (integer), `sortBy`=createdAt (string), `order`=DESC (string) | — |
| `GET` | `/api/admin/risk/overview` | JWT · `MANAGE_FRAUD_REVIEW` or `ADMIN` | `startDate`? (string), `endDate`? (string), `timezone`? (string), `currency`? (string) | — |
| `GET` | `/api/admin/account-closure/eligibility/{userId}` | JWT · `ROLE_TRUST_ADMIN` or `VIEW_ALL_WALLETS` | — | — |
| `POST` | `/api/admin/account-closure/execute/{userId}` | JWT · `ROLE_TRUST_ADMIN` or `VIEW_ALL_WALLETS` | — | [AccountClosureExecuteRequest](#transaction-accountclosureexecuterequest) _(optional)_ |
| `GET` | `/api/admin/account-closure/proceeds/claim/{claimReference}` | JWT · `ROLE_TRUST_ADMIN` or `VIEW_ALL_WALLETS` | — | — |
| `POST` | `/api/admin/account-closure/proceeds/{proceedsId}/status` | JWT · `ROLE_TRUST_ADMIN` or `VIEW_ALL_WALLETS` | — | [AccountClosurePayoutStatusUpdateRequest](#transaction-accountclosurepayoutstatusupdaterequest) |
| `POST` | `/api/admin/account-closure/proceeds/{proceedsId}/verify-ownership` | JWT · `ROLE_TRUST_ADMIN` or `VIEW_ALL_WALLETS` | — | [AccountClosureOwnershipVerifyRequest](#transaction-accountclosureownershipverifyrequest) |
| `POST` | `/api/admin/transactions/reverse/{internalReference}` | JWT · any user | — | [ReverseTransferRequest](#transaction-reversetransferrequest) |
| `POST` | `/api/admin/escrows/release/{id}` | JWT · any user | — | — |
| `POST` | `/api/admin/escrows/refund/{id}` | JWT · any user | — | [RefundEscrowRequest](#transaction-refundescrowrequest) _(optional)_ |
| `GET` | `/api/admin/escrows/all` | JWT · `VIEW_ALL_ESCROWS` | `status`? (string), `page`=0 (integer), `limit`=100 (integer), `sortBy`=createdAt (string), `order`=DESC (string) | — |
| `GET` | `/api/admin/escrows/{id}` | JWT · `VIEW_ESCROWS` | — | — |
| `GET` | `/api/admin/escrows/disputed` | JWT · `VIEW_DISPUTES` or `VIEW_ALL_ESCROWS` | — | — |
| `POST` | `/api/admin/escrows/resolve-dispute/{id}` | JWT · any user | — | [ResolveDisputeRequest](#transaction-resolvedisputerequest) |
| `GET` | `/api/admin/transactions/disputed` | JWT · `VIEW_DISPUTES` or `VIEW_ALL_TRANSACTIONS` | — | — |
| `POST` | `/api/admin/transactions/resolve-dispute/{id}` | JWT · any user | — | [ResolveTransactionDisputeRequest](#transaction-resolvetransactiondisputerequest) |
| `GET` | `/api/admin/debts` | JWT · `VIEW_DEBTS` | `status`? (string), `page`=0 (integer), `limit`=100 (integer), `sortBy`=createdAt (string), `order`=DESC (string) | — |
| `GET` | `/api/admin/debts/user/{userId}` | JWT · `VIEW_DEBTS` | `page`=0 (integer), `limit`=100 (integer) | — |
| `GET` | `/api/admin/debts/user/{userId}/active` | JWT · `VIEW_DEBTS` | — | — |
| `GET` | `/api/admin/debts/{debtId}` | JWT · `VIEW_DEBTS` | — | — |
| `POST` | `/api/admin/debts/{debtId}/write-off` | JWT · any user | — | [WriteOffRequest](#transaction-writeoffrequest) |
| `POST` | `/api/admin/debts/{debtId}/write-off-high-amount` | JWT · any user | — | [WriteOffRequest](#transaction-writeoffrequest) |
| `POST` | `/api/admin/debts/{debtId}/payment` | JWT · any user | — | [DebtPaymentRequest](#transaction-debtpaymentrequest) |
| `GET` | `/api/admin/debts/aging-report` | JWT · `VIEW_DEBTS` | — | — |
| `GET` | `/api/admin/restrictions/wallets/{walletId}` | JWT · `VIEW_RESTRICTIONS` | — | — |
| `POST` | `/api/admin/restrictions/wallets/{walletId}/tier` | JWT · any user | — | [SetRestrictionRequest](#transaction-setrestrictionrequest) |
| `POST` | `/api/admin/restrictions/wallets/{walletId}/temporary-lift` | JWT · any user | — | [TemporaryLiftRequest](#transaction-temporaryliftrequest) |
| `POST` | `/api/admin/restrictions/wallets/{walletId}/clear` | JWT · any user | — | [ClearRestrictionRequest](#transaction-clearrestrictionrequest) |
| `POST` | `/api/admin/restrictions/wallets/{walletId}/update-tier` | JWT · any user | — | — |
| `POST` | `/api/admin/wallets/{walletId}/freeze` | JWT · any user | — | [FreezeAccountRequest](#transaction-freezeaccountrequest) |
| `POST` | `/api/admin/wallets/{walletId}/unfreeze` | JWT · any user | — | [UnfreezeAccountRequest](#transaction-unfreezeaccountrequest) |
| `POST` | `/api/admin/escrows/{id}/override-decision` | JWT · any user | — | [OverrideDisputeRequest](#transaction-overridedisputerequest) |
| `POST` | `/api/admin/escrows/{id}/pause-timer` | JWT · any user | — | [PauseTimerRequest](#transaction-pausetimerrequest) |
| `POST` | `/api/admin/escrows/{id}/resume-timer` | JWT · any user | — | — |

### Debts, credits and wallet restrictions (user)

| Method | Path | Access | Query / form params | Request body |
|---|---|---|---|---|
| `GET` | `/api/debts` | JWT · any user | `page`=0 (integer), `limit`=100 (integer) | — |
| `GET` | `/api/debts/active` | JWT · any user | — | — |
| `GET` | `/api/debts/{debtId}` | JWT · any user | — | — |
| `POST` | `/api/debts/{debtId}/pay` | JWT · any user | — | [DebtPaymentRequest](#transaction-debtpaymentrequest) |
| `POST` | `/api/debts/{debtId}/dispute` | JWT · any user | — | [DisputeDebtRequest](#transaction-disputedebtrequest) |
| `GET` | `/api/wallet/restrictions` | JWT · any user | — | — |
| `GET` | `/api/debts/summary` | JWT · any user | — | — |
| `GET` | `/api/credits/received` | JWT · any user | `page`=0 (integer), `limit`=100 (integer) | — |

### Debt restriction rules (admin)

| Method | Path | Access | Query / form params | Request body |
|---|---|---|---|---|
| `GET` | `/api/admin/restrictions/rules` | JWT · `VIEW_RESTRICTIONS` | — | — |
| `GET` | `/api/admin/restrictions/rules/{id}` | JWT · `VIEW_RESTRICTIONS` | — | — |
| `GET` | `/api/admin/restrictions/rules/tier/{tier}` | JWT · `VIEW_RESTRICTIONS` | — | — |
| `POST` | `/api/admin/restrictions/rules` | JWT · `MANAGE_RESTRICTIONS` | — | [DebtRestrictionRuleDTO](#transaction-debtrestrictionruledto) |
| `PUT` | `/api/admin/restrictions/rules/{id}` | JWT · `MANAGE_RESTRICTIONS` | — | [DebtRestrictionRuleDTO](#transaction-debtrestrictionruledto) |
| `DELETE` | `/api/admin/restrictions/rules/{id}` | JWT · `MANAGE_RESTRICTIONS` | — | — |
| `POST` | `/api/admin/restrictions/rules/{id}/enable` | JWT · `MANAGE_RESTRICTIONS` | — | — |
| `POST` | `/api/admin/restrictions/rules/{id}/disable` | JWT · `MANAGE_RESTRICTIONS` | — | — |

### Escrows

| Method | Path | Access | Query / form params | Request body |
|---|---|---|---|---|
| `POST` | `/api/escrows/create` | JWT · accepted wallet contract | — | [CreateEscrowRequest](#transaction-createescrowrequest) |
| `GET` | `/api/escrows/my-escrows/list` | JWT · any user | `status`? (string), `role`? (string), `page`=0 (integer), `limit`=100 (integer), `sortBy`=createdAt (string), `order`=DESC (string) | — |
| `GET` | `/api/escrows/by-internal-reference/{internalReference}` | JWT · any user | — | — |
| `GET` | `/api/escrows/{id}` | JWT · any user | — | — |
| `POST` | `/api/escrows/approve/{id}` | JWT · any user | — | [ApproveEscrowRequest](#transaction-approveescrowrequest) _(optional)_ |
| `POST` | `/api/escrows/cancel/{id}` | JWT · any user | — | [RefundEscrowRequest](#transaction-refundescrowrequest) _(optional)_ |
| `POST` | `/api/escrows/decline/{id}` | JWT · any user | — | [DeclineEscrowRequest](#transaction-declineescrowrequest) _(optional)_ |
| `POST` | `/api/escrows/refund/{id}` | JWT · any user | — | [RefundEscrowRequest](#transaction-refundescrowrequest) _(optional)_ |
| `POST` | `/api/escrows/dispute/{id}` | JWT · any user | — | [RaiseDisputeRequest](#transaction-raisedisputerequest) |

### Escrow evidence

| Method | Path | Access | Query / form params | Request body |
|---|---|---|---|---|
| `PUT` | `/api/evidence` | JWT · any user | — | `multipart/form-data`: `escrowId` (uuid), `file` (file) |
| `GET` | `/api/evidence/download-url` | JWT · any user | `s3Key` (string) | — |

### Fraud configuration (admin)

| Method | Path | Access | Query / form params | Request body |
|---|---|---|---|---|
| `GET` | `/api/admin/fraud-config` | JWT · `MANAGE_FRAUD_CONFIG` or `ADMIN` | — | — |
| `GET` | `/api/admin/fraud-config/{key}` | JWT · `MANAGE_FRAUD_CONFIG` or `ADMIN` | — | — |
| `PUT` | `/api/admin/fraud-config/{key}` | JWT · `MANAGE_FRAUD_CONFIG` or `ADMIN` | Headers: `X-User-Id` (required) | [UpdateFraudConfigRequest](#transaction-updatefraudconfigrequest) |
| `POST` | `/api/admin/fraud-config/cache/evict` | JWT · `MANAGE_FRAUD_CONFIG` or `ADMIN` | — | — |
| `GET` | `/api/admin/fraud-config/effective` | JWT · `MANAGE_FRAUD_CONFIG` or `ADMIN` | — | — |

### Fraud review (admin)

| Method | Path | Access | Query / form params | Request body |
|---|---|---|---|---|
| `GET` | `/api/transactions/fraud-review` | JWT · `MANAGE_FRAUD_REVIEW` or `ADMIN` | `page`=0 (integer), `limit`=100 (integer), `sortBy`=createdAt (string), `order`=ASC (string) | — |
| `GET` | `/api/transactions/fraud-review/stats` | JWT · `MANAGE_FRAUD_REVIEW` or `ADMIN` | — | — |
| `GET` | `/api/transactions/fraud-review/{transactionId}` | JWT · `MANAGE_FRAUD_REVIEW` or `ADMIN` | — | — |
| `POST` | `/api/transactions/fraud-review/{transactionId}/approve` | JWT · `MANAGE_FRAUD_REVIEW` or `ADMIN` | Headers: `X-User-Id` (required) | [FraudReviewRequest](#transaction-fraudreviewrequest) _(optional)_ |
| `POST` | `/api/transactions/fraud-review/{transactionId}/reject` | JWT · `MANAGE_FRAUD_REVIEW` or `ADMIN` | Headers: `X-User-Id` (required) | [FraudReviewRequest](#transaction-fraudreviewrequest) _(optional)_ |
| `GET` | `/api/transactions/fraud-review/history` | JWT · `MANAGE_FRAUD_REVIEW` or `ADMIN` | `page`=0 (integer), `limit`=100 (integer), `sortBy`=fraudReviewedAt (string), `order`=DESC (string) | — |

### Payment preferences

| Method | Path | Access | Query / form params | Request body |
|---|---|---|---|---|
| `GET` | `/api/transactions/users/payment-preferences` | JWT · any user | — | — |
| `PUT` | `/api/transactions/users/payment-preferences` | JWT · any user | — | [PaymentPreferencesDTO](#transaction-paymentpreferencesdto) |

### System settings (admin)

| Method | Path | Access | Query / form params | Request body |
|---|---|---|---|---|
| `GET` | `/api/admin/system-settings` | JWT · `VIEW_LOGS` or `CREATE_LOGS` | — | — |
| `GET` | `/api/admin/system-settings/{key}` | JWT · `VIEW_LOGS` or `CREATE_LOGS` | — | — |
| `POST` | `/api/admin/system-settings` | JWT · `CREATE_LOGS` | — | [SystemSettingDTO](#transaction-systemsettingdto) |
| `PUT` | `/api/admin/system-settings/{key}` | JWT · `CREATE_LOGS` | — | [SystemSettingDTO](#transaction-systemsettingdto) |
| `DELETE` | `/api/admin/system-settings/{key}` | JWT · `DELETE_USER` | — | — |

### Transactions

| Method | Path | Access | Query / form params | Request body |
|---|---|---|---|---|
| `POST` | `/api/transactions/accounts` | JWT · accepted wallet contract | — | [CreateAccountRequest](#transaction-createaccountrequest) |
| `POST` | `/api/transactions/transfer` | JWT · accepted wallet contract | — | [TransferRequest](#transaction-transferrequest) |
| `POST` | `/api/transactions/receive` | JWT · any user | — | [ReceiveRequest](#transaction-receiverequest) |
| `GET` | `/api/transactions/{transactionId}` | JWT · `hasAnyRole('ADMIN','TRUST_ADMIN','PLATFORM_ADMIN') or @ownershipGuard.canAccessTransactionById(#transactionId, authentication)` | — | — |
| `GET` | `/api/transactions/by-internal-reference/{internalReference}` | JWT · `hasAnyRole('ADMIN','TRUST_ADMIN','PLATFORM_ADMIN') or @ownershipGuard.canAccessTransactionByRef(#internalReference, authentication)` | — | — |
| `GET` | `/api/transactions/by-user/{userId}` | JWT · `hasAnyRole('ADMIN','TRUST_ADMIN','PLATFORM_ADMIN') or (hasAnyAuthority('VIEW_TRANSACTIONS') and principal.id.toString() == #userId.toString())` | `page`=0 (integer), `limit`=100 (integer), `sortBy`=createdAt (string), `order`=DESC (string), `transactionType`? ([TransactionType](#transaction-transactiontype)), `description`? ([TransactionDescription](#transaction-transactiondescription)), `minAmount`? (number), `maxAmount`? (number), `startDate`? (datetime (ISO, no offset)), `endDate`? (datetime (ISO, no offset)) | — |
| `GET` | `/api/transactions/by-user/{userId}/{type}` | JWT · `hasAnyRole('ADMIN','TRUST_ADMIN','PLATFORM_ADMIN') or (hasAnyAuthority('VIEW_TRANSACTIONS') and principal.id.toString() == #userId.toString())` | — | — |
| `POST` | `/api/transactions/dispute/{transactionId}` | JWT · `hasAnyRole('ADMIN','TRUST_ADMIN','PLATFORM_ADMIN') or @ownershipGuard.canAccessTransactionById(#transactionId, authentication)` | — | [RaiseTransactionDisputeRequest](#transaction-raisetransactiondisputerequest) |

### Wallets

| Method | Path | Access | Query / form params | Request body |
|---|---|---|---|---|
| `GET` | `/api/transactions/wallets/{walletIdentifier}` | JWT · `hasAnyRole('ADMIN','TRUST_ADMIN','PLATFORM_ADMIN') or (hasAnyAuthority('VIEW_WALLETS') and @ownershipGuard.canAccessWalletByIdentifier(#walletIdentifier, authentication))` | — | — |
| `GET` | `/api/transactions/wallets/by-wallet-number/{walletNumber}` | JWT · `hasAnyRole('ADMIN','TRUST_ADMIN','PLATFORM_ADMIN') or (hasAnyAuthority('VIEW_WALLETS') and @ownershipGuard.canAccessWalletByNumber(#walletNumber, authentication))` | — | — |
| `GET` | `/api/transactions/wallets/by-user/{userId}` | JWT · `hasAnyRole('ADMIN','TRUST_ADMIN','PLATFORM_ADMIN') or hasAnyAuthority('VIEW_WALLETS')` | — | — |
| `GET` | `/api/transactions/wallets/all` | JWT · `VIEW_ALL_WALLETS` | `page`=0 (integer), `limit`=100 (integer) | — |
| `POST` | `/api/transactions/wallets/validate-pin` | JWT · any user | — | [ValidateTransactionPinRequest](#transaction-validatetransactionpinrequest) |

<a id="notification-service"></a>
## Notification service (`/api/notifications`)

### In-app notifications

| Method | Path | Access | Query / form params | Request body |
|---|---|---|---|---|
| `POST` | `/api/notifications/in-app` | JWT | — | [CreateInAppNotificationRequest](#notification-createinappnotificationrequest) |

### Notifications

| Method | Path | Access | Query / form params | Request body |
|---|---|---|---|---|
| `GET` | `/api/notifications/by-user/{userId}` | JWT · any user | `page`=0 (integer), `limit`=100 (integer), `sortBy`=createdAt (string), `order`=DESC (string), `title`? (string), `viewed`? (boolean), `startDate`? (datetime (ISO, no offset)), `endDate`? (datetime (ISO, no offset)) | — |
| `GET` | `/api/notifications/all` | JWT · `hasAnyAuthority('VIEW_ALL_NOTIFICATIONS') or hasAnyRole('TRUST_ADMIN', 'PLATFORM_ADMIN', 'SUPPORT_AGENT')` | `page`=0 (integer), `limit`=100 (integer), `sortBy`=createdAt (string), `order`=DESC (string), `title`? (string), `viewed`? (boolean), `phoneNumber`? (string), `startDate`? (datetime (ISO, no offset)), `endDate`? (datetime (ISO, no offset)) | — |
| `GET` | `/api/notifications/{notificationId}` | JWT | — | — |
| `DELETE` | `/api/notifications/{notificationId}` | JWT | — | — |
| `DELETE` | `/api/notifications/by-user/{userId}` | JWT | — | — |
| `PATCH` | `/api/notifications/{notificationId}/viewed` | JWT · any user | — | [UpdateViewedStatusDTO](#notification-updateviewedstatusdto) |

<a id="audit-service"></a>
## Audit service (`/api/audit-logs`)

### Audit logs

| Method | Path | Access | Query / form params | Request body |
|---|---|---|---|---|
| `GET` | `/api/audit-logs/all` | JWT · `VIEW_LOGS` | `page`=0 (integer), `limit`=100 (integer), `sortBy`=createdAt (string), `order`=DESC (string), `userPhoneNumber`? (string), `action`? (string), `details`? (string), `startDate`? (datetime (ISO, no offset)), `endDate`? (datetime (ISO, no offset)) | — |
| `DELETE` | `/api/audit-logs/delete/{id}` | JWT · `VIEW_LOGS` | — | — |
| `DELETE` | `/api/audit-logs/delete` | JWT · `VIEW_LOGS` | `ids` (uuid[]) | — |

## Request schemas

Grouped by owning service. Nested objects and enums link to their own definitions.

### authentication-service

<a id="authentication-beneficiarydto"></a>
#### BeneficiaryDTO

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `name` | string | yes | length/size 2–100 |
| `phone` | string |  | length/size 10–15 |
| `email` | string |  | email; max length/size 255 |
| `accountNumber` | string |  | max length/size 50 |
| `bankName` | string |  | max length/size 100 |

<a id="authentication-changecurrentpassworddto"></a>
#### ChangeCurrentPasswordDTO

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `currentPassword` | string | yes |  |
| `newPassword` | string | yes |  |

<a id="authentication-changepassworddto"></a>
#### ChangePasswordDTO

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `currentPassword` | string | yes |  |
| `newPassword` | string | yes |  |
| `confirmationPassword` | string | yes |  |

<a id="authentication-changetransactionpindto"></a>
#### ChangeTransactionPinDTO

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `currentPin` | string | yes |  |
| `newPin` | string | yes |  |
| `confirmPin` | string | yes |  |

<a id="authentication-contractcreatedto"></a>
#### ContractCreateDTO

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `type` | [ContractType](#authentication-contracttype) | yes |  |
| `version` | string | yes |  |
| `title` | string | yes |  |
| `content` | string | yes |  |
| `effectiveDate` | datetime (ISO, no offset) | yes |  |

<a id="authentication-createhomebannerrequest"></a>
#### CreateHomeBannerRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `title` | string | yes | max length/size 150 |
| `subtitle` | string |  | max length/size 300 |
| `background` | string |  | max length/size 100 |
| `ctaLabel` | string |  | max length/size 100 |
| `deeplink` | string |  | max length/size 200 |
| `imageUrl` | string |  | max length/size 2048 |
| `startAt` | datetime (ISO, no offset) |  |  |
| `endAt` | datetime (ISO, no offset) |  |  |
| `priority` | integer |  | default `0` |
| `active` | boolean |  | default `true` |

<a id="authentication-createroledto"></a>
#### CreateRoleDTO

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `name` | string |  |  |

<a id="authentication-forgotpassworddto"></a>
#### ForgotPasswordDTO

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `emailOrPhoneNumber` | string | yes |  |

<a id="authentication-forgottransactionpindto"></a>
#### ForgotTransactionPinDTO

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `emailOrPhoneNumber` | string | yes |  |

<a id="authentication-logindto"></a>
#### LoginDTO

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `emailOrPhoneNumber` | string | yes |  |
| `password` | string | yes |  |
| `mfaCode` | string |  |  |
| `captchaToken` | string |  |  |

<a id="authentication-mfaverifyrequest"></a>
#### MfaVerifyRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `code` | string | yes |  |

<a id="authentication-newuserpassworddto"></a>
#### NewUserPasswordDTO

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `password` | string | yes |  |
| `confirmPassword` | string | yes |  |

<a id="authentication-privilegedactivationrequestdto"></a>
#### PrivilegedActivationRequestDTO

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `token` | string | yes |  |
| `password` | string |  |  |
| `confirmPassword` | string |  |  |
| `mfaCode` | string |  |  |

<a id="authentication-privilegedapprovaldecisiondto"></a>
#### PrivilegedApprovalDecisionDTO

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `reason` | string | yes |  |

<a id="authentication-privilegedprovisionrequestdto"></a>
#### PrivilegedProvisionRequestDTO

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `email` | string | yes | email |
| `targetRole` | [PrivilegedRoleType](#authentication-privilegedroletype) | yes |  |
| `reasonCode` | string | yes |  |
| `reasonDetail` | string |  |  |
| `ticketReference` | string |  |  |
| `validUntil` | datetime (ISO-8601 UTC) |  |  |

<a id="authentication-privilegedrevokerequestdto"></a>
#### PrivilegedRevokeRequestDTO

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `reason` | string | yes |  |

<a id="authentication-registeruserdto"></a>
#### RegisterUserDTO

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `firstname` | string | yes |  |
| `lastname` | string | yes |  |
| `email` | string |  | email; max length/size 255 |
| `password` | string | yes |  |
| `optedIn` | boolean |  |  |

<a id="authentication-resendotpdto"></a>
#### ResendOtpDTO

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `emailOrPhoneNumber` | string | yes |  |

<a id="authentication-resetpassword"></a>
#### ResetPassword

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `newPassword` | string | yes |  |
| `confirmPassword` | string | yes |  |
| `otp` | string | yes |  |
| `emailOrPhoneNumber` | string | yes |  |

<a id="authentication-resetpasswordbytokenrequest"></a>
#### ResetPasswordByTokenRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `token` | string | yes |  |
| `newPassword` | string | yes | length/size 12–128 |
| `confirmPassword` | string | yes | length/size 12–128 |

<a id="authentication-resetpinbytokenrequest"></a>
#### ResetPinByTokenRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `token` | string | yes |  |
| `newPin` | string | yes | length/size 4–6; pattern `^\d+$` |
| `confirmPin` | string | yes | length/size 4–6; pattern `^\d+$` |

<a id="authentication-resettransactionpindto"></a>
#### ResetTransactionPinDTO

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `newPin` | string | yes | length/size 4–6 |
| `confirmPin` | string | yes | length/size 4–6 |
| `otp` | string | yes |  |
| `emailOrPhoneNumber` | string | yes |  |

<a id="authentication-rolepermissiondto"></a>
#### RolePermissionDTO

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `roleId` | uuid | yes |  |
| `permissionIds` | uuid[] | yes |  |

<a id="authentication-selfdeleterequest"></a>
#### SelfDeleteRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `password` | string | yes |  |
| `transactionPin` | string |  |  |
| `reason` | string |  |  |
| `action` | [AccountDeletionAction](#authentication-accountdeletionaction) |  |  |

<a id="authentication-settransactionpinbycontactdto"></a>
#### SetTransactionPinByContactDTO

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `emailOrPhoneNumber` | string | yes |  |
| `transactionPin` | string | yes |  |

<a id="authentication-settransactionpindto"></a>
#### SetTransactionPinDTO

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `userId` | uuid | yes |  |
| `transactionPin` | string | yes |  |

<a id="authentication-updateuserdto"></a>
#### UpdateUserDTO

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `firstname` | string |  |  |
| `lastname` | string |  |  |
| `username` | string |  |  |

<a id="authentication-updateuserroledto"></a>
#### UpdateUserRoleDTO

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `roles` | uuid[] |  |  |

<a id="authentication-userpreferencesdto"></a>
#### UserPreferencesDTO

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `language` | string |  | length/size 2–5; pattern `^(en\|rw\|fr)$` |
| `currency` | string |  | length/size 3–10; pattern `^(RWF\|USD\|EUR)$` |
| `timezone` | string |  | max length/size 50 |
| `dateFormat` | string |  | pattern `^(DD/MM/YYYY\|MM/DD/YYYY\|YYYY-MM-DD)$` |
| `biometricEnabled` | boolean |  |  |

<a id="authentication-validatetransactionpindto"></a>
#### ValidateTransactionPinDTO

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `userId` | uuid | yes |  |
| `transactionPin` | string | yes |  |

<a id="authentication-verifyotpdto"></a>
#### VerifyOtpDTO

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `emailOrPhoneNumber` | string | yes |  |
| `otp` | string | yes |  |

<a id="authentication-verifypassworddto"></a>
#### VerifyPasswordDTO

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `password` | string | yes |  |

### lending-service

<a id="lending-acceptloanrequest"></a>
#### AcceptLoanRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `agreementVersion` | integer | yes |  |
| `termsHash` | string | yes |  |

<a id="lending-applyloanrequest"></a>
#### ApplyLoanRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `personal` | [PersonalInfoRequest](#lending-personalinforequest) | yes |  |
| `employment` | [EmploymentInfoRequest](#lending-employmentinforequest) | yes |  |
| `loanRequest` | [LoanRequestDetails](#lending-loanrequestdetails) | yes |  |
| `financialPosition` | [FinancialPositionRequest](#lending-financialpositionrequest) | yes |  |
| `existingLiabilities` | [ExistingLiabilityRequest](#lending-existingliabilityrequest)[] |  | default `new ArrayList<>()` |
| `collateral` | [CollateralRequest](#lending-collateralrequest)[] |  | default `new ArrayList<>()` |
| `guarantors` | [GuarantorRequest](#lending-guarantorrequest)[] |  | default `new ArrayList<>()` |

<a id="lending-approvalconditionrequest"></a>
#### ApprovalConditionRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `type` | [ApprovalConditionType](#lending-approvalconditiontype) | yes |  |
| `description` | string |  |  |
| `mandatory` | boolean |  |  |
| `requiredBefore` | [ConditionRequiredBefore](#lending-conditionrequiredbefore) |  |  |

<a id="lending-approveloanrequest"></a>
#### ApproveLoanRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `approvalNotes` | string |  |  |
| `notes` | string |  |  |
| `decision` | [LoanFinalDecision](#lending-loanfinaldecision) |  |  |
| `approvedAmount` | number | yes | > 0 |
| `interestRate` | number | yes | ≥ 0.00 |
| `tenureMonths` | integer | yes | ≥ 1 |
| `repaymentFrequency` | [RepaymentFrequency](#lending-repaymentfrequency) | yes |  |
| `conditions` | [ApprovalConditionRequest](#lending-approvalconditionrequest)[] |  |  |
| `governanceDecisionReference` | string |  |  |
| `governanceMeetingReference` | string |  |  |
| `governanceDecisionDate` | date (YYYY-MM-DD) |  |  |
| `governanceEvidenceDocumentId` | uuid |  |  |

<a id="lending-cancelinformationrequestrequest"></a>
#### CancelInformationRequestRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `reason` | string | yes | max length/size 4000 |

<a id="lending-closepreapplicationrequest"></a>
#### ClosePreApplicationRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `reason` | string | yes | max length/size 4000 |

<a id="lending-collateralrequest"></a>
#### CollateralRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `collateralType` | string | yes | max length/size 128 |
| `description` | string |  |  |
| `estimatedMarketValue` | number |  | ≥ 0.00 |
| `ownershipType` | [CollateralOwnershipType](#lending-collateralownershiptype) | yes |  |
| `proofOfOwnershipProvided` | boolean |  |  |
| `insured` | boolean |  |  |

<a id="lending-confirmguaranteeexecutionrequest"></a>
#### ConfirmGuaranteeExecutionRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `evidenceReference` | string |  |  |
| `evidenceNotes` | string |  |  |
| `evidenceDocumentId` | uuid |  |  |

<a id="lending-createinformationrequestrequest"></a>
#### CreateInformationRequestRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `explanation` | string | yes | max length/size 4000 |
| `items` | [InformationRequestItemRequest](#lending-informationrequestitemrequest)[] |  | max length/size 20; default `new ArrayList<>()` |

<a id="lending-disburseloanrequest"></a>
#### DisburseLoanRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `method` | [LoanDisbursementMethod](#lending-loandisbursementmethod) | yes |  |
| `bankName` | string |  |  |
| `transactionReference` | string | yes |  |
| `externalPaidAt` | datetime (ISO-8601 with offset) | yes |  |
| `destinationAccountMasked` | string |  |  |
| `notes` | string |  |  |

<a id="lending-employmentinforequest"></a>
#### EmploymentInfoRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `employmentStatus` | [EmploymentStatus](#lending-employmentstatus) | yes |  |
| `employerOrBusinessName` | string |  | max length/size 255 |
| `positionOrBusinessActivity` | string |  | max length/size 255 |
| `employmentOrBusinessDurationMonths` | integer |  |  |
| `averageMonthlyIncome` | number | yes | ≥ 0.00; Same monthly figure as financialPosition.monthlySalaryOrBusinessIncome. Affordability does not read this field. For NET_SALARY the two amounts must match numerically. The client collects one salary input and sends it in both fields. |
| `otherMonthlyIncome` | number |  | ≥ 0.00 |
| `otherIncomeSource` | string |  | max length/size 255 |
| `workOrBusinessAddress` | string |  |  |
| `workOrBusinessPhone` | string |  | max length/size 32 |

<a id="lending-entry"></a>
#### Entry

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `itemCode` | string | yes |  |
| `answer` | [AppraisalAnswer](#lending-appraisalanswer) | yes |  |
| `remarks` | string |  | max length/size 4000 |

<a id="lending-existingliabilityrequest"></a>
#### ExistingLiabilityRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `lenderName` | string | yes | max length/size 255 |
| `originalAmount` | number | yes | ≥ 0.00 |
| `outstandingBalance` | number | yes | ≥ 0.00 |
| `monthlyInstallment` | number | yes | ≥ 0.00 |
| `deductedFromReportedNetSalary` | boolean |  | True when this installment was already deducted from reported net salary. Allowed only with incomeBasis NET_SALARY. The installment stays visible on the liability. |

<a id="lending-financialpositionrequest"></a>
#### FinancialPositionRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `monthlySalaryOrBusinessIncome` | number | yes | ≥ 0.00; Canonical affordability income. Send the same number in employment.averageMonthlyIncome. incomeBasis NET_SALARY means employed take-home pay when the client supplies that basis. An omitted basis is unspecified. |
| `incomeBasis` | [IncomeBasis](#lending-incomebasis) |  | UNSPECIFIED or NET_SALARY. Omit to leave the amount unspecified. NET_SALARY is accepted only for EMPLOYED and is never inferred from employment status. |
| `monthlyLoanRepaymentsAlreadyDeductedFromNetSalary` | number |  | ≥ 0.00; Amount of monthlyExistingLoanRepayments already deducted from reported net salary. Allowed only for NET_SALARY when no liability rows are sent. Nonnegative and not above monthlyExistingLoanRepayments. |
| `otherMonthlyIncome` | number |  | ≥ 0.00 |
| `monthlyRent` | number |  | ≥ 0.00 |
| `monthlyUtilities` | number |  | ≥ 0.00 |
| `monthlySchoolFees` | number |  | ≥ 0.00 |
| `monthlyFoodHousehold` | number |  | ≥ 0.00 |
| `monthlyTransport` | number |  | ≥ 0.00 |
| `monthlyExistingLoanRepayments` | number |  | ≥ 0.00 |
| `monthlyOtherExpenses` | number |  | ≥ 0.00 |

<a id="lending-governancedecisionrequest"></a>
#### GovernanceDecisionRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `authorityLevel` | [ApprovalAuthorityLevel](#lending-approvalauthoritylevel) | yes |  |
| `decision` | [LoanFinalDecision](#lending-loanfinaldecision) |  |  |
| `decisionReference` | string |  |  |
| `meetingReference` | string |  |  |
| `decisionDate` | date (YYYY-MM-DD) |  |  |
| `notes` | string |  |  |
| `evidenceDocumentId` | uuid |  |  |

<a id="lending-guarantorrequest"></a>
#### GuarantorRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `fullName` | string | yes | max length/size 255 |
| `nationalIdOrPassport` | string | yes | max length/size 64 |
| `phone` | string | yes | max length/size 32 |
| `email` | string |  | email; max length/size 255 |
| `employmentOrBusiness` | string |  | max length/size 255 |
| `residenceAddress` | string |  |  |
| `relationshipToApplicant` | string |  | max length/size 128 |
| `declarationAccepted` | boolean |  |  |

<a id="lending-informationrequestitemrequest"></a>
#### InformationRequestItemRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `type` | [LoanInformationRequestItemType](#lending-loaninformationrequestitemtype) | yes |  |
| `documentType` | [LoanDocumentType](#lending-loandocumenttype) |  |  |
| `description` | string |  | max length/size 2000 |

<a id="lending-informationresponserequest"></a>
#### InformationResponseRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `message` | string |  | max length/size 4000 |
| `documentIds` | uuid[] |  | max length/size 20; default `new ArrayList<>()` |

<a id="lending-loanapplicationdraftupdaterequest"></a>
#### LoanApplicationDraftUpdateRequest

> Partial update (PATCH): send only the sections you are changing, plus `version`. The PATCH does not run validation on the nested sections, so the "Required" markers in those schemas are not checked when you save a draft. They are checked when the same data is submitted as a full application (`POST /api/lending/loans/apply`, which validates every section). Submitting a draft can also fail with business-rule errors.

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `version` | integer | yes | Draft version from the last read. A stale value returns 409 DRAFT_VERSION_CONFLICT. |
| `personal` | [PersonalInfoRequest](#lending-personalinforequest) |  |  |
| `employment` | [EmploymentInfoRequest](#lending-employmentinforequest) |  |  |
| `loanRequest` | [LoanRequestDetails](#lending-loanrequestdetails) |  |  |
| `financialPosition` | [FinancialPositionRequest](#lending-financialpositionrequest) |  |  |
| `existingLiabilities` | [ExistingLiabilityRequest](#lending-existingliabilityrequest)[] |  |  |
| `collateral` | [CollateralRequest](#lending-collateralrequest)[] |  |  |
| `guarantors` | [GuarantorRequest](#lending-guarantorrequest)[] |  |  |
| `confirmedSteps` | string[] |  | Replaces the set of confirmed steps. Allowed: LIABILITIES, COLLATERAL_AND_GUARANTORS, DOCUMENTS. |

<a id="lending-loanrequestdetails"></a>
#### LoanRequestDetails

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `requestedAmount` | number | yes | > 0 |
| `purpose` | string | yes | max length/size 512 |
| `productType` | [KredixLoanProductType](#lending-kredixloanproducttype) | yes |  |
| `requestedTenureMonths` | integer | yes | ≥ 1 |
| `repaymentFrequency` | [RepaymentFrequency](#lending-repaymentfrequency) | yes |  |
| `disbursementMethod` | [LoanDisbursementMethod](#lending-loandisbursementmethod) | yes |  |
| `disbursementDestination` | string | yes | max length/size 255 |

<a id="lending-personalinforequest"></a>
#### PersonalInfoRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `fullName` | string | yes | max length/size 255 |
| `gender` | [ApplicantGender](#lending-applicantgender) | yes |  |
| `dateOfBirth` | date (YYYY-MM-DD) | yes | past date |
| `nationality` | string | yes | max length/size 128 |
| `maritalStatus` | [MaritalStatus](#lending-maritalstatus) | yes |  |
| `nationalIdOrPassport` | string | yes | max length/size 64 |
| `tinNumber` | string |  | max length/size 64 |
| `primaryPhone` | string | yes | max length/size 32 |
| `secondaryPhone` | string |  | max length/size 32 |
| `email` | string | yes | email; max length/size 255 |
| `residenceVillage` | string |  | max length/size 128 |
| `residenceCell` | string |  | max length/size 128 |
| `residenceSector` | string | yes | max length/size 128 |
| `residenceDistrict` | string | yes | max length/size 128 |
| `residenceProvince` | string | yes | max length/size 128 |
| `street` | string |  | max length/size 128 |
| `houseNumber` | string |  | max length/size 128 |
| `yearsAtCurrentResidence` | integer |  |  |

<a id="lending-preapplicationclaimrequest"></a>
#### PreApplicationClaimRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `token` | string | yes | max length/size 128 |

<a id="lending-preapplicationfollowuprequest"></a>
#### PreApplicationFollowUpRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `message` | string | yes | max length/size 4000 |

<a id="lending-preapplicationsubmitrequest"></a>
#### PreApplicationSubmitRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `fullName` | string | yes | max length/size 255; pattern `[^\r\n\t]+` |
| `email` | string | yes | email; max length/size 255 |
| `productType` | [KredixLoanProductType](#lending-kredixloanproducttype) | yes |  |
| `requestedAmount` | number | yes | > 0 |
| `requestedTenureMonths` | integer | yes | ≥ 1; ≤ 360 |
| `purpose` | string | yes | max length/size 512 |
| `employmentStatus` | [EmploymentStatus](#lending-employmentstatus) | yes |  |
| `monthlyIncome` | number | yes | ≥ 0.00 |
| `consent` | boolean | yes | must be `true` |

<a id="lending-recommendloanrequest"></a>
#### RecommendLoanRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `recommendation` | [LoanReviewRecommendation](#lending-loanreviewrecommendation) | yes |  |
| `notes` | string | yes |  |
| `recommendedAmount` | number |  | > 0 |
| `recommendedInterestRate` | number |  | ≥ 0.00 |
| `recommendedTenureMonths` | integer |  | ≥ 1 |
| `recommendedRepaymentFrequency` | [RepaymentFrequency](#lending-repaymentfrequency) |  |  |

<a id="lending-recordbankrepaymentrequest"></a>
#### RecordBankRepaymentRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `amount` | number | yes | ≥ 0.01 |
| `method` | [LoanDisbursementMethod](#lending-loandisbursementmethod) | yes |  |
| `bankName` | string |  |  |
| `transactionReference` | string | yes | max length/size 128 |
| `externalPaidAt` | datetime (ISO-8601 with offset) | yes |  |
| `notes` | string |  |  |
| `settleEarly` | boolean |  |  |

<a id="lending-referloantocommitteerequest"></a>
#### ReferLoanToCommitteeRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `reviewId` | uuid | yes |  |
| `notes` | string |  |  |

<a id="lending-rejectloanrequest"></a>
#### RejectLoanRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `notes` | string |  |  |
| `rejectionReason` | string |  |  |

<a id="lending-repayloanrequest"></a>
#### RepayLoanRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `amount` | number | yes | ≥ 0.01 |
| `idempotencyKey` | string |  |  |
| `settleEarly` | boolean |  |  |

<a id="lending-requestinformationrequest"></a>
#### RequestInformationRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `notes` | string | yes |  |

<a id="lending-resolveinformationrequestrequest"></a>
#### ResolveInformationRequestRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `notes` | string |  | max length/size 4000 |

<a id="lending-returninformationrequestrequest"></a>
#### ReturnInformationRequestRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `notes` | string | yes | max length/size 4000 |
| `additionalItems` | [InformationRequestItemRequest](#lending-informationrequestitemrequest)[] |  | max length/size 20; default `new ArrayList<>()` |

<a id="lending-staffinformationresponserequest"></a>
#### StaffInformationResponseRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `receivedVia` | [DocumentReceivedVia](#lending-documentreceivedvia) | yes |  |
| `message` | string |  | max length/size 4000 |
| `documentIds` | uuid[] |  | max length/size 20; default `new ArrayList<>()` |

<a id="lending-updateappraisalchecklistrequest"></a>
#### UpdateAppraisalChecklistRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `templateVersion` | string | yes |  |
| `answers` | [Entry](#lending-entry)[] | yes | non-empty |

<a id="lending-updateapprovalconditionrequest"></a>
#### UpdateApprovalConditionRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `status` | [ApprovalConditionStatus](#lending-approvalconditionstatus) |  |  |
| `evidenceReference` | string |  |  |
| `evidenceNotes` | string |  |  |
| `evidenceDocumentId` | uuid |  |  |
| `waiverReason` | string |  |  |

<a id="lending-updatecrbstatusrequest"></a>
#### UpdateCrbStatusRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `status` | [CrbStatus](#lending-crbstatus) | yes |  |
| `reference` | string |  | max length/size 128 |
| `notes` | string |  | max length/size 4000 |

<a id="lending-updatedocumentstatusrequest"></a>
#### UpdateDocumentStatusRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `status` | [LoanDocumentStatus](#lending-loandocumentstatus) | yes |  |
| `remarks` | string |  | max length/size 4000 |

<a id="lending-upsertcollateralassessmentrequest"></a>
#### UpsertCollateralAssessmentRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `status` | [SecurityAssessmentStatus](#lending-securityassessmentstatus) | yes |  |
| `ownershipVerified` | boolean |  |  |
| `marketValue` | number |  | ≥ 0.0 |
| `forcedSaleValue` | number |  | ≥ 0.0 |
| `valuationDate` | date (YYYY-MM-DD) |  |  |
| `valuerName` | string |  |  |
| `insuranceRequired` | boolean |  |  |
| `insuranceVerified` | boolean |  |  |
| `insuranceCompany` | string |  |  |
| `insurancePolicyNumber` | string |  |  |
| `insuranceCoverageAmount` | number |  | ≥ 0.0 |
| `insuranceExpiryDate` | date (YYYY-MM-DD) |  |  |
| `institutionInterestNoted` | boolean |  |  |
| `legalEnforceability` | [SecurityJudgement](#lending-securityjudgement) | yes | default `SecurityJudgement.NOT_ASSESSED` |
| `adequacy` | [SecurityJudgement](#lending-securityjudgement) | yes | default `SecurityJudgement.NOT_ASSESSED` |
| `liquidity` | [SecurityJudgement](#lending-securityjudgement) | yes | default `SecurityJudgement.NOT_ASSESSED` |
| `conditionAssessment` | string |  |  |
| `riskNotes` | string |  |  |

<a id="lending-upsertguarantorassessmentrequest"></a>
#### UpsertGuarantorAssessmentRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `status` | [SecurityAssessmentStatus](#lending-securityassessmentstatus) | yes |  |
| `identityVerified` | boolean |  |  |
| `contactVerified` | boolean |  |  |
| `relationshipVerified` | boolean |  |  |
| `employmentOrIncomeVerified` | boolean |  |  |
| `documentsVerified` | boolean |  |  |
| `assessmentNotes` | string |  |  |

### transaction-service

<a id="transaction-accountclosureexecuterequest"></a>
#### AccountClosureExecuteRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `mode` | [AccountClosureExecutionMode](#transaction-accountclosureexecutionmode) |  | default `AccountClosureExecutionMode.DELETE_NO_BALANCE` |
| `ownershipEvidence` | [OwnershipEvidenceSnapshot](#transaction-ownershipevidencesnapshot) |  |  |

<a id="transaction-accountclosureownershipverifyrequest"></a>
#### AccountClosureOwnershipVerifyRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `phoneNumber` | string |  |  |
| `email` | string |  |  |
| `actorUserId` | uuid |  |  |
| `notes` | string |  |  |

<a id="transaction-accountclosurepayoutstatusupdaterequest"></a>
#### AccountClosurePayoutStatusUpdateRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `payoutStatus` | [AccountClosurePayoutStatus](#transaction-accountclosurepayoutstatus) |  |  |
| `notes` | string |  |  |
| `correlationId` | string |  |  |
| `actorUserId` | uuid |  |  |

<a id="transaction-approveescrowrequest"></a>
#### ApproveEscrowRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `notes` | string |  | max length/size 2000 |

<a id="transaction-clearrestrictionrequest"></a>
#### ClearRestrictionRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `reason` | string | yes | length/size 10–500 |

<a id="transaction-createaccountrequest"></a>
#### CreateAccountRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `userId` | uuid | yes |  |
| `initialBalance` | number |  | ≥ 0.00 |
| `currency` | string |  | max length/size 10 |
| `displayName` | string |  | max length/size 100 |
| `transactionPin` | string | yes | max length/size 64 |

<a id="transaction-createescrowrequest"></a>
#### CreateEscrowRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `counterpartyId` | uuid | yes |  |
| `amount` | number | yes | ≥ 0.01 |
| `serviceDescription` | string |  | max length/size 255 |
| `terms` | string |  | max length/size 2000 |
| `transactionPin` | string |  | max length/size 64 |
| `expirationDays` | integer |  | ≥ 1; ≤ 90 |
| `idempotencyKey` | string |  | max length/size 128 |

<a id="transaction-debtpaymentrequest"></a>
#### DebtPaymentRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `debtId` | uuid | yes |  |
| `amount` | number | yes | ≥ 0.01 |
| `notes` | string |  | max length/size 500 |
| `payInFull` | boolean |  | default `false` |

<a id="transaction-debtrestrictionruledto"></a>
#### DebtRestrictionRuleDTO

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `tier` | [DebtRestrictionTier](#transaction-debtrestrictiontier) | yes |  |
| `debtType` | [DebtType](#transaction-debttype) |  |  |
| `minDebtAmount` | number |  |  |
| `minDebtAgeDays` | integer |  |  |
| `debtToBalanceRatio` | number |  |  |
| `blockWithdrawals` | boolean |  |  |
| `blockTransfers` | boolean |  |  |
| `maxTransactionAmount` | number |  |  |
| `maxDailyOutflow` | number |  |  |
| `allowedOperations` | string[] |  |  |
| `blockedOperations` | string[] |  |  |
| `enabled` | boolean |  |  |
| `priority` | integer |  |  |
| `description` | string |  |  |

<a id="transaction-declineescrowrequest"></a>
#### DeclineEscrowRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `reason` | string |  | max length/size 2000 |
| `notes` | string |  | max length/size 2000 |

<a id="transaction-disputedebtrequest"></a>
#### DisputeDebtRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `reason` | string | yes | length/size 20–2000 |

<a id="transaction-fraudreviewrequest"></a>
#### FraudReviewRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `notes` | string |  | max length/size 1000 |

<a id="transaction-freezeaccountrequest"></a>
#### FreezeAccountRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `reason` | string | yes | length/size 20–2000 |
| `durationHours` | integer |  |  |

<a id="transaction-notificationpreferencesdto"></a>
#### NotificationPreferencesDTO

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `transactionAlerts` | boolean |  |  |
| `balanceAlerts` | boolean |  |  |
| `paymentReminders` | boolean |  |  |

<a id="transaction-overridedisputerequest"></a>
#### OverrideDisputeRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `action` | [DisputeOverrideAction](#transaction-disputeoverrideaction) | yes |  |
| `justification` | string | yes | length/size 50–5000 |
| `evidenceReference` | string |  |  |
| `partialRefundAmount` | number |  |  |

<a id="transaction-ownershipevidencesnapshot"></a>
#### OwnershipEvidenceSnapshot

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `ownershipPhoneHash` | string |  |  |
| `ownershipEmailHash` | string |  |  |
| `ownershipPhoneMasked` | string |  |  |
| `ownershipEmailMasked` | string |  |  |
| `kycReference` | string |  |  |
| `deletionRequestedAt` | datetime (ISO, no offset) |  |  |
| `deletionConfirmedAt` | datetime (ISO, no offset) |  |  |
| `evidenceVersion` | string |  |  |

<a id="transaction-pausetimerrequest"></a>
#### PauseTimerRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `reason` | string | yes | length/size 10–1000 |

<a id="transaction-paymentpreferencesdto"></a>
#### PaymentPreferencesDTO

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `defaultPaymentMethod` | [DefaultPaymentMethod](#transaction-defaultpaymentmethod) |  |  |
| `autoApproveTransfers` | boolean |  |  |
| `requirePinForTransfers` | boolean |  |  |
| `requirePinForPayments` | boolean |  |  |
| `transactionLimit` | number |  | > 0.0 |
| `dailyLimit` | number |  | > 0.0 |
| `notifications` | [NotificationPreferencesDTO](#transaction-notificationpreferencesdto) |  |  |

<a id="transaction-raisedisputerequest"></a>
#### RaiseDisputeRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `reason` | string | yes | length/size 10–2000 |

<a id="transaction-raisetransactiondisputerequest"></a>
#### RaiseTransactionDisputeRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `reason` | string | yes | length/size 10–2000 |

<a id="transaction-receiverequest"></a>
#### ReceiveRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `toWalletId` | string | yes | max length/size 64 |
| `amount` | number | yes | > 0 |
| `currency` | string |  | max length/size 10 |
| `reference` | string |  | max length/size 255 |
| `idempotencyKey` | string |  | max length/size 128 |

<a id="transaction-refundescrowrequest"></a>
#### RefundEscrowRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `reason` | string |  | max length/size 2000 |
| `notes` | string |  | max length/size 2000 |

<a id="transaction-resolvedisputerequest"></a>
#### ResolveDisputeRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `action` | [DisputeResolutionAction](#transaction-disputeresolutionaction) | yes |  |
| `notes` | string | yes | length/size 10–2000 |

<a id="transaction-resolvetransactiondisputerequest"></a>
#### ResolveTransactionDisputeRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `action` | [TransactionDisputeOutcome](#transaction-transactiondisputeoutcome) | yes |  |
| `notes` | string | yes | length/size 10–2000 |

<a id="transaction-reversetransferrequest"></a>
#### ReverseTransferRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `reason` | string | yes | length/size 10–500 |
| `adminNotes` | string |  | max length/size 2000 |
| `idempotencyKey` | string |  | max length/size 64 |

<a id="transaction-setrestrictionrequest"></a>
#### SetRestrictionRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `tier` | [DebtRestrictionTier](#transaction-debtrestrictiontier) | yes |  |
| `reason` | string | yes | length/size 10–500 |
| `maxSingleWithdrawal` | number |  |  |
| `maxDailyWithdrawal` | number |  |  |
| `allowedTransactionTypes` | string[] |  |  |

<a id="transaction-systemsettingdto"></a>
#### SystemSettingDTO

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `settingKey` | string | yes |  |
| `settingValue` | string | yes |  |
| `description` | string |  |  |

<a id="transaction-temporaryliftrequest"></a>
#### TemporaryLiftRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `reason` | string | yes | length/size 10–500 |
| `durationMinutes` | integer |  | ≥ 1; ≤ 10080; default `60` |

<a id="transaction-transferrequest"></a>
#### TransferRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `fromWalletId` | string | yes | max length/size 64 |
| `toWalletId` | string | yes | max length/size 64 |
| `amount` | number | yes | > 0 |
| `currency` | string |  | max length/size 10 |
| `reference` | string |  | max length/size 255 |
| `idempotencyKey` | string |  | max length/size 128 |
| `transactionPin` | string |  | max length/size 64 |
| `skipFirstTimeVerification` | boolean |  |  |

<a id="transaction-unfreezeaccountrequest"></a>
#### UnfreezeAccountRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `reason` | string | yes | length/size 10–2000 |

<a id="transaction-updatefraudconfigrequest"></a>
#### UpdateFraudConfigRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `value` | string | yes | max length/size 255 |
| `description` | string |  | max length/size 500 |

<a id="transaction-validatetransactionpinrequest"></a>
#### ValidateTransactionPinRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `walletId` | uuid | yes |  |
| `transactionPin` | string | yes |  |

<a id="transaction-writeoffrequest"></a>
#### WriteOffRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `reason` | string | yes | length/size 10–1000 |
| `notes` | string |  | max length/size 2000 |

### notification-service

<a id="notification-createinappnotificationrequest"></a>
#### CreateInAppNotificationRequest

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `userId` | uuid | yes |  |
| `title` | string | yes | max length/size 200 |
| `content` | string | yes | max length/size 2000 |
| `phoneNumber` | string |  | max length/size 20 |

<a id="notification-updateviewedstatusdto"></a>
#### UpdateViewedStatusDTO

| Field | Type | Required | Constraints / notes |
|---|---|---|---|
| `notificationId` | uuid | yes |  |
| `viewed` | boolean | yes |  |

## Enums

### authentication-service

| Enum | Values |
|---|---|
| <a id="authentication-accountdeletionaction"></a>`AccountDeletionAction` | `DELETE_NO_BALANCE`, `WITHDRAW_NOW`, `CLAIM_LATER` |
| <a id="authentication-contracttype"></a>`ContractType` | `USER_WALLET`, `PRIVACY_POLICY` |
| <a id="authentication-privilegedroletype"></a>`PrivilegedRoleType` | `SUPPORT_AGENT`, `PLATFORM_ADMIN`, `TRUST_ADMIN` |

### lending-service

| Enum | Values |
|---|---|
| <a id="lending-applicantgender"></a>`ApplicantGender` | `MALE`, `FEMALE`, `OTHER` |
| <a id="lending-appraisalanswer"></a>`AppraisalAnswer` | `YES`, `NO`, `NOT_APPLICABLE` |
| <a id="lending-approvalauthoritylevel"></a>`ApprovalAuthorityLevel` | `MANAGING_DIRECTOR`, `CREDIT_COMMITTEE`, `BOARD_COMMITTEE`, `BOARD_OF_DIRECTORS` |
| <a id="lending-approvalconditionstatus"></a>`ApprovalConditionStatus` | `PENDING`, `SATISFIED`, `WAIVED` |
| <a id="lending-approvalconditiontype"></a>`ApprovalConditionType` | `COLLATERAL_PERFECTION`, `MORTGAGE_REGISTRATION`, `CHATTEL_REGISTRATION`, `GUARANTEE_EXECUTION`, `INSURANCE`, `INSURANCE_ASSIGNMENT`, `ORIGINAL_SECURITY_DOCUMENTS`, `STANDING_ORDER`, `ADDITIONAL_DOCUMENTATION`, `OTHER` |
| <a id="lending-assessmentoutcome"></a>`AssessmentOutcome` | `READY_FOR_REVIEW`, `MORE_INFORMATION_REQUIRED`, `REVIEW_REQUIRED` |
| <a id="lending-collateralownershiptype"></a>`CollateralOwnershipType` | `PERSONAL`, `JOINT`, `THIRD_PARTY` |
| <a id="lending-conditionrequiredbefore"></a>`ConditionRequiredBefore` | `BEFORE_DISBURSEMENT`, `POST_DISBURSEMENT` |
| <a id="lending-crbstatus"></a>`CrbStatus` | `NOT_CHECKED`, `PENDING`, `CLEAR`, `FLAGGED` |
| <a id="lending-documentreceivedvia"></a>`DocumentReceivedVia` | `IN_PERSON`, `WHATSAPP`, `EMAIL`, `PHONE`, `OTHER` |
| <a id="lending-employmentstatus"></a>`EmploymentStatus` | `EMPLOYED`, `SELF_EMPLOYED`, `BUSINESS_OWNER`, `CASUAL_WORKER`, `NOT_EMPLOYED` |
| <a id="lending-incomebasis"></a>`IncomeBasis` | `UNSPECIFIED`, `NET_SALARY` |
| <a id="lending-kredixloanproducttype"></a>`KredixLoanProductType` | `MORTGAGE_FINANCE`, `SALARY_LOAN`, `BUSINESS_LOAN`, `EMERGENCY_LOAN`, `ASSET_FINANCING_LEASING`, `OTHER` |
| <a id="lending-loandisbursementmethod"></a>`LoanDisbursementMethod` | `BANK_TRANSFER`, `MOBILE_MONEY` |
| <a id="lending-loandocumentstatus"></a>`LoanDocumentStatus` | `UPLOADED`, `VERIFIED`, `REJECTED` |
| <a id="lending-loandocumenttype"></a>`LoanDocumentType` | `NATIONAL_ID_OR_PASSPORT`, `PROOF_OF_INCOME`, `BANK_OR_MOBILE_MONEY_STATEMENT`, `PROOF_OF_RESIDENCE`, `PASSPORT_PHOTO`, `COLLATERAL_DOCUMENT`, `GUARANTOR_DOCUMENT`, `BUSINESS_REGISTRATION`, `TIN_CERTIFICATE`, `FINANCIAL_RECORDS`, `BUSINESS_BANK_STATEMENT`, `DIRECTOR_ID`, `BUSINESS_LICENSE`, `EMPLOYMENT_CONFIRMATION`, `ASSET_QUOTATION`, `OTHER` |
| <a id="lending-loanfinaldecision"></a>`LoanFinalDecision` | `APPROVED`, `APPROVED_WITH_CONDITIONS`, `DECLINED` |
| <a id="lending-loaninformationrequestitemtype"></a>`LoanInformationRequestItemType` | `DOCUMENT`, `INFORMATION` |
| <a id="lending-loanpreapplicationstatus"></a>`LoanPreApplicationStatus` | `RECEIVED`, `CLAIMED`, `CLOSED` |
| <a id="lending-loanreviewrecommendation"></a>`LoanReviewRecommendation` | `RECOMMEND_APPROVAL`, `RECOMMEND_DECLINE`, `REQUEST_MORE_INFORMATION`, `APPROVED`, `APPROVED_WITH_CONDITIONS`, `DECLINED` |
| <a id="lending-loanstatus"></a>`LoanStatus` | `PENDING`, `AWAITING_BORROWER_INFORMATION`, `APPROVED`, `OFFERED`, `READY_TO_DISBURSE`, `EXPIRED`, `DISBURSED`, `ACTIVE`, `OVERDUE`, `PAID`, `DEFAULTED`, `CANCELLED` |
| <a id="lending-maritalstatus"></a>`MaritalStatus` | `SINGLE`, `MARRIED`, `DIVORCED`, `WIDOWED`, `OTHER` |
| <a id="lending-repaymentfrequency"></a>`RepaymentFrequency` | `DAILY`, `WEEKLY`, `BI_WEEKLY`, `MONTHLY` |
| <a id="lending-section"></a>`Section` | `PERSONAL`, `EMPLOYMENT`, `LOAN_REQUEST`, `FINANCIAL_POSITION`, `EXISTING_LIABILITIES`, `COLLATERAL`, `GUARANTORS`, `CONFIRMED_STEPS` |
| <a id="lending-securityassessmentstatus"></a>`SecurityAssessmentStatus` | `PENDING`, `ACCEPTED`, `REJECTED` |
| <a id="lending-securityjudgement"></a>`SecurityJudgement` | `NOT_ASSESSED`, `ACCEPTABLE`, `UNACCEPTABLE` |

### transaction-service

| Enum | Values |
|---|---|
| <a id="transaction-accountclosureexecutionmode"></a>`AccountClosureExecutionMode` | `DELETE_NO_BALANCE`, `WITHDRAW_NOW`, `CLAIM_LATER` |
| <a id="transaction-accountclosurepayoutstatus"></a>`AccountClosurePayoutStatus` | `NONE`, `PENDING`, `IN_REVIEW`, `APPROVED`, `PAID`, `FAILED`, `WAIVED` |
| <a id="transaction-commissionsourcetype"></a>`CommissionSourceType` | `ESCROW`, `LOAN`, `TRANSFER` |
| <a id="transaction-commissionstatus"></a>`CommissionStatus` | `ACCRUED`, `COLLECTED`, `REVERSED`, `CANCELLED` |
| <a id="transaction-debtrestrictiontier"></a>`DebtRestrictionTier` | `NONE`, `MONITORING`, `LIMITED`, `RESTRICTED`, `FROZEN` |
| <a id="transaction-debttype"></a>`DebtType` | `REVERSAL_DEBT`, `CHARGEBACK_DEBT`, `OVERDRAFT_DEBT`, `PENALTY_DEBT` |
| <a id="transaction-defaultpaymentmethod"></a>`DefaultPaymentMethod` | `WALLET` |
| <a id="transaction-disputeoverrideaction"></a>`DisputeOverrideAction` | `RELEASE_TO_COUNTERPARTY`, `REFUND_TO_CLIENT`, `PARTIAL_REFUND`, `REOPEN_DISPUTE` |
| <a id="transaction-disputeresolutionaction"></a>`DisputeResolutionAction` | `RELEASE`, `REFUND` |
| <a id="transaction-transactiondescription"></a>`TransactionDescription` | `SAVINGS`, `REWARD`, `AGENT_CASHOUT`, `WITHDRAW_SAVINGS`, `MOMO_TRANSFER`, `SAVINGS_TRANSFER`, `BANK_TRANSFER`, `BILL_PAYMENT`, `WALLET_TRANSFER`, `LOTTERY_PRIZE`, `ACCIDENTAL_TRANSFER_ROLLBACK`, `REFUND`, `RECOVERY_DEBT`, `TRUST_ACCOUNT_DEPOSIT`, `ESCROW_PAYMENT`, `ESCROW_RELEASE`, `ESCROW_REFUND`, `ESCROW_COMMISSION`, `WALLET_TRANSFER_REVERSAL_OUT`, `WALLET_TRANSFER_REVERSAL_IN`, `REVERSAL_DEBT_CREATED`, `DEBT_AUTO_COLLECTION`, `DEBT_RECOVERY_DEBIT`, `DEBT_RECOVERY_CREDIT`, `DEBT_WRITE_OFF`, `DEBT_MANUAL_PAYMENT`, `REVERSAL_SHORTFALL_FUNDING`, `LOAN_DISBURSEMENT`, `LOAN_REPAYMENT`, `LOAN_BANK_REPAYMENT`, `ACCOUNT_CLOSURE_SWEEP` |
| <a id="transaction-transactiondisputeoutcome"></a>`TransactionDisputeOutcome` | `RELEASE_FUNDS`, `REFUND_FUNDS` |
| <a id="transaction-transactiontype"></a>`TransactionType` | `CASH_IN`, `CASH_OUT`, `LOAN_DISBURSEMENT`, `LOAN_REPAYMENT`, `LOAN_BANK_REPAYMENT`, `ACCOUNT_CLOSURE_SWEEP` |

## Not for frontend use

These endpoints exist in code but the frontend must not call them. Some are blocked at the gateway (returns `404`). Some are service-to-service or provider callbacks. Some are server-rendered pages opened from email links. They are listed here only so the inventory is complete.

| Method | Path | Service | Why |
|---|---|---|---|
| `POST` | `/api/audit-logs/create` | audit-service | Service-to-service (blocked at gateway or `ROLE_INTERNAL` only) |
| `GET` | `/healthz` | audit-service | Health / root probe |
| `GET` | `/api/auth/open/confirm-delete-account` | authentication-service | Server-rendered HTML page opened from an email link |
| `GET` | `/api/auth/open/reset-password` | authentication-service | Server-rendered HTML page opened from an email link |
| `GET` | `/api/auth/open/reset-pin` | authentication-service | Server-rendered HTML page opened from an email link |
| `GET` | `/api/auth/open/activate-privileged` | authentication-service | Server-rendered HTML page opened from an email link |
| `GET` | `/healthz` | authentication-service | Health / root probe |
| `POST` | `/api/auth/internal/admin-users/by-permission` | authentication-service | Service-to-service (blocked at gateway or `ROLE_INTERNAL` only) |
| `GET` | `/api/auth/internal/security-events/{userIdentifier}` | authentication-service | Service-to-service (blocked at gateway or `ROLE_INTERNAL` only) |
| `POST` | `/api/auth/webhooks/persona` | authentication-service | KYC provider webhook (signature-verified) |
| `POST` | `/api/auth/kyc/smile-id/callback` | authentication-service | KYC provider webhook (signature-verified) |
| `GET` | `/healthz` | discovery-service | Health / root probe |
| `GET` | `/` | lending-service | Health / root probe |
| `GET` | `/healthz` | notification-service | Health / root probe |
| `POST` | `/api/notifications/admin/in-app/internal` | notification-service | Service-to-service (blocked at gateway or `ROLE_INTERNAL` only) |
| `POST` | `/api/notifications/send-user-registered` | notification-service | Service-to-service (blocked at gateway or `ROLE_INTERNAL` only) |
| `POST` | `/api/notifications/send-money-sent` | notification-service | Service-to-service (blocked at gateway or `ROLE_INTERNAL` only) |
| `POST` | `/api/notifications/send-otp-notification` | notification-service | Service-to-service (blocked at gateway or `ROLE_INTERNAL` only) |
| `POST` | `/api/notifications/send-forgot-password-message` | notification-service | Service-to-service (blocked at gateway or `ROLE_INTERNAL` only) |
| `POST` | `/api/notifications/send-forgot-pin-message` | notification-service | Service-to-service (blocked at gateway or `ROLE_INTERNAL` only) |
| `GET` | `/` | transaction-service | Health / root probe |
| `GET` | `/healthz` | transaction-service | Health / root probe |
| `GET` | `/api/transactions/internal/account-closure/eligibility/{userId}` | transaction-service | Service-to-service (blocked at gateway or `ROLE_INTERNAL` only) |
| `POST` | `/api/transactions/internal/account-closure/execute/{userId}` | transaction-service | Service-to-service (blocked at gateway or `ROLE_INTERNAL` only) |
| `GET` | `/api/transactions/internal/account-closure/proceeds/pending` | transaction-service | Service-to-service (blocked at gateway or `ROLE_INTERNAL` only) |
| `GET` | `/api/transactions/internal/account-closure/proceeds/claim/{claimReference}` | transaction-service | Service-to-service (blocked at gateway or `ROLE_INTERNAL` only) |
| `POST` | `/api/transactions/internal/account-closure/proceeds/{proceedsId}/status` | transaction-service | Service-to-service (blocked at gateway or `ROLE_INTERNAL` only) |
| `POST` | `/api/transactions/internal/account-closure/proceeds/{proceedsId}/verify-ownership` | transaction-service | Service-to-service (blocked at gateway or `ROLE_INTERNAL` only) |
| `POST` | `/api/transactions/internal/loan-disbursement` | transaction-service | Service-to-service (blocked at gateway or `ROLE_INTERNAL` only) |
| `POST` | `/api/transactions/internal/loan-repayment` | transaction-service | Service-to-service (blocked at gateway or `ROLE_INTERNAL` only) |
| `POST` | `/api/transactions/internal/loan-bank-repayment` | transaction-service | Service-to-service (blocked at gateway or `ROLE_INTERNAL` only) |
| `GET` | `/api/transactions/internal/loans/{loanId}/movements` | transaction-service | Service-to-service (blocked at gateway or `ROLE_INTERNAL` only) |
| `GET` | `/api/transactions/internal/wallets/{walletId}/movements` | transaction-service | Service-to-service (blocked at gateway or `ROLE_INTERNAL` only) |
| `GET` | `/api/transactions/internal/wallet-by-user/{userId}` | transaction-service | Service-to-service (blocked at gateway or `ROLE_INTERNAL` only) |
| `GET` | `/api/transactions/internal/initial-loan-config` | transaction-service | Service-to-service (blocked at gateway or `ROLE_INTERNAL` only) |
