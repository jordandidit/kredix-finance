import { useState } from 'react'
import { Field, SecondaryButton, inputClass } from '../../portal/ui'

const proofs = {
  LAND_TITLE: 'Land / property title',
  VEHICLE_REGISTRATION: 'Vehicle registration (log book)',
  PURCHASE_INVOICE: 'Purchase invoice or receipt',
  SALE_AGREEMENT: 'Sale or transfer agreement',
  OTHER: 'Other',
}

function choices(labels) {
  return Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)
}

export function OwnershipLink({ doc, collateral = [], canPatch, busy, onLink }) {
  const [item, setItem] = useState(doc.collateralId || '')
  const [proof, setProof] = useState(doc.ownershipProofType || '')
  const items = (collateral || []).filter(row => row.id)
  const linked = items.find(row => row.id === doc.collateralId)
  const editable = canPatch && doc.status !== 'REJECTED'
  if (!doc.collateralId && (!editable || !items.length)) return null
  return (
    <div className="w-full space-y-2 rounded-xl bg-[#F5F8F6] p-3 text-sm">
      {doc.collateralId && <p>Linked to {linked?.description || doc.collateralId} · {proofs[doc.ownershipProofType]}</p>}
      {editable && <div className="flex flex-wrap items-end gap-2">
        <Field label="Proves ownership of">
          <select className={inputClass} value={item} onChange={event => setItem(event.target.value)}>
            <option value="">Select collateral</option>
            {items.map(row => <option key={row.id} value={row.id}>{row.description || row.id}</option>)}
          </select>
        </Field>
        <Field label="Proof type">
          <select className={inputClass} value={proof} onChange={event => setProof(event.target.value)}>
            <option value="">Select proof</option>{choices(proofs)}
          </select>
        </Field>
        <SecondaryButton disabled={Boolean(busy) || !items.some(row => row.id === item) || !proof ||
          (item === doc.collateralId && proof === doc.ownershipProofType)}
          onClick={() => onLink(doc.id, { collateralId: item, proofType: proof })}>
          {doc.collateralId ? 'Replace link' : 'Link document'}
        </SecondaryButton>
        {doc.collateralId && <SecondaryButton disabled={Boolean(busy)} onClick={() => onLink(doc.id, null)}>Remove link</SecondaryButton>}
      </div>}
      <p className="text-xs">S5_03 · Linking leaves document verification and ownership assessment unchanged.</p>
    </div>
  )
}
