import { documentLabel } from '../../utils/documentLabels'

export default function PreApplicationDocuments({ types, t }) {
  if (!Array.isArray(types)) return null
  return (
    <section className="mt-4 rounded-xl bg-[#F7F9F8] p-4 text-left text-sm">
      <h3 className="font-semibold">{t ? t('getStarted.prepareDocuments') : 'Documents to prepare'}</h3>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        {types.map(type => <li key={type}>{documentLabel(type)}</li>)}
      </ul>
      <p className="mt-2 text-[#5C6B64]">
        {t ? t('getStarted.laterDocuments') : 'Collateral and guarantor documents may be added later. They are excluded from this list.'}
      </p>
    </section>
  )
}
