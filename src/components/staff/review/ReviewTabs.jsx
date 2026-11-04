const tabClass = (active) =>
  [
    'whitespace-nowrap border-b-2 px-3 py-2.5 text-[13.5px] font-medium transition-colors',
    active
      ? 'border-[#0F6B4F] text-[#073D2D]'
      : 'border-transparent text-[#5C6B64] hover:border-[#DCE5E0] hover:text-[#073D2D]',
  ].join(' ')

export default function ReviewTabs({ tabs, activeId, onChange }) {
  return (
    <div className="border-b border-[#E4E9E6]" role="tablist" aria-label="Application review sections">
      <div className="-mb-px flex gap-1 overflow-x-auto">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeId === tab.id}
            className={tabClass(activeId === tab.id)}
            onClick={() => onChange(tab.id)}
          >
            {tab.label}
            {tab.badge ? (
              <span className="ml-1.5 inline-flex min-w-[1.25rem] items-center justify-center rounded-full bg-[#E8F3EE] px-1.5 text-[11px] font-semibold text-[#0F6B4F]">
                {tab.badge}
              </span>
            ) : null}
          </button>
        ))}
      </div>
    </div>
  )
}
