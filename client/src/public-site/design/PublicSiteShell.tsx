import { useState, type ReactNode } from "react";
import { Link } from "wouter";
import { ArrowUpRight, Menu, X } from "lucide-react";
import logoIcon from "@assets/glidepathway-logo-icon.png";
import "./public-site.css";

const calculatorLinks = [
  { label: "Retirement projection", href: "/retirement-savings-projection" },
  { label: "Safe withdrawal", href: "/safe-withdrawal" },
  { label: "Compound growth", href: "/compound-growth" },
  { label: "401(k) match", href: "/401k-match" },
  { label: "Savings goal", href: "/savings-goal" },
];

const companyLinks = [
  { label: "About", href: "/about" },
  { label: "Contact", href: "/contact" },
  { label: "Privacy", href: "/privacy" },
  { label: "Disclaimer", href: "/disclaimer" },
];

export interface PublicSiteShellProps {
  children: ReactNode;
  /** Current public path, used only to communicate the active location accessibly. */
  currentPath?: string;
}

function Brand() {
  return (
    <Link href="/" className="gp-brand" aria-label="GlidePathway home">
      <img src={logoIcon} alt="" />
      <span className="gp-brand-name">Glide<span>Pathway</span></span>
    </Link>
  );
}

export function PublicSiteShell({ children, currentPath = "/" }: PublicSiteShellProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const allLinks = [...calculatorLinks, ...companyLinks];
  const active = (href: string) => currentPath === href ? "page" as const : undefined;

  return (
    <div className="gp-public gp-shell">
      <div className="gp-container">
        <header className="gp-header">
          <Brand />
          <nav className="gp-nav" aria-label="Main navigation">
            <Link href="/retirement-savings-projection" className="gp-nav-link" aria-current={active("/retirement-savings-projection")}>Calculators</Link>
            <Link href="/about" className="gp-nav-link" aria-current={active("/about")}>Our approach</Link>
            <Link href="/contact" className="gp-nav-link" aria-current={active("/contact")}>Contact</Link>
          </nav>
          <Link href="/retirement-savings-projection" className="gp-header-cta">
            Explore calculators <ArrowUpRight size={15} aria-hidden="true" />
          </Link>
          <button
            type="button"
            className="gp-menu-toggle"
            aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={menuOpen}
            aria-controls="gp-mobile-navigation"
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
          </button>
        </header>
        {menuOpen && (
          <nav className="gp-mobile-nav" id="gp-mobile-navigation" aria-label="Mobile navigation">
            {allLinks.map((item) => (
              <Link key={item.href} href={item.href} aria-current={active(item.href)} onClick={() => setMenuOpen(false)}>
                {item.label}
              </Link>
            ))}
          </nav>
        )}
      </div>

      <main>{children}</main>

      <footer className="gp-footer">
        <div className="gp-container">
          <div className="gp-footer-main">
            <div>
              <Brand />
              <p className="gp-footer-note">A clearer starting point for the money decisions ahead. Thoughtful estimates, without the noise.</p>
            </div>
            <nav className="gp-footer-links" aria-label="Footer navigation">
              {calculatorLinks.map((item) => <Link key={item.href} href={item.href}>{item.label}</Link>)}
              {companyLinks.map((item) => <Link key={item.href} href={item.href}>{item.label}</Link>)}
            </nav>
          </div>
          <div className="gp-footer-bottom">
            <p>© {new Date().getFullYear()} GlidePathway. For educational purposes only.</p>
            <p>Estimates are illustrations, not a promise of future results or individualized financial advice.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default PublicSiteShell;
