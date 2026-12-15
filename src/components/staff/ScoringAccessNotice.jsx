import { Link } from 'react-router-dom'
import { Notice, PageHeader } from '../portal/ui'

/** Shown instead of a silent redirect when the user can't use credit scoring. */
export default function ScoringAccessNotice({ loanId = null }) {
  return (
    <div>
      <PageHeader eyebrow="Credit" title="Credit scoring" />
      <Notice
        tone="neutral"
        title="You don't have access to credit scoring"
        action={
          <div className="flex flex-wrap gap-4 text-[13.5px] font-semibold">
            {loanId ? (
              <Link to={`/staff/applications/${loanId}`} className="text-[#0F6B4F]">
                Open this application
              </Link>
            ) : null}
            <Link to="/staff/dashboard" className="text-[#0F6B4F]">
              Back to dashboard
            </Link>
          </div>
        }
      >
        Scores appear in the Decision tab of an application when they are available to your role.
      </Notice>
    </div>
  )
}
