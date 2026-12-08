export type CalculatorSlug =
  | "retirement-savings-projection"
  | "safe-withdrawal"
  | "compound-growth"
  | "401k-match"
  | "savings-goal";

export interface CalculatorSource {
  label: string;
  url: string;
}

export interface CalculatorGuide {
  eyebrow: string;
  heading: string;
  summary: string;
  explainer: string[];
  formula: string;
  sources: CalculatorSource[];
  related: { label: string; href: string }[];
}

const retirementSource = {
  label: "Social Security Administration: Plan for Retirement",
  url: "https://www.ssa.gov/retirement/plan-for-retirement",
};
const compoundSource = {
  label: "Investor.gov: Compound Interest Calculator",
  url: "https://www.investor.gov/financial-tools-calculators/calculators/compound-interest-calculator",
};
const irsSource = {
  label: "IRS: 401(k) and profit-sharing plan contribution limits",
  url: "https://www.irs.gov/retirement-plans/plan-participant-employee/retirement-topics-401k-and-profit-sharing-plan-contribution-limits",
};
const emergencySource = {
  label: "Consumer Financial Protection Bureau: Building an emergency fund",
  url: "https://www.consumerfinance.gov/an-essential-guide-to-building-an-emergency-fund/",
};

export const CALCULATOR_GUIDES: Record<CalculatorSlug, CalculatorGuide> = {
  "retirement-savings-projection": {
    eyebrow: "Plan the long view",
    heading: "Retirement savings projection",
    summary:
      "Explore how a starting balance and regular saving might add up over a timeline you choose.",
    explainer: [
      "A retirement projection is a way to make a long time horizon easier to think about. Instead of treating a future account balance as a prediction, this calculator turns a handful of assumptions into a visible path. Enter the amount already saved, the monthly contribution you want to test, an annual investment-return assumption, an inflation assumption, and the number of years until your target date. You can then change one input at a time and see which assumptions have the largest effect on the result.",
      "The model compounds the opening balance monthly. It adds each monthly contribution at the end of the month, then applies the monthly equivalent of the annual return you entered. The chart records the balance at each year-end. The result includes the nominal future balance, which is the number of dollars projected for that future year, and an inflation-adjusted estimate expressed in today’s purchasing power. The adjusted result is useful because a future dollar may buy less than a dollar buys now. Both values are mathematical illustrations based on your inputs, not expected or guaranteed returns.",
      "A useful first step is to compare a few different savings amounts and time horizons rather than search for one perfect answer. For example, you might ask what happens if you save a little more each month, work a little longer, or use a more cautious return assumption. This calculator does not know your income, pension, Social Security benefit, taxes, account fees, investment mix, or household spending. It also does not model market ups and downs or the order in which returns occur. Those omissions can materially change a real retirement plan, especially close to retirement or during withdrawals.",
      "Treat the projection as a conversation starter. Review your own plan statements and consider how reliable each assumption feels for your circumstances. The Social Security Administration provides official planning information and benefit tools that can help you understand one potential income source. GlidePathway does not connect to an account, request identifying details, or save the values entered here. The calculations run in your browser. If you want to keep a personal net-worth history and work with a broader retirement glidepath, the separate signed-in GlidePathway app is available through the app link.",
    ],
    formula:
      "Each month: balance = prior balance × (1 + monthly return) + monthly contribution. Monthly return is (1 + annual return)^(1/12) − 1. The today-dollar estimate divides the future balance by (1 + inflation)^years.",
    sources: [retirementSource, compoundSource],
    related: [
      { label: "Compound growth calculator", href: "/compound-growth" },
      { label: "401(k) match calculator", href: "/401k-match" },
      { label: "Savings goal calculator", href: "/savings-goal" },
    ],
  },
  "safe-withdrawal": {
    eyebrow: "Explore retirement income",
    heading: "Safe withdrawal and savings runway",
    summary:
      "See how a planned withdrawal changes a portfolio balance over time under assumptions you control.",
    explainer: [
      "People often ask how much they can take from savings each year or how long a retirement portfolio could last. Those questions do not have one answer that works for everyone. The result depends on the size and mix of savings, spending needs, other income, taxes, investment costs, market returns, inflation, and the number of years money may be needed. This calculator helps you explore one part of the question: what happens to a starting balance when you withdraw a selected amount and increase that withdrawal with inflation.",
      "Enter a portfolio balance, a planned first-year withdrawal, an annual return assumption, an annual inflation assumption, and a time horizon. The calculator divides the first-year withdrawal into monthly amounts. At the start of each month, it takes the inflation-adjusted withdrawal from the balance and then applies the monthly equivalent of the annual return assumption to what remains. The chart shows the estimated balance at year-end. It also displays the starting withdrawal as a percentage of the opening balance. This percentage is a description of your inputs, not a recommendation or a guarantee that the portfolio is safe.",
      "A plan can look different when the same amount is withdrawn through a difficult market period instead of a favorable one. This simple model uses a steady return rate, so it cannot reproduce changing markets or sequence-of-returns risk. It also does not account for dividends separately, changing spending, taxes, Social Security, pension income, required distributions, investment fees, or a spouse’s needs. It therefore should not be used by itself to decide how much to spend or when to retire. A plan that reaches zero in this model does not prove that a real plan will fail; a positive balance does not prove that it will succeed.",
      "Try a range of withdrawal amounts, return assumptions, and inflation rates. Notice how sensitive the estimated runway is to small changes, especially over a long horizon. You can use the comparison to prepare questions for a qualified financial professional or to review your own spending plan. For official information about retirement planning and Social Security, use the Social Security Administration’s resources linked below. GlidePathway runs this calculation locally in your browser and does not save or transmit the financial values you enter.",
    ],
    formula:
      "Each month: withdrawal = starting annual withdrawal / 12 × (1 + inflation)^(elapsed months / 12). The withdrawal is subtracted before applying the monthly equivalent of the annual return. Starting withdrawal rate = first-year withdrawal / starting balance.",
    sources: [retirementSource, compoundSource],
    related: [
      { label: "Retirement savings projection", href: "/retirement-savings-projection" },
      { label: "Compound growth calculator", href: "/compound-growth" },
      { label: "Savings goal calculator", href: "/savings-goal" },
    ],
  },
  "compound-growth": {
    eyebrow: "Understand time and growth",
    heading: "Compound growth calculator",
    summary:
      "Compare your own starting amount, recurring deposits, return assumption, and time horizon.",
    explainer: [
      "Compound growth describes how an invested or interest-bearing balance can grow when gains remain in the account and may themselves earn future returns. The effect is not a special product feature; it is the result of applying returns repeatedly over time. Regular deposits can add another source of growth because each deposit has time to accumulate. This calculator lets you explore those mechanics with a starting balance, a monthly deposit, an annual return assumption, an inflation assumption, and a number of years.",
      "The model converts the annual return assumption into a monthly rate, applies that rate to the balance, and adds each contribution at the end of the month. It assumes the same return in every month and does not subtract account fees, advisory charges, taxes, or withdrawals. The summary separates the total amount contributed from the projected ending balance so you can see how much of the result comes from the assumptions about growth. It also shows an inflation-adjusted estimate in today’s dollars to make the future amount easier to compare with current prices.",
      "A steady line in the chart is convenient for learning, but real markets do not move in a steady line. Actual investment values can rise and fall, and a loss early in a plan can affect the result differently from a loss later. Interest rates on savings products can also change. The calculator does not predict either situation. Its output should be read as a scenario, not an expected result. Changing the return assumption by a small amount can have a large effect over a long period, which is why it is useful to test several assumptions rather than rely on a single optimistic figure.",
      "Use the tool to understand the relationship between time, recurring saving, and growth. It can help you compare a longer horizon with a larger monthly deposit or see how inflation affects the purchasing power of a future balance. It cannot tell you which investment to choose, whether an account is appropriate, or what return you will receive. Investor.gov, operated by the U.S. Securities and Exchange Commission, offers official investor education and a compound-interest calculator. GlidePathway does not request account credentials, send your values to a server, or keep your entries after you leave the page.",
    ],
    formula:
      "Each month: balance = prior balance × (1 + monthly return) + monthly contribution. Monthly return is (1 + annual return)^(1/12) − 1. Total contributions equal the starting balance plus all monthly deposits.",
    sources: [compoundSource],
    related: [
      { label: "Retirement savings projection", href: "/retirement-savings-projection" },
      { label: "401(k) match calculator", href: "/401k-match" },
      { label: "Savings goal calculator", href: "/savings-goal" },
    ],
  },
  "401k-match": {
    eyebrow: "Make plan terms easier to compare",
    heading: "401(k) contribution and employer match",
    summary:
      "Estimate employee deposits and a possible employer match using the terms in your plan documents.",
    explainer: [
      "A workplace retirement plan may include contributions from both an employee and an employer. The details depend on the plan. This calculator is designed to make a matching formula easier to picture, not to interpret a specific plan or determine the best contribution for you. Enter an annual salary, the percentage of salary you plan to contribute, the employer match rate, the salary percentage up to which your employer matches, a salary-growth assumption, an investment-return assumption, inflation, and a time horizon. The sample inputs are editable illustrations; they are not IRS limits or a claim about a typical employer plan.",
      "The calculator estimates the employee contribution by multiplying salary by the employee contribution percentage. It estimates the employer contribution by applying the match rate to the portion of salary covered by the plan’s match cap, but it never assumes a match on employee contributions above that cap. It adds those estimated contributions monthly and applies the return assumption to the balance. Salary growth is applied once at the beginning of each modeled year. The output separates employee contributions from employer contributions and shows a future balance alongside an inflation-adjusted estimate.",
      "Employer formulas vary. A plan may match a different percentage, use a different compensation definition, impose eligibility rules, or deposit the match on a different schedule. Some plans include vesting rules that affect how much of an employer contribution a participant keeps after leaving a job. This simple model does not account for those terms, investment expenses, taxes, contribution timing, catch-up eligibility, or any annual legal limit. It also assumes a constant return rather than changing market results. Read your Summary Plan Description and consult the plan administrator for the exact terms that apply to you.",
      "No annual 401(k) contribution limit is prefilled or enforced in this calculator. Contribution limits and eligibility rules can change by tax year. If you need a current legal limit, check the Internal Revenue Service page linked below and confirm the year that applies to your plan before making a decision. This page intentionally avoids quoting a statutory amount that could become outdated. The calculator runs in your browser, and the salary and contribution assumptions you enter are not stored or sent by GlidePathway.",
    ],
    formula:
      "Employee contribution = salary × employee contribution percentage. Employer contribution = salary × min(employee percentage, match cap) × match rate. Contributions are added monthly, then the balance grows at the assumed monthly return.",
    sources: [irsSource, compoundSource],
    related: [
      { label: "Retirement savings projection", href: "/retirement-savings-projection" },
      { label: "Compound growth calculator", href: "/compound-growth" },
      { label: "Savings goal calculator", href: "/savings-goal" },
    ],
  },
  "savings-goal": {
    eyebrow: "Build a buffer or plan a purchase",
    heading: "Savings goal and emergency fund",
    summary:
      "Estimate a target and a possible timeline using your own expenses, savings, and monthly deposit.",
    explainer: [
      "A savings goal becomes easier to work with when it is expressed as an amount and a monthly pace. This calculator can model either a personal savings goal or an emergency-fund target. For a personal goal, enter the amount you hope to reach. For an emergency fund, enter monthly essential expenses and the number of months of expenses you want the target to cover. The tool multiplies those inputs to make a target. It does not declare that any particular number of months is required or appropriate; households have different income stability, responsibilities, access to credit, insurance, and support.",
      "Enter your current savings, a monthly deposit, an annual return assumption, and an inflation assumption. The calculator grows the balance monthly, adds deposits at month-end, and increases the target with the inflation assumption. It estimates the number of months until the projected balance reaches the changing target. If the target is already met, it reports zero months. If the target is not reached within the model’s maximum time horizon, it says so rather than inventing a completion date. The chart compares the projected balance with the target over time.",
      "The result depends on the assumptions you choose. A return assumption may not match the rate on a bank account, and real rates can change. The model does not account for taxes, account fees, withdrawals, changing expenses, irregular deposits, or the possibility that a financial emergency happens before the goal is met. Inflation is also not the same for every household: the prices most relevant to you may rise faster or slower than the general assumption. Use the output to compare possibilities, then update it as your circumstances change.",
      "The Consumer Financial Protection Bureau’s emergency-fund guide explains why people may set money aside for unplanned expenses and offers practical ways to build a reserve. It does not prescribe one universal target, and neither does GlidePathway. This calculator is a private planning aid: values are held in page memory while you use it, and the calculator does not submit them to GlidePathway or save them in an account. If you close or refresh the page, your entries are cleared. For a larger retirement picture, use the related retirement and compound-growth tools.",
    ],
    formula:
      "Emergency target = monthly essential expenses × chosen coverage months. Each month: balance = prior balance × (1 + monthly return) + monthly deposit. The target increases using the monthly equivalent of the inflation assumption.",
    sources: [emergencySource, compoundSource],
    related: [
      { label: "Retirement savings projection", href: "/retirement-savings-projection" },
      { label: "Compound growth calculator", href: "/compound-growth" },
      { label: "Safe withdrawal calculator", href: "/safe-withdrawal" },
    ],
  },
};
