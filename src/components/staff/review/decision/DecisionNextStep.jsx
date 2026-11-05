import { Link } from 'react-router-dom'
import { Alert, PrimaryButton, SecondaryButton } from '../../../portal/ui'

export default function DecisionNextStep({
  tone = 'success',
  title,
  body,
  queueHref = '/staff/applications?status=PENDING',
  secondaryHref = null,
  secondaryLabel = null,
}) {
  return (
    <Alert tone={tone}>
      <p className="font-semibold">{title}</p>
      {body ? <p className="mt-1">{body}</p> : null}
      <div className="mt-3 flex flex-wrap gap-2">
        <Link to={queueHref}>
          <PrimaryButton type="button">Back to applications</PrimaryButton>
        </Link>
        {secondaryHref && secondaryLabel ? (
          <Link to={secondaryHref}>
            <SecondaryButton type="button">{secondaryLabel}</SecondaryButton>
          </Link>
        ) : null}
      </div>
    </Alert>
  )
}
