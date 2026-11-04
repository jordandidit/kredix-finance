/**
 * Showcase figures are illustrative demo values for the product UI panel.
 * Rates are example rates used only to compute an indicative repayment figure.
 * Product list matches backend KredixLoanProductType (offered catalogue).
 */
export const services = [
  {
    id: 'money-lending',
    number: '01',
    title: 'Money Lending',
    description:
      'Fast, responsible short-term financing for personal needs and working capital.',
    points: ['Simple application', 'Flexible loan amounts', 'Clear repayment schedules'],
    href: '#financing',
    showcase: {
      heading: 'Money Lending',
      pill: 'Lending',
      visual: 'personal',
      rows: [
        { label: 'Requested Amount', value: 'RWF 3,000,000' },
        { label: 'Purpose', value: 'Working capital' },
        { label: 'Term', value: '12 Months' },
        { label: 'Eligibility', value: 'Pre-checked' },
      ],
      estimate: { label: 'Estimated Repayment', principal: 3_000_000, months: 12, annualRate: 0.2 },
    },
  },
  {
    id: 'mortgage-finance',
    number: '02',
    title: 'Mortgage finance',
    description:
      'Property financing to help you buy, build or invest in real estate.',
    points: ['Home purchase and construction', 'Property investment', 'Terms shaped around your income'],
    href: '#financing',
    showcase: {
      heading: 'Mortgage finance',
      pill: 'Property',
      visual: 'home',
      rows: [
        { label: 'Property Value', value: 'RWF 45,000,000' },
        { label: 'Financing Amount', value: 'RWF 30,000,000' },
        { label: 'Term', value: '15 Years' },
        { label: 'Repayment', value: 'Monthly' },
      ],
      estimate: { label: 'Estimated Monthly Payment', principal: 30_000_000, months: 180, annualRate: 0.16 },
    },
  },
  {
    id: 'asset-finance',
    number: '03',
    title: 'Asset Finance',
    description:
      'Finance vehicles, equipment and other productive assets while protecting cash flow.',
    points: ['Vehicle and equipment finance', 'Business asset funding', 'Structured repayment options'],
    href: '#financing',
    showcase: {
      heading: 'Asset Finance',
      pill: 'Vehicle / Equipment',
      visual: 'asset',
      rows: [
        { label: 'Asset Value', value: 'RWF 18,000,000' },
        { label: 'Deposit', value: 'RWF 3,600,000' },
        { label: 'Term', value: '48 Months' },
        { label: 'Financing Amount', value: 'RWF 14,400,000' },
      ],
      estimate: { label: 'Estimated Monthly Payment', principal: 14_400_000, months: 48, annualRate: 0.18 },
    },
  },
  {
    id: 'finance-lease',
    number: '04',
    title: 'Finance Lease',
    description:
      'Lease productive assets with ownership options that suit how your business grows.',
    points: ['Equipment and vehicle leasing', 'Preserve working capital', 'Clear end-of-term options'],
    href: '#financing',
    showcase: {
      heading: 'Finance Lease',
      pill: 'Leasing',
      visual: 'asset',
      rows: [
        { label: 'Asset Value', value: 'RWF 12,000,000' },
        { label: 'Lease Term', value: '36 Months' },
        { label: 'Monthly Lease', value: 'Illustrative' },
        { label: 'End option', value: 'Purchase / return' },
      ],
      estimate: { label: 'Estimated Monthly Payment', principal: 12_000_000, months: 36, annualRate: 0.17 },
    },
  },
  {
    id: 'factoring',
    number: '05',
    title: 'Factoring',
    description:
      'Turn outstanding invoices into working capital so cash flow keeps pace with sales.',
    points: ['Invoice-backed funding', 'Faster access to cash', 'Support for growing trade'],
    href: '#financing',
    showcase: {
      heading: 'Factoring',
      pill: 'Trade finance',
      visual: 'personal',
      rows: [
        { label: 'Invoice book', value: 'RWF 8,000,000' },
        { label: 'Advance', value: 'Up to agreed %' },
        { label: 'Turnaround', value: 'After assessment' },
        { label: 'Use of funds', value: 'Working capital' },
      ],
      estimate: { label: 'Estimated facility size', principal: 8_000_000, months: 6, annualRate: 0.2 },
    },
  },
  {
    id: 'pawnshop',
    number: '06',
    title: 'Pawnshop',
    description:
      'Short-term financing secured against valuables, with transparent terms and clear timelines.',
    points: ['Asset-backed short-term loans', 'Fast assessment', 'Clear redemption terms'],
    href: '#financing',
    showcase: {
      heading: 'Pawnshop',
      pill: 'Secured lending',
      visual: 'personal',
      rows: [
        { label: 'Loan amount', value: 'RWF 500,000' },
        { label: 'Security', value: 'Valuable item' },
        { label: 'Term', value: 'Short-term' },
        { label: 'Assessment', value: 'On appraisal' },
      ],
      estimate: { label: 'Estimated Repayment', principal: 500_000, months: 3, annualRate: 0.24 },
    },
  },
]

export const financingOptions = [
  {
    id: 'money-lending',
    title: 'Money Lending',
    forLabel: 'Short-term personal or business needs',
    features: [
      'Simple application',
      'Flexible loan amounts',
      'Clear repayment schedules',
      'Personal support',
    ],
    cta: 'Explore Money Lending',
    href: '/apply',
    popular: true,
  },
  {
    id: 'mortgage-finance',
    title: 'Mortgage finance',
    forLabel: 'Property ownership and development',
    features: [
      'Home purchase financing',
      'Property investment',
      'Construction financing',
      'Flexible repayment structures',
    ],
    cta: 'Explore Mortgage finance',
    href: '/apply',
    popular: false,
  },
  {
    id: 'asset-finance',
    title: 'Asset Finance',
    forLabel: 'Vehicles, equipment and business assets',
    features: [
      'Vehicle financing',
      'Equipment financing',
      'Business asset funding',
      'Structured repayment options',
    ],
    cta: 'Explore Asset Finance',
    href: '/apply',
    popular: false,
  },
  {
    id: 'finance-lease',
    title: 'Finance Lease',
    forLabel: 'Lease assets while preserving cash',
    features: [
      'Equipment and vehicle leasing',
      'Preserve working capital',
      'Clear end-of-term options',
      'Business-focused structures',
    ],
    cta: 'Explore Finance Lease',
    href: '/apply',
    popular: false,
  },
  {
    id: 'factoring',
    title: 'Factoring',
    forLabel: 'Invoice-backed working capital',
    features: [
      'Invoice financing',
      'Faster access to cash',
      'Support for growing trade',
      'Assessment-based advances',
    ],
    cta: 'Explore Factoring',
    href: '/apply',
    popular: false,
  },
  {
    id: 'pawnshop',
    title: 'Pawnshop',
    forLabel: 'Short-term loans against valuables',
    features: [
      'Asset-backed short-term loans',
      'Fast appraisal',
      'Transparent redemption terms',
      'Clear timelines',
    ],
    cta: 'Explore Pawnshop',
    href: '/apply',
    popular: false,
  },
]

export const whyFeatures = [
  {
    title: 'Flexible financing',
    description:
      'Choose financing structures designed around your income, goals and repayment capacity.',
  },
  {
    title: 'Transparent terms',
    description:
      'Understand your repayments, fees and financing terms before you commit.',
  },
  {
    title: 'Human support',
    description:
      'Talk to real people who can help you understand your options and application.',
  },
]

export const benefits = [
  {
    id: 'home',
    label: 'Home / Property',
    title: "Build or own the home you've been planning for.",
    image:
      'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=900&q=80',
    alt: 'Modern home exterior with warm evening light',
  },
  {
    id: 'business',
    label: 'Business',
    title: 'Give your business room to grow.',
    image:
      'https://images.unsplash.com/photo-1573496130141-209d200cebd8?auto=format&fit=crop&w=900&q=80',
    alt: 'Two confident businesswomen standing in a modern office',
  },
  {
    id: 'mobility',
    label: 'Mobility',
    title: 'Finance the assets that move you forward.',
    image:
      'https://images.unsplash.com/photo-1449965408869-eaa3f722e40d?auto=format&fit=crop&w=900&q=80',
    alt: 'Driver at the wheel of a car at dusk, representing mobility financing',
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

export const whyBento = [
  {
    id: 'transparent',
    eyebrow: 'Transparent financing',
    title: 'Clear from the start.',
    description:
      'Clear terms, understandable repayment structures and straightforward communication.',
  },
  {
    id: 'flexible',
    title: 'Flexible by design.',
    description: 'Financing structures shaped around your income, goals and repayment capacity.',
  },
  {
    id: 'human',
    title: 'Digital when you want it. Human when you need it.',
    description: 'Apply and track online, or talk to a Kredix finance advisor whenever you prefer.',
  },
  {
    id: 'next',
    title: 'Built for your next move.',
    description: 'One partner across the moments that matter.',
    tags: ['Lending', 'Mortgage', 'Assets'],
  },
]

export const supportCards = [
  {
    id: 'guidance',
    title: 'Personal guidance',
    description: 'Speak directly with a Kredix finance advisor about your financing needs.',
    visual: 'chat',
    span: 'lg:col-span-7',
  },
  {
    id: 'application',
    title: 'Application support',
    description: 'Get help preparing and completing your financing application.',
    visual: 'checklist',
    span: 'lg:col-span-5',
  },
  {
    id: 'profiles',
    title: 'Secure customer profiles',
    description: 'Keep your financing information and applications organized.',
    visual: 'photo',
    span: 'lg:col-span-5',
  },
  {
    id: 'insights',
    title: 'Clear financial insights',
    description:
      'View estimates, repayment information and financing activity in one place.',
    visual: 'insights',
    span: 'lg:col-span-7',
  },
]

export const partners = ['KREDIX FINANCE', 'BUSINESS', 'HOME', 'MOBILITY', 'ENTERPRISE', 'PROPERTY']
