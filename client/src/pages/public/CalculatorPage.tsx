import { useMemo, useState } from "react";
import { Link } from "wouter";
import { ArrowRight, CircleHelp, ShieldCheck } from "lucide-react";
import { PublicSiteShell } from "@/public-site/design";
import { SEOHead } from "@/public-site/SEOHead";
import {
  CALCULATOR_GUIDES,
  type CalculatorSlug,
} from "@/public-site/calculatorContent";
import {
  project401k,
  projectCompoundGrowth,
  projectRetirementSavings,
  projectSavingsGoal,
  projectWithdrawals,
  type ProjectionPoint,
} from "@/public-site/calculatorMath";
import { getPublicPageSeo } from "@shared/public-site-seo";
import "./calculator.css";

type NumericValues = Record<string, number>;
type CalculatorMode = "emergency" | "goal";

interface InputSpec {
  key: string;
  label: string;
  help: string;
  min: number;
  max: number;
  step: number;
  suffix?: string;
}

const currencyFormat = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

function money(value: number): string {
  return currencyFormat.format(Number.isFinite(value) ? value : 0);
}

function numberInputValue(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

const coreRateFields: InputSpec[] = [
  {
    key: "annualReturn",
    label: "Annual return assumption",
    help: "An editable scenario assumption, not a prediction.",
    min: -50,
    max: 30,
    step: 0.1,
    suffix: "%",
  },
  {
    key: "inflation",
    label: "Annual inflation assumption",
    help: "Used to show estimated purchasing power in future years.",
    min: -10,
    max: 30,
    step: 0.1,
    suffix: "%",
  },
];

const calculatorSetup: Record<
  Exclude<CalculatorSlug, "savings-goal">,
  { defaults: NumericValues; fields: InputSpec[] }
> = {
  "retirement-savings-projection": {
    defaults: {
      startingBalance: 50000,
      monthlyContribution: 500,
      annualReturn: 6,
      inflation: 2.5,
      years: 25,
    },
    fields: [
      {
        key: "startingBalance",
        label: "Current retirement savings",
        help: "The amount you want to include at the start of the projection.",
        min: 0,
        max: 100000000,
        step: 1000,
      },
      {
        key: "monthlyContribution",
        label: "Monthly contribution",
        help: "Your editable scenario amount; it is not an IRS limit.",
        min: 0,
        max: 1000000,
        step: 25,
      },
      ...coreRateFields,
      {
        key: "years",
        label: "Years until retirement",
        help: "The number of years in this example scenario.",
        min: 1,
        max: 80,
        step: 1,
        suffix: "years",
      },
    ],
  },
  "safe-withdrawal": {
    defaults: {
      startingBalance: 900000,
      annualWithdrawal: 36000,
      annualReturn: 5,
      inflation: 2.5,
      years: 30,
    },
    fields: [
      {
        key: "startingBalance",
        label: "Starting portfolio balance",
        help: "The balance from which the modeled withdrawals begin.",
        min: 0,
        max: 100000000,
        step: 5000,
      },
      {
        key: "annualWithdrawal",
        label: "First-year annual withdrawal",
        help: "The model increases this amount with your inflation assumption.",
        min: 0,
        max: 10000000,
        step: 500,
      },
      ...coreRateFields,
      {
        key: "years",
        label: "Years to model",
        help: "The number of years you want to examine.",
        min: 1,
        max: 80,
        step: 1,
        suffix: "years",
      },
    ],
  },
  "compound-growth": {
    defaults: {
      startingBalance: 10000,
      monthlyContribution: 250,
      annualReturn: 6,
      inflation: 2.5,
      years: 20,
    },
    fields: [
      {
        key: "startingBalance",
        label: "Starting balance",
        help: "The opening amount in this example scenario.",
        min: 0,
        max: 100000000,
        step: 500,
      },
      {
        key: "monthlyContribution",
        label: "Monthly contribution",
        help: "Deposits are modeled at the end of each month.",
        min: 0,
        max: 1000000,
        step: 25,
      },
      ...coreRateFields,
      {
        key: "years",
        label: "Time horizon",
        help: "The number of years to model.",
        min: 1,
        max: 80,
        step: 1,
        suffix: "years",
      },
    ],
  },
  "401k-match": {
    defaults: {
      annualSalary: 75000,
      employeeContributionPercent: 6,
      employerMatchPercent: 50,
      employerMatchCapPercent: 6,
      annualSalaryGrowth: 2,
      annualReturn: 6,
      inflation: 2.5,
      years: 25,
    },
    fields: [
      {
        key: "annualSalary",
        label: "Annual salary",
        help: "Use the compensation amount your plan uses for its match.",
        min: 0,
        max: 10000000,
        step: 1000,
      },
      {
        key: "employeeContributionPercent",
        label: "Your contribution rate",
        help: "An editable example rate, not a statutory limit.",
        min: 0,
        max: 100,
        step: 0.5,
        suffix: "%",
      },
      {
        key: "employerMatchPercent",
        label: "Employer match rate",
        help: "For example, a plan might match a portion of eligible contributions.",
        min: 0,
        max: 500,
        step: 5,
        suffix: "% of eligible contribution",
      },
      {
        key: "employerMatchCapPercent",
        label: "Salary percentage eligible for match",
        help: "Enter the cap described in your plan documents.",
        min: 0,
        max: 100,
        step: 0.5,
        suffix: "% of salary",
      },
      {
        key: "annualSalaryGrowth",
        label: "Annual salary growth assumption",
        help: "A scenario input applied once at the beginning of each year.",
        min: -50,
        max: 100,
        step: 0.1,
        suffix: "%",
      },
      ...coreRateFields,
      {
        key: "years",
        label: "Years in the plan",
        help: "The number of years to model.",
        min: 1,
        max: 80,
        step: 1,
        suffix: "years",
      },
    ],
  },
};

function NumericField({
  spec,
  value,
  onChange,
}: {
  spec: InputSpec;
  value: number;
  onChange: (value: number) => void;
}) {
  const id = `calculator-${spec.key}`;
  return (
    <div className="gp-input-field">
      <label htmlFor={id}>{spec.label}</label>
      <div className="gp-input-control">
        {spec.suffix && !spec.suffix.includes("%") && (
          <span className="gp-input-prefix">$</span>
        )}
        <input
          id={id}
          name={spec.key}
          type="number"
          inputMode="decimal"
          min={spec.min}
          max={spec.max}
          step={spec.step}
          value={value}
          onChange={(event) => {
            const parsed = event.currentTarget.valueAsNumber;
            if (Number.isFinite(parsed)) onChange(parsed);
          }}
          aria-describedby={`${id}-help`}
        />
        {spec.suffix && (
          <span className="gp-input-suffix">
            {spec.suffix.startsWith("%") ? spec.suffix : ""}
          </span>
        )}
      </div>
      <p id={`${id}-help`}>{spec.help}</p>
    </div>
  );
}

function SavingsChart({
  points,
  showTarget = false,
  description,
}: {
  points: ProjectionPoint[];
  showTarget?: boolean;
  description: string;
}) {
  const width = 720;
  const height = 270;
  const left = 68;
  const right = 22;
  const top = 20;
  const bottom = 42;
  const chartWidth = width - left - right;
  const chartHeight = height - top - bottom;
  const maxValue = Math.max(
    1,
    ...points.map((point) => Math.max(point.balance, showTarget ? point.target ?? 0 : 0)),
  );
  const maxPeriod = Math.max(1, points.at(-1)?.period ?? 1);
  const x = (period: number) => left + (period / maxPeriod) * chartWidth;
  const y = (value: number) => top + chartHeight - (value / maxValue) * chartHeight;
  const balancePath = points
    .map((point, index) => `${index === 0 ? "M" : "L"} ${x(point.period)} ${y(point.balance)}`)
    .join(" ");
  const targetPath = points
    .map((point, index) => `${index === 0 ? "M" : "L"} ${x(point.period)} ${y(point.target ?? 0)}`)
    .join(" ");
  const ticks = [0, 1, 2, 3].map((tick) => (maxValue * tick) / 3);

  return (
    <div className="gp-chart-wrap" role="img" aria-label={description}>
      <svg viewBox={`0 0 ${width} ${height}`} className="gp-results-chart" aria-hidden="true">
        {ticks.map((tick, index) => (
          <g key={index}>
            <line
              x1={left}
              x2={width - right}
              y1={y(tick)}
              y2={y(tick)}
              className="gp-chart-gridline"
            />
            <text x={left - 10} y={y(tick) + 4} textAnchor="end" className="gp-chart-tick">
              {tick >= 1000000
                ? `$${(tick / 1000000).toFixed(1)}m`
                : tick >= 1000
                  ? `$${Math.round(tick / 1000)}k`
                  : `$${Math.round(tick)}`}
            </text>
          </g>
        ))}
        <path d={balancePath} className="gp-chart-balance" />
        {showTarget && <path d={targetPath} className="gp-chart-target" />}
        <text x={left} y={height - 12} className="gp-chart-tick">Start</text>
        <text x={width - right} y={height - 12} textAnchor="end" className="gp-chart-tick">
          Year {maxPeriod.toFixed(maxPeriod % 1 ? 1 : 0)}
        </text>
      </svg>
      <div className="gp-chart-legend" aria-hidden="true">
        <span><i className="gp-legend-balance" /> Projected balance</span>
        {showTarget && <span><i className="gp-legend-target" /> Inflation-adjusted target</span>}
      </div>
    </div>
  );
}

function MetricCard({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <article className="gp-result-metric">
      <span>{label}</span>
      <strong>{value}</strong>
      {note && <small>{note}</small>}
    </article>
  );
}

function CalculatorFields({
  fields,
  values,
  update,
}: {
  fields: InputSpec[];
  values: NumericValues;
  update: (key: string, value: number) => void;
}) {
  return (
    <div className="gp-fields-grid">
      {fields.map((field) => (
        <NumericField
          key={field.key}
          spec={field}
          value={values[field.key] ?? 0}
          onChange={(value) => update(field.key, numberInputValue(value, field.min, field.max))}
        />
      ))}
    </div>
  );
}

function SavingsGoalCalculator({
  guide,
  values,
  update,
}: {
  guide: (typeof CALCULATOR_GUIDES)["savings-goal"];
  values: NumericValues;
  update: (key: string, value: number) => void;
}) {
  const [mode, setMode] = useState<CalculatorMode>("emergency");
  const result = useMemo(
    () =>
      projectSavingsGoal({
        mode,
        goalAmount: values.goalAmount,
        monthlyExpenses: values.monthlyExpenses,
        coverageMonths: values.coverageMonths,
        startingBalance: values.startingBalance,
        monthlyContribution: values.monthlyContribution,
        annualReturn: values.annualReturn,
        inflation: values.inflation,
      }),
    [mode, values],
  );
  const fields: InputSpec[] = [
    ...(mode === "emergency"
      ? [
          {
            key: "monthlyExpenses",
            label: "Monthly essential expenses",
            help: "Use your own estimate of essential monthly costs.",
            min: 0,
            max: 1000000,
            step: 100,
          },
          {
            key: "coverageMonths",
            label: "Months of expenses to cover",
            help: "A personal target you choose, not a universal rule.",
            min: 1,
            max: 36,
            step: 1,
            suffix: "months",
          },
        ]
      : [
          {
            key: "goalAmount",
            label: "Savings goal amount",
            help: "The target you want to compare against.",
            min: 0,
            max: 100000000,
            step: 500,
          },
        ]),
    {
      key: "startingBalance",
      label: "Current savings",
      help: "The amount already set aside for this target.",
      min: 0,
      max: 100000000,
      step: 250,
    },
    {
      key: "monthlyContribution",
      label: "Monthly savings contribution",
      help: "Your editable scenario amount.",
      min: 0,
      max: 1000000,
      step: 25,
    },
    ...coreRateFields,
  ];
  const timeline =
    result.monthsToGoal === null
      ? "Not reached in 50 years"
      : result.monthsToGoal === 0
        ? "Already at target"
        : `${Math.floor(result.monthsToGoal / 12)} yr ${result.monthsToGoal % 12} mo`;

  return (
    <>
      <section className="gp-calculator-panel" aria-labelledby="calculator-input-title">
        <div className="gp-calculator-panel-heading">
          <div>
            <span className="gp-eyebrow">Your assumptions</span>
            <h2 id="calculator-input-title">Choose what you want to plan for</h2>
          </div>
          <span className="gp-local-note"><ShieldCheck size={15} aria-hidden="true" /> Runs in this browser</span>
        </div>
        <div className="gp-mode-switch" role="group" aria-label="Savings target type">
          <button type="button" aria-pressed={mode === "emergency"} onClick={() => setMode("emergency")}>
            Emergency fund
          </button>
          <button type="button" aria-pressed={mode === "goal"} onClick={() => setMode("goal")}>
            Savings goal
          </button>
        </div>
        <CalculatorFields fields={fields} values={values} update={update} />
        <p className="gp-private-note">
          Your inputs stay in page memory. They are not uploaded, saved to an account, or used for analytics.
        </p>
      </section>
      <section className="gp-calculator-results" aria-live="polite" aria-labelledby="calculator-results-title">
        <div className="gp-results-heading">
          <div>
            <span className="gp-eyebrow">A possible path</span>
            <h2 id="calculator-results-title">Your estimate</h2>
          </div>
          <span className="gp-results-caption">Illustration only</span>
        </div>
        <div className="gp-metrics-grid">
          <MetricCard label="Target today" value={money(result.targetToday)} />
          <MetricCard label="Estimated time to target" value={timeline} />
          <MetricCard label="Projected balance at target" value={money(result.endingBalance)} />
        </div>
        <SavingsChart
          points={result.points}
          showTarget
          description="Line chart comparing the projected savings balance with an inflation-adjusted target over time."
        />
        <p className="gp-result-footnote">
          Target estimate at the end of the chart: {money(result.endingTarget)}. Contributions are modeled at month-end.
        </p>
      </section>
    </>
  );
}

function StandardCalculator({
  slug,
  values,
  update,
}: {
  slug: Exclude<CalculatorSlug, "savings-goal">;
  values: NumericValues;
  update: (key: string, value: number) => void;
}) {
  const setup = calculatorSetup[slug];
  const result = useMemo(() => {
    if (slug === "retirement-savings-projection") {
      const projection = projectRetirementSavings(values as {
        startingBalance: number;
        monthlyContribution: number;
        annualReturn: number;
        inflation: number;
        years: number;
      });
      return {
        points: projection.points,
        metrics: [
          { label: "Projected future balance", value: money(projection.endingBalance) },
          { label: "In today’s dollars", value: money(projection.inflationAdjustedBalance) },
          { label: "Starting balance + deposits", value: money(projection.totalContributions) },
        ],
      };
    }
    if (slug === "safe-withdrawal") {
      const projection = projectWithdrawals(values as {
        startingBalance: number;
        annualWithdrawal: number;
        annualReturn: number;
        inflation: number;
        years: number;
      });
      return {
        points: projection.points,
        metrics: [
          { label: "Starting withdrawal rate", value: `${projection.startingWithdrawalRate.toFixed(2)}%` },
          {
            label: "Balance at end of horizon",
            value: money(projection.endingBalance),
            note: projection.depletedAtYear === null
              ? "The model did not reach zero during this period."
              : `The model reaches zero at about year ${projection.depletedAtYear.toFixed(1)}.`,
          },
          { label: "First-year withdrawal", value: money(values.annualWithdrawal) },
        ],
      };
    }
    if (slug === "401k-match") {
      const projection = project401k(values as {
        annualSalary: number;
        employeeContributionPercent: number;
        employerMatchPercent: number;
        employerMatchCapPercent: number;
        annualSalaryGrowth: number;
        annualReturn: number;
        inflation: number;
        years: number;
      });
      return {
        points: projection.points,
        metrics: [
          { label: "Projected account balance", value: money(projection.endingBalance) },
          { label: "Employee contributions", value: money(projection.employeeContributions) },
          { label: "Estimated employer match", value: money(projection.employerContributions) },
        ],
      };
    }
    const projection = projectCompoundGrowth(values as {
      startingBalance: number;
      monthlyContribution: number;
      annualReturn: number;
      inflation: number;
      years: number;
    });
    return {
      points: projection.points,
      metrics: [
        { label: "Projected future balance", value: money(projection.endingBalance) },
        { label: "In today’s dollars", value: money(projection.inflationAdjustedBalance) },
        { label: "Starting balance + deposits", value: money(projection.totalContributions) },
      ],
    };
  }, [slug, values]);

  return (
    <>
      <section className="gp-calculator-panel" aria-labelledby="calculator-input-title">
        <div className="gp-calculator-panel-heading">
          <div>
            <span className="gp-eyebrow">Your assumptions</span>
            <h2 id="calculator-input-title">Adjust the scenario</h2>
          </div>
          <span className="gp-local-note"><ShieldCheck size={15} aria-hidden="true" /> Runs in this browser</span>
        </div>
        <CalculatorFields fields={setup.fields} values={values} update={update} />
        {slug === "401k-match" && (
          <p className="gp-private-note">
            Match percentages are example inputs, not plan rules. No annual IRS contribution limit is prefilled or enforced.
          </p>
        )}
        {slug !== "401k-match" && (
          <p className="gp-private-note">
            Your inputs stay in page memory. They are not uploaded, saved to an account, or used for analytics.
          </p>
        )}
      </section>
      <section className="gp-calculator-results" aria-live="polite" aria-labelledby="calculator-results-title">
        <div className="gp-results-heading">
          <div>
            <span className="gp-eyebrow">A possible path</span>
            <h2 id="calculator-results-title">Your estimate</h2>
          </div>
          <span className="gp-results-caption">Illustration only</span>
        </div>
        <div className="gp-metrics-grid">
          {result.metrics.map((metric) => (
            <MetricCard key={metric.label} {...metric} />
          ))}
        </div>
        <SavingsChart
          points={result.points}
          description={`Line chart showing the projected balance over ${values.years} years under the assumptions entered.`}
        />
        <p className="gp-result-footnote">
          The chart uses steady modeled returns and does not include taxes, fees, or market volatility.
        </p>
      </section>
    </>
  );
}

function CalculatorGuideSections({ slug }: { slug: CalculatorSlug }) {
  const guide = CALCULATOR_GUIDES[slug];
  const faqs = getPublicPageSeo(`/${slug}`)?.faqs ?? [];
  return (
    <>
      <section className="gp-reading-section gp-explainer" aria-labelledby="how-it-works">
        <div className="gp-reading-heading">
          <span className="gp-eyebrow">How to read the result</span>
          <h2 id="how-it-works">A useful estimate, not a forecast</h2>
        </div>
        <div className="gp-prose">
          {guide.explainer.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
        </div>
        <div className="gp-formula-card">
          <span>Formula used</span>
          <p>{guide.formula}</p>
        </div>
        <p className="gp-last-checked">Last checked: December 8, 2026</p>
      </section>

      <section className="gp-reading-section gp-faq-section" aria-labelledby="faq-title">
        <div className="gp-reading-heading">
          <span className="gp-eyebrow">Common questions</span>
          <h2 id="faq-title">Frequently asked questions</h2>
        </div>
        <div className="gp-faq-list">
          {faqs.map((faq) => (
            <details key={faq.question}>
              <summary><CircleHelp size={17} aria-hidden="true" />{faq.question}</summary>
              <p>{faq.answer}</p>
            </details>
          ))}
        </div>
        <div className="gp-source-card">
          <h3>Sources</h3>
          <p>These official resources offer additional background. This calculator does not replace them.</p>
          <ul>
            {guide.sources.map((source) => (
              <li key={source.url}>
                <a href={source.url} target="_blank" rel="noopener noreferrer">{source.label}</a>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="gp-related-section" aria-labelledby="related-title">
        <div className="gp-related-topline">
          <div>
            <span className="gp-eyebrow">Keep exploring</span>
            <h2 id="related-title">Related calculators</h2>
          </div>
          <div className="gp-related-links">
            {guide.related.map((item) => (
              <Link key={item.href} href={item.href}>{item.label}<ArrowRight size={14} aria-hidden="true" /></Link>
            ))}
          </div>
        </div>
        <div className="gp-app-cta">
          <div>
            <span className="gp-eyebrow">Your wider picture</span>
            <h2>Track your net worth and model your glidepath.</h2>
            <p>Use GlidePathway’s signed-in app to keep a broader view of your assets, debts, and retirement plan.</p>
          </div>
          <Link href="/login" className="gp-button">Open the app <ArrowRight size={16} aria-hidden="true" /></Link>
        </div>
      </section>
    </>
  );
}

export default function CalculatorPage({ slug }: { slug: CalculatorSlug }) {
  const guide = CALCULATOR_GUIDES[slug];
  const isSavingsGoal = slug === "savings-goal";
  const [values, setValues] = useState<NumericValues>(() =>
    isSavingsGoal
      ? {
          goalAmount: 20000,
          monthlyExpenses: 4000,
          coverageMonths: 6,
          startingBalance: 5000,
          monthlyContribution: 500,
          annualReturn: 3.5,
          inflation: 2.5,
        }
      : { ...calculatorSetup[slug].defaults },
  );

  const update = (key: string, value: number) => {
    setValues((current) => ({ ...current, [key]: value }));
  };

  return (
    <PublicSiteShell currentPath={`/${slug}`}>
      <SEOHead path={`/${slug}`} />
      <div className="gp-container gp-calculator-page">
        <nav className="gp-breadcrumbs" aria-label="Breadcrumb">
          <Link href="/">Home</Link><span aria-hidden="true">/</span><span>{guide.heading}</span>
        </nav>
        <header className="gp-calculator-intro">
          <span className="gp-eyebrow">{guide.eyebrow}</span>
          <h1>{guide.heading}</h1>
          <p>{guide.summary}</p>
        </header>
        <div className="gp-ad-slot-placeholder" aria-label="Reserved space for future advertising">
          <span>Future ad placement · no ad code is loaded</span>
        </div>

        {isSavingsGoal ? (
          <SavingsGoalCalculator
            guide={CALCULATOR_GUIDES["savings-goal"]}
            values={values}
            update={update}
          />
        ) : (
          <StandardCalculator slug={slug} values={values} update={update} />
        )}

        <div className="gp-inline-disclaimer">
          <ShieldCheck size={18} aria-hidden="true" />
          <p>
            Educational projections only. Results depend on the assumptions entered and are not personal investment,
            tax, or legal advice.
          </p>
        </div>
        <CalculatorGuideSections slug={slug} />
      </div>
    </PublicSiteShell>
  );
}
