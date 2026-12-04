/** Product list matches backend KredixLoanProductType (offered catalogue). */
export const services = [
  {
    id: 'mortgage-finance',
    title: 'Mortgage finance',
    example: 'You want to buy a plot or a house.',
    description: 'Property financing to help you buy, build or invest in real estate.',
    href: '/apply?product=mortgageFinance',
    facts: [
      { label: 'Used for', value: 'Property' },
      { label: 'Secured by', value: 'Agreed during assessment' },
    ],
  },
  {
    id: 'asset-finance',
    title: 'Asset Finance',
    example: 'You need a truck for deliveries but cannot pay the full price at once.',
    description: 'Finance a vehicle, equipment or another asset your work depends on.',
    href: '/apply?product=assetFinance',
    facts: [
      { label: 'Used for', value: 'Vehicles and equipment' },
      { label: 'Document to prepare', value: 'Supplier quotation' },
    ],
  },
  {
    id: 'finance-lease',
    title: 'Finance Lease',
    example: 'You need a tractor to start work, but do not want to buy it first.',
    description: 'Lease a vehicle or equipment for your work. What happens at the end is set out in your agreement.',
    href: '/apply?product=financeLease',
    facts: [
      { label: 'Used for', value: 'Vehicles and equipment' },
      { label: 'Document to prepare', value: 'Supplier quotation' },
    ],
  },
  {
    id: 'factoring',
    title: 'Factoring',
    example: 'You delivered an order, but your customer has not paid the invoice yet.',
    description: 'Turn unpaid invoices into working capital.',
    href: '/apply?product=factoring',
    facts: [
      { label: 'Used for', value: 'Working capital' },
      { label: 'Document to prepare', value: 'Business papers' },
    ],
  },
  {
    id: 'pawnshop',
    title: 'Pawnshop',
    example: 'You need cash for a short time and own a valuable item, such as a watch.',
    description: 'Short-term financing secured against an item you own.',
    href: '/apply?product=pawnshop',
    facts: [
      { label: 'Length', value: 'Short-term' },
      { label: 'Secured by', value: 'Your valuable item' },
    ],
  },
  {
    id: 'money-lending',
    title: 'Money Lending',
    example: 'You have a personal expense to pay now and an income to repay it from.',
    description: 'Short-term financing for personal needs.',
    href: '/apply?product=moneyLending',
    facts: [
      { label: 'Length', value: 'Short-term' },
      { label: 'Document to prepare', value: 'Proof of income' },
    ],
  },
]

export const steps = [
  {
    number: '01',
    title: 'Choose your solution',
    description:
      'Money Lending, Mortgage finance, Asset Finance, Finance Lease, Factoring or Pawnshop — pick what fits your goal.',
  },
  {
    number: '02',
    title: 'Tell us what you need',
    description: 'Share the basics: amount, purpose and the details required for assessment.',
  },
  {
    number: '03',
    title: 'We review your application',
    description: 'Our team reviews your application and walks you through your options.',
  },
  {
    number: '04',
    title: 'Move forward',
    description: 'Once approved and agreements are completed, your financing can be processed.',
  },
]

/** Documents most applicants need. */
export const documentsToPrepare = [
  'National ID or passport',
  'Proof of income',
  'Bank or mobile money statements',
  'Proof of residence',
  'Passport photo',
]
