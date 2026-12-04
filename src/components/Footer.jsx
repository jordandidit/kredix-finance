import Container from './Container'
import Logo from './Logo'
import { company, footerLinks } from '../data/navigation'

export default function Footer() {
  return (
    <footer className="bg-[#06241B] text-white">
      <Container className="pt-12 pb-8 md:pt-20 md:pb-10">
        <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-9">
            <Logo inverted />
            <p className="mt-4 max-w-[360px] text-[15px] leading-[1.65] text-white/60">
              {company.description}
            </p>
            <a
              href={`mailto:${company.email}`}
              className="mt-2 inline-flex min-h-11 items-center text-[15px] font-medium text-white transition-colors hover:text-bright"
            >
              {company.email}
            </a>
            <p className="mt-1 text-[15px] text-white/60">{company.address}</p>
          </div>

          <div className="lg:col-span-3">
            <p className="text-[12.5px] font-medium uppercase tracking-[0.1em] text-white/60">
              Quick Links
            </p>
            <ul className="mt-3 columns-2 gap-x-6 lg:columns-1">
              {footerLinks.map((link) => (
                <li className="break-inside-avoid" key={link.label}>
                  <a
                    href={link.href}
                    className="inline-flex min-h-11 items-center text-[15px] text-white/80 lg:min-h-9 transition-colors hover:text-white"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

        </div>

        <div className="mt-8 border-t border-white/10 pt-7 md:mt-16">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <p className="text-[13.5px] text-white/60">
              © {company.year} {company.legalName}. All rights reserved.
            </p>
          </div>
          <p className="mt-5 max-w-[720px] text-[12.5px] leading-relaxed text-white/60">
            Financing is subject to assessment, applicable terms and approval. Screens
            shown on this page are illustrations of the product.
          </p>
        </div>
      </Container>
    </footer>
  )
}
