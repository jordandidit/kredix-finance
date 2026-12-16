import { GUARANTOR_SELF_CONFIRM } from './constants/lending'
import { lazy, Suspense } from 'react'
import { MotionConfig } from 'framer-motion'
import { BrowserRouter, Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom'
import HomePage from './pages/HomePage'
import { AuthProvider } from './auth/AuthContext'
import BorrowerRoute from './components/portal/BorrowerRoute'
import StaffRoute from './components/portal/StaffRoute'
import PortalShell from './components/portal/PortalShell'
import ErrorBoundary from './components/portal/ErrorBoundary'

const GuarantorConfirmation = lazy(() => import('./pages/GuarantorConfirmation'))
const Apply = lazy(() => import('./pages/Apply'))
const Login = lazy(() => import('./pages/Login'))
const Register = lazy(() => import('./pages/Register'))
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'))
const StaffActivate = lazy(() => import('./pages/StaffActivate'))
const ClaimPreApplication = lazy(() => import('./pages/ClaimPreApplication'))
const VerifyOtp = lazy(() => import('./pages/VerifyOtp'))
const Kyc = lazy(() => import('./pages/Kyc'))
const Profile = lazy(() => import('./pages/Profile'))
const Notifications = lazy(() => import('./pages/Notifications'))
const Loans = lazy(() => import('./pages/Loans'))
const LoanDetail = lazy(() => import('./pages/LoanDetail'))
const LoanDocuments = lazy(() => import('./pages/LoanDocuments'))
const LoanAgreement = lazy(() => import('./pages/LoanAgreement'))
const LoanRepayments = lazy(() => import('./pages/LoanRepayments'))
const StaffApplications = lazy(() => import('./pages/staff/StaffApplications'))
const StaffApplicationDetail = lazy(() => import('./pages/staff/StaffApplicationDetail'))
const StaffCreditScoring = lazy(() => import('./pages/staff/StaffCreditScoring'))
const StaffCreditScoringDetail = lazy(() => import('./pages/staff/StaffCreditScoringDetail'))
const StaffPreApplications = lazy(() => import('./pages/staff/StaffPreApplications'))
const StaffDisbursements = lazy(() => import('./pages/staff/StaffDisbursements'))
const StaffLoans = lazy(() => import('./pages/staff/StaffLoans'))
const StaffLoanBookDetail = lazy(() => import('./pages/staff/StaffLoanBookDetail'))
const StaffMonitoring = lazy(() => import('./pages/staff/StaffMonitoring'))
const StaffAccounts = lazy(() => import('./pages/staff/StaffAccounts'))
const StaffAuditLog = lazy(() => import('./pages/staff/StaffAuditLog'))
const IdentityReviews = lazy(() => import('./pages/staff/IdentityReviews'))
const StaffRoles = lazy(() => import('./pages/staff/StaffRoles'))
const StaffFinancials = lazy(() => import('./pages/staff/StaffFinancials'))
const StaffFinancialLoan = lazy(() => import('./pages/staff/StaffFinancialLoan'))
const NotFound = lazy(() => import('./pages/NotFound'))

import BrandLoader from './components/portal/BrandLoader'

function LoanKeyFactsRedirect() {
  const { loanId } = useParams()
  return <Navigate to={`/loans/${loanId}/agreement`} replace />
}

function ResetPasswordRedirect() {
  const { search } = useLocation()
  return <Navigate to={`/reset-password${search}`} replace />
}

function Fallback() {
  return <BrandLoader fullScreen />
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AuthProvider>
        <BrowserRouter>
          <ErrorBoundary>
          <Suspense fallback={<Fallback />}>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/reset-password" element={<ForgotPassword />} />
              <Route path="/forgot-password" element={<ResetPasswordRedirect />} />
              {/* Public: staff invite links use /staff/activate?token=… */}
              <Route path="/staff/activate" element={<StaffActivate />} />
              {/* Email claim links use /apply/claim?token=… (also accept /claim). */}
              <Route path="/apply/claim" element={<ClaimPreApplication />} />
              <Route path="/claim" element={<ClaimPreApplication />} />
              <Route path="/verify-otp" element={<VerifyOtp />} />
              {/* Guest pre-application; authenticated borrowers continue the wizard inside. */}
              <Route path="/apply" element={<Apply />} />
              {GUARANTOR_SELF_CONFIRM && <Route path="/guarantor/confirm" element={<GuarantorConfirmation />} />}

              <Route element={<BorrowerRoute />}>
                <Route element={<PortalShell />}>
                  <Route path="/kyc" element={<Kyc />} />
                  <Route path="/profile" element={<Profile />} />
                  <Route path="/notifications" element={<Notifications />} />
                  <Route path="/loans" element={<Loans />} />
                  <Route path="/loans/:loanId" element={<LoanDetail />} />
                  <Route path="/loans/:loanId/documents" element={<LoanDocuments />} />
                  <Route path="/loans/:loanId/agreement" element={<LoanAgreement />} />
                  <Route path="/loans/:loanId/key-facts" element={<LoanKeyFactsRedirect />} />
                  <Route path="/loans/:loanId/repayments" element={<LoanRepayments />} />
                </Route>
              </Route>

              <Route element={<StaffRoute />}>
                <Route path="/staff" element={<Navigate to="/staff/dashboard" replace />} />
                <Route path="/staff/dashboard" element={<StaffMonitoring />} />
                <Route path="/staff/applications" element={<StaffApplications />} />
                <Route path="/staff/applications/:loanId" element={<StaffApplicationDetail />} />
                <Route path="/staff/credit-scoring" element={<StaffCreditScoring />} />
                <Route path="/staff/credit-scoring/:loanId" element={<StaffCreditScoringDetail />} />
                <Route path="/staff/pre-applications" element={<StaffPreApplications />} />
                <Route path="/staff/disbursements" element={<StaffDisbursements />} />
                <Route path="/staff/loans" element={<StaffLoans />} />
                <Route path="/staff/loans/:loanId" element={<StaffLoanBookDetail />} />
                <Route path="/staff/accounts" element={<StaffAccounts />} />
                <Route path="/staff/identity-reviews" element={<IdentityReviews />} />
                <Route path="/staff/roles" element={<StaffRoles />} />
                <Route path="/staff/audit-log" element={<StaffAuditLog />} />
                <Route path="/staff/financials" element={<StaffFinancials />} />
                <Route path="/staff/financials/:loanId" element={<StaffFinancialLoan />} />
                <Route path="/staff/profile" element={<Profile />} />
                <Route path="/staff/monitoring" element={<Navigate to="/staff/dashboard" replace />} />
                <Route path="/staff/monitoring/upcoming" element={<Navigate to="/staff/dashboard" replace />} />
              </Route>
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
          </ErrorBoundary>
        </BrowserRouter>
      </AuthProvider>
    </MotionConfig>
  )
}
