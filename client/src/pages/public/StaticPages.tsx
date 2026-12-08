import type { ReactNode } from "react";
import { Link } from "wouter";
import { ArrowRight } from "lucide-react";
import { PublicSiteShell } from "@/public-site/design";
import { SEOHead } from "@/public-site/SEOHead";
import "./static-pages.css";

function PublicInfoPage({
  path,
  eyebrow,
  title,
  intro,
  children,
}: {
  path: string;
  eyebrow: string;
  title: string;
  intro: string;
  children: ReactNode;
}) {
  return (
    <PublicSiteShell currentPath={path}>
      <SEOHead path={path} />
      <article className="gp-container gp-info-page">
        <header className="gp-info-header">
          <span className="gp-eyebrow">{eyebrow}</span>
          <h1>{title}</h1>
          <p>{intro}</p>
        </header>
        <div className="gp-info-content">{children}</div>
      </article>
    </PublicSiteShell>
  );
}

export function AboutPage() {
  return (
    <PublicInfoPage
      path="/about"
      eyebrow="About GlidePathway"
      title="A clearer place to start."
      intro="GlidePathway makes the first steps in money and retirement planning easier to see, without pretending that one estimate can decide your future."
    >
      <section>
        <h2>What is GlidePathway?</h2>
        <p>
          GlidePathway brings together free, browser-based retirement and money calculators with a separate,
          signed-in planning app. The public tools help you explore one question at a time: how savings might
          grow, how withdrawals affect a balance, how an employer match could add up, or what pace might help
          you reach a savings target. The signed-in app is designed for people who want to track their net
          worth and model a broader retirement glidepath.
        </p>
        <p>
          The calculators show their assumptions and formulas so you can adjust them and understand why a
          result changes. They are intentionally simple models, not forecasts, account integrations, or
          personalized recommendations. Your calculator entries stay in the current page session and are not
          sent to GlidePathway or saved by these tools.
        </p>
        <Link href="/login" className="gp-inline-cta">
          Track your net worth and model your glidepath <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </section>
      <section>
        <h2>Editorial team</h2>
        <p>
          The <strong>GlidePathway Editorial Team</strong> maintains the educational explanations, checks that
          calculator formulas are described plainly, and links readers to official sources when a topic
          depends on current government guidance. This is a team identity, not a representation of an
          individual financial professional. GlidePathway does not claim that its calculators have been
          reviewed or endorsed by a government agency.
        </p>
        <p>
          We aim to make uncertainty visible. Inputs are labeled as assumptions, and the output is presented
          as an illustration. When a legal contribution limit is not verified for the applicable year, the
          calculator does not invent or prefill that amount.
        </p>
      </section>
    </PublicInfoPage>
  );
}

export function PrivacyPage() {
  return (
    <PublicInfoPage
      path="/privacy"
      eyebrow="Privacy"
      title="Your calculator inputs stay yours."
      intro="This page explains the distinction between the public calculators and the separate account-based GlidePathway app."
    >
      <section>
        <h2>Public calculators</h2>
        <p>
          The five public calculators perform their arithmetic in your browser. Values you enter are held in
          page memory while you use the tool. The calculator code does not submit those values to a GlidePathway
          API, save them in an account, or place them in browser storage. Refreshing or closing the page clears
          the entries. The site may store a display-theme preference in your browser; that preference is not
          calculator data.
        </p>
      </section>
      <section>
        <h2>Analytics and advertising</h2>
        <p>
          Google Analytics is not installed, and no analytics identifier or tracking code is active. The site
          also does not load advertising scripts. Empty, clearly labeled areas are reserved for possible future
          analytics and advertising setup. If those services are added, this notice should be updated to name
          the provider, explain what information it receives, and describe any required consent choices.
        </p>
      </section>
      <section>
        <h2>Signed-in planning app</h2>
        <p>
          The separate GlidePathway app uses an account and stores information you choose to enter, such as
          profile details, assets, debts, portfolios, holdings, and planning assumptions, so it can provide
          account features across visits. If you choose AI-assisted features, information needed to answer your
          request may be processed by the configured AI service. Payments and subscription management use
          Stripe. Stock-price lookups use external market-data providers. Do not enter information you are not
          comfortable submitting to those services.
        </p>
        <p>
          This page describes the public calculator behavior and the broad categories used by the signed-in
          product. <strong>TODO: add the verified data-controller contact, retention periods, applicable
          jurisdiction, and complete third-party provider details before treating this as a final legal
          privacy policy.</strong>
        </p>
      </section>
      <section>
        <h2>Questions</h2>
        <p>
          The public site does not yet list a verified support email or contact address. See the{" "}
          <Link href="/contact">Contact page</Link> for the current contact placeholder.
        </p>
      </section>
    </PublicInfoPage>
  );
}

export function DisclaimerPage() {
  return (
    <PublicInfoPage
      path="/disclaimer"
      eyebrow="Important information"
      title="Educational projections only."
      intro="GlidePathway calculators are general educational tools. Their outputs are not instructions for managing your money."
    >
      <section>
        <h2>Not individualized advice</h2>
        <p>
          The calculators provide educational projections based on values and assumptions supplied by the
          visitor. They do not consider every fact about your financial situation, goals, tax status, risk
          tolerance, investment holdings, health, family, or legal obligations. The results are not personal
          investment, tax, or legal advice and are not a recommendation to buy, sell, hold, contribute, or
          withdraw any asset.
        </p>
      </section>
      <section>
        <h2>Assumptions and uncertainty</h2>
        <p>
          A projected rate of return is not a promise or prediction. Actual returns, interest rates, inflation,
          fees, taxes, plan terms, and contribution timing can differ from the assumptions used here. The
          calculators simplify real-world conditions; they may not model market volatility, changing income,
          taxes, fees, vesting, investment allocation, or the timing of returns. A result can be inaccurate or
          unsuitable for a particular decision.
        </p>
      </section>
      <section>
        <h2>Verify current rules</h2>
        <p>
          Laws and contribution limits can change by tax year and eligibility. The 401(k) calculator does not
          prefill or enforce an IRS contribution limit. Verify current rules with official sources such as the
          Internal Revenue Service and consult your plan administrator for plan-specific terms.
        </p>
      </section>
      <section>
        <h2>Get advice for your circumstances</h2>
        <p>
          Before making a consequential financial, tax, or legal decision, review official source material and
          speak with a qualified professional who can consider your full circumstances. You are responsible for
          deciding whether and how to use any estimate shown by GlidePathway.
        </p>
      </section>
    </PublicInfoPage>
  );
}

export function ContactPage() {
  return (
    <PublicInfoPage
      path="/contact"
      eyebrow="Contact"
      title="We want to hear what would help."
      intro="Use the signed-in app for account-related questions. Public calculator feedback can be sent once the support channel is confirmed."
    >
      <section>
        <h2>Account support</h2>
        <p>
          For help with an existing GlidePathway account, sign in and review your profile and subscription
          settings. Do not send passwords, payment details, or other sensitive information through an
          unverified channel.
        </p>
        <Link href="/login" className="gp-inline-cta">
          Sign in to GlidePathway <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </section>
      <section>
        <h2>Calculator feedback</h2>
        <p>
          <strong>TODO: add a verified public support email or contact form endpoint.</strong> A contact
          address has not been supplied, so this page does not display an invented email address or send a
          message to an unverified destination.
        </p>
      </section>
    </PublicInfoPage>
  );
}
