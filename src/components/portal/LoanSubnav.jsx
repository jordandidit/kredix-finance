import { NavLink, useParams } from 'react-router-dom'

const links = [
  { suffix: '', label: 'Overview', end: true },
  { suffix: '/documents', label: 'Documents' },
  { suffix: '/agreement', label: 'Offer' },
  { suffix: '/repayments', label: 'Schedule' },
]

export default function LoanSubnav() {
  const { loanId } = useParams()
  const base = `/loans/${loanId}`

  return (
    <nav className="mb-6 flex flex-wrap gap-1" aria-label="Loan">
      {links.map((link) => (
        <NavLink
          key={link.label}
          to={`${base}${link.suffix}`}
          end={link.end}
          className={({ isActive }) =>
            `rounded-full px-3 py-2 text-[13.5px] font-medium ${
              isActive ? 'bg-[#073D2D] text-white' : 'border border-[#E4E9E6] bg-white text-[#3D4A44]'
            }`
          }
        >
          {link.label}
        </NavLink>
      ))}
    </nav>
  )
}
