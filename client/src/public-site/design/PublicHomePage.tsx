import { ArrowRight, ArrowUpRight, BadgeCheck, Compass, ShieldCheck, Sprout, Target, TrendingUp } from "lucide-react";
import { Link } from "wouter";

const calculators = [
  {
    number: "01",
    icon: TrendingUp,
    title: "Retirement savings projection",
    description: "See how today’s savings and regular contributions may grow over time.",
    href: "/retirement-savings-projection",
  },
  {
    number: "02",
    icon: Compass,
    title: "Safe withdrawal",
    description: "Explore what a steady retirement income could look like from your savings.",
    href: "/safe-withdrawal",
  },
  {
    number: "03",
    icon: Sprout,
    title: "Compound growth",
    description: "Make time and consistent investing easier to picture, one year at a time.",
    href: "/compound-growth",
  },
  {
    number: "04",
    icon: BadgeCheck,
    title: "401(k) match",
    description: "Understand the value of an employer match as part of your savings plan.",
    href: "/401k-match",
  },
  {
    number: "05",
    icon: Target,
    title: "Savings goal",
    description: "Turn a future target into a contribution pace you can consider today.",
    href: "/savings-goal",
  },
];

export function PublicHomePage() {
  return (
    <>
      <section className="gp-container gp-home-hero" aria-labelledby="gp-home-title">
        <div className="gp-hero-copy">
          <div className="gp-eyebrow">Free tools for your next money question</div>
          <h1 id="gp-home-title">Free retirement and money calculators.</h1>
          <p className="gp-hero-lede">
            Explore retirement savings, withdrawals, compound growth, 401(k) matching, and savings goals with clear assumptions and private, no-login estimates.
          </p>
          <div className="gp-hero-actions">
            <Link href="/retirement-savings-projection" className="gp-button">
              Browse the calculators <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link href="/about" className="gp-text-link">
              How we think about it <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
          </div>
          <div className="gp-hero-note">
            <ShieldCheck size={15} aria-hidden="true" />
            Private by design. No account needed to explore.
          </div>
        </div>

        <div className="gp-visual" aria-label="Illustration of a growing savings pathway over time">
          <span className="gp-orbit-label one">Small steps add up</span>
          <span className="gp-orbit-label two">Your pace, your plan</span>
          <span className="gp-orbit-label three">Room to adjust</span>
          <div className="gp-path-card">
            <div className="gp-path-card-top">
              <div>
                <div className="gp-card-kicker">A possible path</div>
                <div className="gp-card-title">Steady progress, over time</div>
              </div>
              <span className="gp-card-mark"><TrendingUp size={17} aria-hidden="true" /></span>
            </div>
            <svg className="gp-chart" viewBox="0 0 340 168" role="img" aria-labelledby="gp-chart-title gp-chart-description">
              <title id="gp-chart-title">Illustrative savings growth curve</title>
              <desc id="gp-chart-description">A smooth upward line showing how savings could build over time. This is an illustration, not a projection.</desc>
              <defs>
                <linearGradient id="gp-chart-fill" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="#8eaa9b" stopOpacity=".35" />
                  <stop offset="100%" stopColor="#8eaa9b" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path className="gp-chart-grid" d="M8 30H332 M8 75H332 M8 120H332 M8 155H332" />
              <path className="gp-chart-area" d="M8 145 C52 140 58 132 90 128 S133 113 158 108 S200 94 223 80 S261 68 278 52 S312 33 332 20 L332 155 L8 155Z" />
              <path className="gp-chart-line" d="M8 145 C52 140 58 132 90 128 S133 113 158 108 S200 94 223 80 S261 68 278 52 S312 33 332 20" />
              <circle className="gp-chart-dot" cx="278" cy="52" r="6" />
            </svg>
            <div className="gp-chart-labels"><span>Start</span><span>Along the way</span><span>Later</span></div>
            <div className="gp-chart-caption">
              <span>Illustrative only — your results will vary</span>
              <strong>One step at a time</strong>
            </div>
          </div>
        </div>
      </section>

      <section className="gp-trust-strip" aria-label="What to expect">
        <div className="gp-container gp-trust-inner">
          <span className="gp-trust-intro">Built for clarity</span>
          <span className="gp-trust-item"><ShieldCheck size={16} aria-hidden="true" /> No sign-up to get started</span>
          <span className="gp-trust-item"><TrendingUp size={16} aria-hidden="true" /> Assumptions you can see</span>
          <span className="gp-trust-item"><Compass size={16} aria-hidden="true" /> A starting point, not a verdict</span>
        </div>
      </section>

      <section className="gp-container gp-section" aria-labelledby="gp-tools-title">
        <div className="gp-section-heading">
          <div className="gp-eyebrow">Five free calculators</div>
          <h2 id="gp-tools-title">A few useful ways to look ahead.</h2>
          <p>Start with what’s on your mind. Each tool focuses on one question, so the details stay understandable.</p>
        </div>
        <div className="gp-tools-grid">
          {calculators.map(({ number, icon: Icon, title, description, href }) => (
            <Link href={href} className="gp-tool-card" key={href}>
              <div className="gp-tool-top">
                <span className="gp-tool-icon"><Icon size={20} aria-hidden="true" /></span>
                <span className="gp-tool-number">{number} / 05</span>
              </div>
              <h3>{title}</h3>
              <p>{description}</p>
              <span className="gp-tool-arrow" aria-hidden="true"><ArrowUpRight size={18} /></span>
            </Link>
          ))}
        </div>
      </section>

      <div className="gp-container">
        <div className="gp-home-ad-placeholder" aria-label="Reserved for future advertising">
          Future ad placement · no ad code is loaded
        </div>
      </div>

      <section className="gp-quote-band">
        <div className="gp-container gp-quote-inner">
          <div className="gp-quote-label">A note on the numbers</div>
          <blockquote>“An estimate isn’t a promise. It’s a way to ask a <em>better next question.</em>”</blockquote>
        </div>
      </section>

      <section className="gp-container gp-section gp-how" aria-labelledby="gp-how-title">
        <div className="gp-section-heading">
          <div className="gp-eyebrow">Made to be useful</div>
          <h2 id="gp-how-title">Explore without pressure.</h2>
          <p>Use a result as a conversation starter with yourself, your family, or a trusted professional.</p>
          <Link href="/about" className="gp-text-link">Our approach <ArrowRight size={15} aria-hidden="true" /></Link>
        </div>
        <div className="gp-steps">
          <article className="gp-step">
            <span className="gp-step-index">01</span>
            <div><h3>Bring the question you have</h3><p>Choose a calculator that matches the decision or curiosity on your mind. No need to have every detail figured out.</p></div>
          </article>
          <article className="gp-step">
            <span className="gp-step-index">02</span>
            <div><h3>Try a few reasonable assumptions</h3><p>Change the inputs and compare scenarios. The goal is to understand what moves the estimate, not to find one perfect number.</p></div>
          </article>
          <article className="gp-step">
            <span className="gp-step-index">03</span>
            <div><h3>Take the insight at your pace</h3><p>Use what you learn as a helpful first look. Real outcomes depend on changing markets, personal circumstances, and choices over time.</p></div>
          </article>
        </div>
      </section>

      <section className="gp-home-about">
        <div className="gp-container gp-home-about-inner">
          <div>
            <div className="gp-eyebrow">What is GlidePathway?</div>
            <h2>Start with a question. Build a wider view when you’re ready.</h2>
          </div>
          <div className="gp-home-about-copy">
            <p>
              GlidePathway pairs free, browser-based money calculators with a separate signed-in personal
              finance app. Try a projection without creating an account, then use the app to track your net
              worth and model your retirement glidepath.
            </p>
            <Link href="/about" className="gp-text-link">Meet the editorial team <ArrowRight size={15} aria-hidden="true" /></Link>
          </div>
        </div>
      </section>

      <section className="gp-final-cta">
        <div className="gp-container gp-final-inner">
          <div>
            <h2>Track your net worth and<br /><em>model your glidepath.</em></h2>
            <p className="gp-final-copy">Use the existing GlidePathway app for a broader view of your assets, debts, and retirement plan.</p>
          </div>
          <Link href="/login" className="gp-button">Open the app <ArrowRight size={16} aria-hidden="true" /></Link>
        </div>
      </section>
    </>
  );
}

export default PublicHomePage;
