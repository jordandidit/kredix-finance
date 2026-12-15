import { Link } from 'react-router-dom'
import { Notice, PageHeader } from '../portal/ui'

/** Shown instead of a silent redirect when the user can't use credit scoring. */
export default function ScoringAccessNotice({ loanId = null }) {
  return (
    <div>
      <PageHeader eyebrow="Credit" title="Credit scoring" />
      <Notice
        tone="neutral"
        title="Officer scoring tools require appraisal access"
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
        Loan reviewers can read the advisory score on the application.
      </Notice>
    </div>
  )
}
