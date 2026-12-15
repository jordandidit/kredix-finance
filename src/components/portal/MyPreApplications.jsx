import { matchPreAppToApplication } from '../../utils/preAppMatch'
import { useAuth } from '../../auth/AuthContext'
import { useEffect, useState } from 'react'
import { listMyPreApplications } from '../../services/preApplicationService'
import { productLabel } from '../../utils/displayLabels'
import { formatDate, formatMoney } from '../../utils/money'
import { Alert, Card } from './ui'

/** What the borrower sent before they had an account, with the messages Kredix sent back. Hidden when there is none. */
export default function MyPreApplications({ loans = [] }) {
  const { user } = useAuth()
  const userId = user?.id || user?.userId
  const [items, setItems] = useState([])
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let cancelled = false
    listMyPreApplications()
      .then((result) => {
        if (!cancelled) setItems(Array.isArray(result) ? result : [])
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [])

  if (failed) {
    return (
      <div className="mt-6">
        <Alert tone="warning">We could not load the requests you sent before signing up. Refresh to try again.</Alert>
      </div>
    )
  }
  const ownLoans = loans.map(loan => ({ userId, ...loan }))
  const remaining = items.filter(item => !matchPreAppToApplication({ userId, ...item }, ownLoans))
  if (!remaining.length) return null

  return (
    <section className="mt-8">
      <h2 className="text-[17px] font-semibold text-[#073D2D]">Sent before you signed up</h2>
      <div className="mt-3 grid gap-3">
        {remaining.map((item) => (
          <Card key={item.id}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-[12.5px] text-[#68736C]">{item.reference}</p>
                <p className="mt-1 font-semibold">
                  {productLabel(item.productType)} · {formatMoney(item.requestedAmount)}
                </p>
              </div>
              <p className="text-[12.5px] text-[#68736C]">
                {item.status === 'CLOSED' ? 'Closed' : 'Kredix will contact you'} · {formatDate(item.createdAt)}
              </p>
            </div>
            {(item.followUps || []).map((followUp) => (
              <div key={followUp.id} className="mt-3 rounded-[12px] bg-[#F7F9F8] p-3 text-[13.5px]">
                <p className="text-[12px] text-[#68736C]">Message from Kredix · {formatDate(followUp.createdAt)}</p>
                <p className="mt-1 whitespace-pre-line break-words">{followUp.message}</p>
                {followUp.requestedItems?.length ? (
                  <ul className="mt-1 list-disc pl-5">
                    {followUp.requestedItems.map((text) => (
                      <li key={text}>{text}</li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ))}
          </Card>
        ))}
      </div>
    </section>
  )
}
