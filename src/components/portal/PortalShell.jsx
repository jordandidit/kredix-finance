import { useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowLeftRight,
  Banknote,
  Bell,
  ClipboardList,
  FileText,
  Gauge,
  IdCard,
  KeyRound,
  LayoutDashboard,
  LineChart,
  LogOut,
  Menu,
  ScrollText,
  Search,
  UserRound,
  UsersRound,
  Wallet,
  X,
} from 'lucide-react'
import { Mark } from '../Logo'
import { useUnreadNotifications } from '../../hooks/useUnreadNotifications'
import { BRAND_NAME } from '../../data/brand'
import { useAuth } from '../../auth/AuthContext'
import {
  canAppraiseSecurity,
  canDisburse,
  canViewAllLoans,
  canViewAuditLog,
  canViewLoanFinancials,
  canViewRoles,
  isBorrowerUser,
  isStaffUser,
  isTrustAdmin,
  roleNamesOf,
} from '../../auth/roles'

const borrowerLinks = [
  { to: '/loans', label: 'My loans', icon: Wallet },
  { to: '/apply', label: 'Apply', icon: FileText },
  { to: '/notifications', label: 'Messages', icon: Bell, showsUnread: true },
  { to: '/profile', label: 'Profile', icon: UserRound },
  { to: '/kyc', label: 'Identity', icon: IdCard },
]

const allStaffLinks = [
  { to: '/staff/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/staff/pre-applications', label: 'Pre-apps', icon: FileText, requiresViewAllLoans: true },
  { to: '/staff/applications', label: 'Applications', icon: ClipboardList, requiresViewAllLoans: true },
  { to: '/staff/credit-scoring', label: 'Credit scoring', icon: Gauge, requiresAppraise: true },
  { to: '/staff/disbursements', label: 'Disbursements', icon: Banknote, requiresDisburse: true },
  { to: '/staff/loans', label: 'Loan book', icon: Wallet, requiresViewAllLoans: true },
  { to: '/staff/financials', label: 'Financials', icon: LineChart, requiresFinancials: true },
  { to: '/staff/accounts', label: 'Staff accounts', icon: UsersRound, requiresTrustAdmin: true },
  { to: '/staff/roles', label: 'Roles', icon: KeyRound, requiresViewRoles: true },
  { to: '/staff/audit-log', label: 'Audit log', icon: ScrollText, requiresAuditLog: true },
]

function initialsFrom(name) {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (!parts.length) return 'K'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

function workspaceRoleLabel(user, staff) {
  if (!staff) return 'Borrower account'
  if (isTrustAdmin(user)) return 'Trust admin'
  const roles = roleNamesOf(user)
  if (roles.includes('LOAN_OFFICER') || roles.includes('ROLE_LOAN_OFFICER')) return 'Loan officer'
  if (roles.includes('MANAGING_DIRECTOR') || roles.includes('ROLE_MANAGING_DIRECTOR')) {
    return 'Managing director'
  }
  if (roles.includes('CREDIT_COMMITTEE') || roles.includes('ROLE_CREDIT_COMMITTEE')) {
    return 'Credit committee'
  }
  if (roles.includes('ACCOUNTANT') || roles.includes('ROLE_ACCOUNTANT')) return 'Accountant'
  if (roles.includes('CREDIT_OFFICER') || roles.includes('ROLE_CREDIT_OFFICER')) return 'Credit officer'
  return 'Staff member'
}

function staffNavClass({ isActive }) {
  return [
    'group relative flex items-center gap-3 rounded-[12px] px-3 py-2.5 text-[13.5px] font-medium transition-all duration-150',
    isActive
      ? 'bg-[#E8F3EE] text-[#073D2D]'
      : 'text-[#5C6B64] hover:bg-[#F3F8F5] hover:text-[#0F6B4F]',
  ].join(' ')
}

function borrowerNavClass({ isActive }) {
  return [
    'relative inline-flex shrink-0 items-center gap-2 whitespace-nowrap px-3 py-2 max-md:min-h-11 text-[13.5px] font-medium transition-colors',
    isActive ? 'text-[#073D2D]' : 'text-[#5C6B64] hover:text-[#073D2D]',
    isActive ? 'after:absolute after:inset-x-2 after:bottom-0 after:h-[2px] after:rounded-full after:bg-[#073D2D]' : '',
  ].join(' ')
}

export default function PortalShell({ staff = false, children }) {
  const { user, displayName, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [headerQuery, setHeaderQuery] = useState('')
  const links = staff
    ? allStaffLinks.filter(
        (link) =>
          (!link.requiresDisburse || canDisburse(user)) &&
          (!link.requiresAuditLog || canViewAuditLog(user)) &&
          (!link.requiresViewRoles || canViewRoles(user)) &&
          (!link.requiresTrustAdmin || isTrustAdmin(user)) &&
          (!link.requiresViewAllLoans || canViewAllLoans(user)) &&
          (!link.requiresFinancials || canViewLoanFinancials(user)) &&
          (!link.requiresAppraise || canAppraiseSecurity(user)),
      )
    : borrowerLinks
  const unread = useUnreadNotifications(staff ? null : user?.id || user?.userId, location.pathname)
  const roleLabel = workspaceRoleLabel(user, staff)
  const initials = initialsFrom(displayName)
  const showBorrowerSwitch = staff && isBorrowerUser(user)
  const profilePath = staff ? '/staff/profile' : '/profile'

  const signOut = () => {
    logout()
    navigate('/login')
  }

  const submitHeaderSearch = (event) => {
    event.preventDefault()
    const q = headerQuery.trim()
    const scoring = location.pathname.startsWith('/staff/credit-scoring')
    const path = scoring ? '/staff/credit-scoring' : '/staff/applications'
    navigate(q ? `${path}?q=${encodeURIComponent(q)}` : path)
  }

  if (staff) {
    return (
      <div className="min-h-svh bg-[#F7F9F8] text-[#111814]">
        <div className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-[#E4E9E6] bg-white px-4 lg:hidden">
          <button
            type="button"
            className="inline-flex size-9 items-center justify-center rounded-[10px] border border-[#E4E9E6] text-[#3D4A44]"
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            onClick={() => setMobileOpen((open) => !open)}
          >
            {mobileOpen ? <X className="size-4" /> : <Menu className="size-4" />}
          </button>
          <div className="flex items-center gap-2">
            <Mark className="size-8" />
            <span className="text-[14px] font-semibold tracking-[-0.03em] text-[#073D2D]">Operations</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex size-8 items-center justify-center rounded-full bg-[#E8F3EE] text-[11px] font-semibold text-[#073D2D]">
              {initials}
            </span>
            <button
              type="button"
              className="inline-flex size-9 items-center justify-center rounded-[10px] border border-[#E4E9E6] text-[#5C6B64]"
              aria-label="Sign out"
              onClick={signOut}
            >
              <LogOut className="size-4" />
            </button>
          </div>
        </div>

        {mobileOpen ? (
          <div className="fixed inset-0 z-30 bg-white pt-14 lg:hidden">
            <StaffSidebar
              links={links}
              displayName={displayName}
              roleLabel={roleLabel}
              initials={initials}
              profilePath={profilePath}
              showBorrowerSwitch={showBorrowerSwitch}
              onNavigate={() => setMobileOpen(false)}
              onSignOut={signOut}
              mobile
            />
          </div>
        ) : null}

        <aside className="fixed inset-y-0 left-0 z-30 hidden h-svh w-[248px] overflow-hidden border-r border-[#E4E9E6] bg-white lg:flex lg:flex-col">
          <StaffSidebar
            links={links}
            displayName={displayName}
            roleLabel={roleLabel}
            initials={initials}
            profilePath={profilePath}
            showBorrowerSwitch={showBorrowerSwitch}
            onSignOut={signOut}
          />
        </aside>

        <div className="min-w-0 lg:pl-[248px]">
          <header className="sticky top-0 z-20 hidden h-14 items-center justify-between gap-4 border-b border-[#E4E9E6] bg-white/95 px-6 backdrop-blur-md lg:flex">
            <form onSubmit={submitHeaderSearch} className="relative min-w-0 flex-1 max-w-[560px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#9AA59E]" aria-hidden />
              <input
                className="h-10 w-full rounded-[14px] border border-[#E4E9E6] bg-[#F7F9F8] pl-10 pr-4 text-[13.5px] text-[#111814] outline-none placeholder:text-[#9AA59E] focus:border-[#0F6B4F]/40 focus:bg-white"
                value={headerQuery}
                placeholder="Find by borrower name, phone, or application reference…"
                onChange={(event) => setHeaderQuery(event.target.value)}
                aria-label="Find applications"
              />
            </form>
            <div className="flex shrink-0 items-center gap-3">
              {showBorrowerSwitch ? (
                <NavLink
                  to="/loans"
                  className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#E4E9E6] bg-white px-3 py-1.5 text-[12.5px] font-medium text-[#3D4A44] hover:border-[#0F6B4F]/35 hover:text-[#073D2D]"
                >
                  <ArrowLeftRight className="size-3.5" aria-hidden />
                  Borrower portal
                </NavLink>
              ) : null}
              <div className="flex items-center gap-2">
                <span className="inline-flex size-8 items-center justify-center rounded-full bg-[#E8F3EE] text-[11px] font-semibold text-[#073D2D]">
                  {initials}
                </span>
                <span className="hidden min-w-0 flex-col xl:flex">
                  <span className="truncate text-[13px] font-semibold text-[#111814]">{displayName}</span>
                  <span className="truncate text-[11.5px] text-[#68736C]">{roleLabel}</span>
                </span>
              </div>
            </div>
          </header>

          <main className="px-4 py-5 sm:px-6 lg:px-8 lg:py-7">
            <div className="mx-auto w-full max-w-[1360px]">{children ?? <Outlet />}</div>
          </main>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-svh bg-[#F7F9F8] text-[#111814]">
      <header className="sticky top-0 z-40 border-b border-[#DCE5E0] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-[64px] max-w-[1200px] items-center justify-between gap-4 px-5 md:px-8">
          <div className="flex min-w-0 items-center gap-6">
            <NavLink to="/loans" className="inline-flex items-center gap-2.5">
              <Mark className="size-10" />
              <span className="whitespace-nowrap text-[17px] font-semibold tracking-[-0.045em] text-[#073D2D]">
                {BRAND_NAME}
              </span>
            </NavLink>
            <nav className="hidden items-stretch gap-0.5 self-stretch md:flex" aria-label="Account navigation">
              {links.map((link) => {
                const Icon = link.icon
                return (
                  <NavLink key={link.to} to={link.to} className={borrowerNavClass} end={link.to === '/loans'}>
                    <Icon className="size-3.5 opacity-70" aria-hidden />
                    {link.label}
                    {link.showsUnread ? <UnreadBadge count={unread} /> : null}
                  </NavLink>
                )
              })}
            </nav>
          </div>
          <div className="flex items-center gap-2">
            {isStaffUser(user) ? (
              <NavLink
                to="/staff/dashboard"
                className="hidden items-center gap-1.5 rounded-[10px] border border-[#DDE4DF] px-2.5 py-1.5 text-[12.5px] font-medium text-[#3D4A44] hover:text-[#073D2D] lg:inline-flex"
              >
                <ArrowLeftRight className="size-3.5" aria-hidden />
                Staff console
              </NavLink>
            ) : null}
            <NavLink to="/profile" className="flex items-center gap-2 rounded-[12px] py-1 pl-1 pr-2 hover:bg-[#F3F6F4]">
              <span className="inline-flex size-9 items-center justify-center rounded-full bg-[#E8F3EE] text-[12px] font-semibold text-[#073D2D]">
                {initials}
              </span>
              <span className="hidden min-w-0 flex-col sm:flex">
                <span className="truncate text-[13px] font-semibold">{displayName}</span>
                <span className="truncate text-[11.5px] text-[#68736C]">{roleLabel}</span>
              </span>
            </NavLink>
            <button
              type="button"
              className="inline-flex size-9 items-center justify-center rounded-[10px] border border-[#DDE4DF] text-[#5C6B64] hover:text-[#073D2D]"
              aria-label="Sign out"
              onClick={signOut}
            >
              <LogOut className="size-4" />
            </button>
          </div>
        </div>
        <nav className="flex gap-1 overflow-x-auto border-t border-[#EEF2F0] px-2 py-1 md:hidden" aria-label="Mobile">
          {links.map((link) => (
            <NavLink key={link.to} to={link.to} className={borrowerNavClass} end={link.to === '/loans'}>
              {link.label}
              {link.showsUnread ? <UnreadBadge count={unread} /> : null}
            </NavLink>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-[1200px] overflow-x-clip px-4 py-6 sm:px-5 md:px-8 md:py-10">
        {children ?? <Outlet />}
      </main>
    </div>
  )
}

function UnreadBadge({ count }) {
  if (!count) return null
  return (
    <span
      className="rounded-full bg-[#0F6B4F] px-1.5 text-[11px] font-semibold text-white"
      aria-label={`${count} unread`}
    >
      {count > 99 ? '99+' : count}
    </span>
  )
}

function StaffSidebar({
  links,
  displayName,
  roleLabel,
  initials,
  profilePath = '/staff/profile',
  showBorrowerSwitch = false,
  onNavigate,
  onSignOut,
  mobile = false,
}) {
  return (
    <div
      className={`flex flex-col overflow-hidden bg-white ${
        mobile ? 'h-[calc(100svh-3.5rem)]' : 'h-svh'
      }`}
    >
      <div className="flex h-14 shrink-0 items-center gap-2.5 border-b border-[#E4E9E6] px-4">
        <NavLink to="/staff/dashboard" className="flex min-w-0 items-center gap-2.5" onClick={onNavigate}>
          <Mark className="size-9 shrink-0" />
          <div className="min-w-0">
            <p className="truncate text-[15px] font-semibold tracking-[-0.03em] text-[#073D2D]">{BRAND_NAME}</p>
            <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[#0F6B4F]">Operations</p>
          </div>
        </NavLink>
      </div>

      <nav className="min-h-0 flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Staff navigation">
        {links.map((link) => {
          const Icon = link.icon
          return (
            <NavLink
              key={link.to}
              to={link.to}
              className={staffNavClass}
              onClick={onNavigate}
              end={link.to === '/staff/dashboard'}
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className={`size-4 shrink-0 ${isActive ? 'text-[#0F6B4F]' : 'text-[#8A9690]'}`}
                    aria-hidden
                  />
                  <span>{link.label}</span>
                </>
              )}
            </NavLink>
          )
        })}
      </nav>

      <div className="shrink-0 border-t border-[#E4E9E6] p-3">
        {showBorrowerSwitch ? (
          <NavLink
            to="/loans"
            onClick={onNavigate}
            className="mb-2 flex items-center gap-2 rounded-[10px] px-3 py-2 text-[12.5px] font-medium text-[#4A5851] hover:bg-[#F3F6F4] hover:text-[#073D2D]"
          >
            <ArrowLeftRight className="size-3.5 text-[#0F6B4F]" aria-hidden />
            Switch to borrower
          </NavLink>
        ) : null}
        <div className="flex items-center gap-2 rounded-[12px] border border-[#E4E9E6] bg-[#F7F9F8] px-2 py-2">
          <NavLink
            to={profilePath}
            onClick={onNavigate}
            className="flex min-w-0 flex-1 items-center gap-2.5 rounded-[8px] px-1 hover:bg-white"
          >
            <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-[#E8F3EE] text-[11px] font-bold text-[#073D2D]">
              {initials}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-semibold text-[#111814]">{displayName}</span>
              <span className="block truncate text-[11px] text-[#68736C]">{roleLabel}</span>
            </span>
          </NavLink>
          <button
            type="button"
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-[10px] border border-[#E4E9E6] bg-white text-[#5C6B64] hover:text-[#073D2D]"
            aria-label="Sign out"
            title="Sign out"
            onClick={onSignOut}
          >
            <LogOut className="size-4" />
          </button>
        </div>
      </div>
    </div>
  )
}
