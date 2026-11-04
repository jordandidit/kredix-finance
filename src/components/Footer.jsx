import Container from './Container'
import Logo from './Logo'
import { company, footerLinks, legalLinks, socialLinks } from '../data/navigation'

export default function Footer() {
  return (
    <footer className="bg-[#06241B] text-white">
      <Container className="pt-16 pb-8 md:pt-20 md:pb-10">
        <div className="grid gap-12 md:grid-cols-2 lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-6">
            <Logo inverted />
            <p className="mt-6 max-w-[360px] text-[15px] leading-[1.65] text-white/60">
              {company.description}
            </p>
            <a
              href={`mailto:${company.email}`}
              className="mt-6 inline-block text-[15px] font-medium text-white transition-colors hover:text-bright"
            >
              {company.email}
            </a>
          </div>

          <div className="lg:col-span-3">
            <p className="text-[12.5px] font-medium uppercase tracking-[0.1em] text-white/45">
              Quick Links
            </p>
            <ul className="mt-5 space-y-3">
              {footerLinks.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    className="text-[15px] text-white/80 transition-colors hover:text-white"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-3">
            <p className="text-[12.5px] font-medium uppercase tracking-[0.1em] text-white/45">
              Social
            </p>
            <ul className="mt-5 space-y-3">
              {socialLinks.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    className="text-[15px] text-white/80 transition-colors hover:text-white"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-14 border-t border-white/10 pt-7 md:mt-16">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <p className="text-[13.5px] text-white/50">
              © {company.year} {company.name}. All rights reserved.
            </p>
            <ul className="flex flex-wrap gap-6">
              {legalLinks.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    className="text-[13.5px] text-white/50 transition-colors hover:text-white"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
          <p className="mt-5 max-w-[720px] text-[12.5px] leading-relaxed text-white/35">
            Financing is subject to assessment, applicable terms and approval. Figures shown in
            interface illustrations and calculators are examples only and do not represent
            offers or official Kredix finance terms.
          </p>
        </div>
      </Container>
    </footer>
  )
}
