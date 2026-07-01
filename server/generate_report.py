#!/usr/bin/env python3
"""
GlidePathway Retirement Report Generator
Called by Node.js via child_process with JSON data piped to stdin.
Writes PDF bytes to stdout.
"""

import sys
import json
import io
from datetime import datetime

from reportlab.lib.pagesizes import letter
from reportlab.lib import colors
from reportlab.lib.units import inch
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle,
    HRFlowable, KeepTogether
)
from reportlab.platypus import BaseDocTemplate, PageTemplate, Frame
from reportlab.lib.enums import TA_CENTER, TA_LEFT, TA_RIGHT

# ── Brand colours ────────────────────────────────────────────────────────────
INDIGO   = colors.HexColor("#6366f1")
ORANGE   = colors.HexColor("#f97316")
EMERALD  = colors.HexColor("#10b981")
AMBER    = colors.HexColor("#f59e0b")
RED      = colors.HexColor("#ef4444")
SLATE    = colors.HexColor("#64748b")
LIGHT_BG = colors.HexColor("#f8fafc")
BORDER   = colors.HexColor("#e2e8f0")
DARK     = colors.HexColor("#0f172a")

# ── Helpers ──────────────────────────────────────────────────────────────────

def fmt(n, prefix="$"):
    try:
        n = float(n or 0)
        if abs(n) >= 1_000_000:
            return f"{prefix}{n/1_000_000:.1f}M"
        if abs(n) >= 1_000:
            return f"{prefix}{n/1_000:.0f}k"
        return f"{prefix}{n:,.0f}"
    except Exception:
        return f"{prefix}0"

def fmtfull(n, prefix="$"):
    try:
        return f"{prefix}{float(n or 0):,.0f}"
    except Exception:
        return f"{prefix}0"

def pct(n):
    try:
        return f"{float(n or 0):.1f}%"
    except Exception:
        return "0.0%"

def age_str(n):
    try:
        return f"Age {int(float(n))}"
    except Exception:
        return "N/A"

def project_nest_egg(start, annual_return, years, monthly_contrib):
    balance = start
    for _ in range(years):
        balance = balance * (1 + annual_return) + monthly_contrib * 12
    return max(0, balance)

# ── Page header/footer ───────────────────────────────────────────────────────

def make_header_footer(canvas, doc):
    canvas.saveState()
    w, h = letter

    # Header bar
    canvas.setFillColor(INDIGO)
    canvas.rect(0, h - 48, w, 48, fill=True, stroke=False)

    # Logo text
    canvas.setFillColor(colors.white)
    canvas.setFont("Helvetica-Bold", 16)
    canvas.drawString(40, h - 30, "Glide")
    canvas.setFillColor(ORANGE)
    canvas.drawString(86, h - 30, "Pathway")

    canvas.setFillColor(colors.white)
    canvas.setFont("Helvetica", 9)
    canvas.drawRightString(w - 40, h - 30, "Retirement Planning Report")

    # Footer
    canvas.setFillColor(BORDER)
    canvas.rect(0, 0, w, 28, fill=True, stroke=False)
    canvas.setFillColor(SLATE)
    canvas.setFont("Helvetica", 8)
    canvas.drawString(40, 10, f"Generated {datetime.now().strftime('%B %d, %Y')} · For informational and educational purposes only. Not financial advice.")
    canvas.drawRightString(w - 40, 10, f"Page {doc.page}")

    canvas.restoreState()

# ── Styles ───────────────────────────────────────────────────────────────────

def make_styles():
    base = getSampleStyleSheet()
    return {
        "h1": ParagraphStyle("h1", fontName="Helvetica-Bold", fontSize=18, textColor=DARK, spaceAfter=6, spaceBefore=16),
        "h2": ParagraphStyle("h2", fontName="Helvetica-Bold", fontSize=13, textColor=INDIGO, spaceAfter=4, spaceBefore=14),
        "h3": ParagraphStyle("h3", fontName="Helvetica-Bold", fontSize=10, textColor=DARK, spaceAfter=3, spaceBefore=8),
        "body": ParagraphStyle("body", fontName="Helvetica", fontSize=9, textColor=DARK, spaceAfter=3, leading=14),
        "caption": ParagraphStyle("caption", fontName="Helvetica", fontSize=8, textColor=SLATE, spaceAfter=2, leading=11),
        "label": ParagraphStyle("label", fontName="Helvetica-Bold", fontSize=8, textColor=SLATE, spaceAfter=1),
        "big": ParagraphStyle("big", fontName="Helvetica-Bold", fontSize=20, textColor=INDIGO, spaceAfter=2),
        "center": ParagraphStyle("center", fontName="Helvetica", fontSize=9, alignment=TA_CENTER, textColor=DARK),
        "disclaimer": ParagraphStyle("disc", fontName="Helvetica-Oblique", fontSize=7.5, textColor=SLATE, leading=11, spaceAfter=4),
    }

# ── Table helpers ─────────────────────────────────────────────────────────────

def kv_table(rows, colWidths=None):
    """Two-column key/value table."""
    if colWidths is None:
        colWidths = [2.4*inch, 3.4*inch]
    t = Table(rows, colWidths=colWidths)
    t.setStyle(TableStyle([
        ("FONTNAME",    (0, 0), (-1, -1), "Helvetica"),
        ("FONTSIZE",    (0, 0), (-1, -1), 9),
        ("FONTNAME",    (0, 0), (0, -1), "Helvetica-Bold"),
        ("TEXTCOLOR",   (0, 0), (0, -1), SLATE),
        ("TEXTCOLOR",   (1, 0), (1, -1), DARK),
        ("ROWBACKGROUNDS", (0, 0), (-1, -1), [LIGHT_BG, colors.white]),
        ("GRID",        (0, 0), (-1, -1), 0.5, BORDER),
        ("TOPPADDING",  (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING",(0, 0), (-1, -1), 5),
        ("LEFTPADDING", (0, 0), (-1, -1), 8),
    ]))
    return t

def data_table(headers, rows, col_widths=None):
    """Multi-column data table with header row."""
    all_rows = [headers] + rows
    t = Table(all_rows, colWidths=col_widths)
    n = len(headers)
    t.setStyle(TableStyle([
        ("BACKGROUND",  (0, 0), (-1, 0), INDIGO),
        ("TEXTCOLOR",   (0, 0), (-1, 0), colors.white),
        ("FONTNAME",    (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE",    (0, 0), (-1, -1), 8),
        ("FONTNAME",    (0, 1), (-1, -1), "Helvetica"),
        ("TEXTCOLOR",   (0, 1), (-1, -1), DARK),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [LIGHT_BG, colors.white]),
        ("GRID",        (0, 0), (-1, -1), 0.5, BORDER),
        ("TOPPADDING",  (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING",(0, 0), (-1, -1), 4),
        ("LEFTPADDING", (0, 0), (-1, -1), 6),
        ("ALIGN",       (1, 0), (-1, -1), "RIGHT"),
    ]))
    return t

def score_bar(label, score, styles):
    """Renders a labelled progress bar as a mini table."""
    score = max(0, min(100, int(score or 0)))
    bar_w = 3.5 * inch
    filled_w = bar_w * score / 100
    color = EMERALD if score >= 75 else AMBER if score >= 50 else RED

    bar_table = Table(
        [[f"{score}%"]],
        colWidths=[filled_w],
        rowHeights=[12],
    )
    bar_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), color),
        ("TEXTCOLOR",  (0, 0), (-1, -1), colors.white),
        ("FONTNAME",   (0, 0), (-1, -1), "Helvetica-Bold"),
        ("FONTSIZE",   (0, 0), (-1, -1), 7),
        ("ALIGN",      (0, 0), (-1, -1), "CENTER"),
        ("VALIGN",     (0, 0), (-1, -1), "MIDDLE"),
        ("TOPPADDING", (0, 0), (-1, -1), 0),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 0),
    ]))

    outer = Table(
        [[Paragraph(label, styles["label"]), bar_table]],
        colWidths=[2.0*inch, bar_w],
    )
    outer.setStyle(TableStyle([
        ("VALIGN",      (0, 0), (-1, -1), "MIDDLE"),
        ("TOPPADDING",  (0, 0), (-1, -1), 2),
        ("BOTTOMPADDING",(0, 0), (-1, -1), 2),
        ("LEFTPADDING", (0, 0), (-1, -1), 0),
        ("RIGHTPADDING",(0, 0), (-1, -1), 0),
    ]))
    return outer

# ── Main generator ───────────────────────────────────────────────────────────

def generate_report(data: dict) -> bytes:
    intake    = data.get("intake") or {}
    assets    = data.get("assets") or []
    debts     = data.get("debts") or []
    subs      = data.get("subscriptions") or []
    portfolios = data.get("portfolios") or []
    user      = data.get("user") or {}

    styles = make_styles()

    # ── Core numbers ─────────────────────────────────────────────────────────
    current_age  = int(float(intake.get("age") or 40))
    target_age   = int(float(intake.get("targetRetirementAge") or 65))
    years_left   = max(0, target_age - current_age)
    annual_ret   = float(intake.get("expectedAnnualReturn") or 7) / 100
    inflation    = float(intake.get("inflationRate") or 3) / 100
    tax_rate     = float(intake.get("effectiveTaxRate") or 15) / 100
    withdrawal   = float(intake.get("withdrawalRate") or 4) / 100
    current_monthly_exp = float(intake.get("monthlyExpenses") or 0)
    monthly_exp  = float(intake.get("monthlyRetirementExpenses") or current_monthly_exp or 0)
    monthly_contrib = float(intake.get("monthlyRetirementContribution") or 0)
    ret_savings  = float(intake.get("currentRetirementSavings") or 0)
    cash_buffer  = float(intake.get("monthlySavingsRate") or 0)
    home_val     = float(intake.get("primaryHomeValue") or 0)
    your_ss      = float(intake.get("socialSecurityAmount") or 0)
    spouse_ss    = float(intake.get("spouseSocialSecurityAmount") or 0)
    ss_start     = int(float(intake.get("socialSecurityStartAge") or (current_age + int(float(intake.get("yearsUntilSocialSecurity") or 10)))))
    sp_ss_start_raw = intake.get("spouseSocialSecurityStartAge")
    spouse_ss_start = int(float(sp_ss_start_raw)) if sp_ss_start_raw else None
    other_ret_income = float(intake.get("monthlyIncome") or 0) + float(intake.get("spouseMonthlyIncome") or 0)
    legacy_goal  = float(intake.get("legacyGoalAmount") or 0)

    total_assets = sum(float(a.get("value") or 0) for a in assets) + home_val
    total_debts  = sum(float(d.get("amount") or 0) for d in debts)

    portfolio_value = 0
    for p in portfolios:
        for h in (p.get("holdings") or []):
            portfolio_value += float(h.get("shares") or 0) * float(h.get("currentPrice") or 0)

    # Cash buffer is a liquid asset, so it counts toward net worth (as well as the
    # withdrawable nest egg below).
    net_worth = total_assets + ret_savings + portfolio_value + cash_buffer - total_debts

    # Withdrawal applies to liquid capital only: nest egg + cash buffer (home/physical assets excluded)
    projected_nest = project_nest_egg(ret_savings + portfolio_value, annual_ret, years_left, monthly_contrib)
    total_liquid   = projected_nest + cash_buffer
    gross_monthly  = (total_liquid * withdrawal) / 12
    net_monthly    = gross_monthly * (1 - tax_rate * 0.7)  # blended

    # SS only counted if it has started by retirement date; respect separate start ages
    ss_at_retirement = (your_ss if target_age >= ss_start else 0) + \
                       (spouse_ss if (spouse_ss_start is not None and target_age >= spouse_ss_start) else 0)
    total_ret_income = net_monthly + ss_at_retirement + other_ret_income

    inflated_exp  = monthly_exp * ((1 + inflation) ** years_left)
    income_cover  = min(100, (total_ret_income / inflated_exp * 100)) if inflated_exp > 0 else 0
    target_nest   = inflated_exp * 12 * 25 + legacy_goal
    nest_score    = min(100, total_liquid / target_nest * 100) if target_nest > 0 else 0

    # Readiness formula mirrors Dashboard.tsx exactly (4 weighted factors) so the
    # PDF report and the live web dashboard always show the same percentage.
    household_income = float(intake.get("monthlyIncome") or 0) + float(intake.get("spouseMonthlyIncome") or 0)
    if household_income > 0:
        savings_rate_score = min(100, (monthly_contrib / household_income) * 100)
    else:
        savings_rate_score = 100 if monthly_contrib > 0 else 0
    time_horizon_score = min(100, (years_left / 30) * 100)
    readiness = round(
        income_cover * 0.4 +
        nest_score * 0.3 +
        savings_rate_score * 0.15 +
        time_horizon_score * 0.15
    )

    # ── Build story ───────────────────────────────────────────────────────────
    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf,
        pagesize=letter,
        leftMargin=0.75*inch,
        rightMargin=0.75*inch,
        topMargin=0.85*inch,
        bottomMargin=0.6*inch,
    )

    story = []
    name = f"{user.get('firstName', '')} {user.get('lastName', '')}".strip() or "Member"

    # ── Cover ─────────────────────────────────────────────────────────────────
    story.append(Spacer(1, 0.3*inch))
    story.append(Paragraph("Retirement Glidepath Report", styles["h1"]))
    story.append(Paragraph(f"Prepared for: <b>{name}</b>", styles["body"]))
    story.append(Paragraph(f"Report Date: {datetime.now().strftime('%B %d, %Y')}", styles["body"]))
    story.append(HRFlowable(width="100%", thickness=2, color=INDIGO, spaceAfter=12))

    story.append(Paragraph("⚠ Important Disclaimer", styles["h3"]))
    story.append(Paragraph(
        "This report is generated by GlidePathway for informational and educational purposes only. "
        "It does not constitute personalized financial, tax, investment, or legal advice. "
        "All projections are estimates based on assumptions and may not reflect actual outcomes. "
        "Please consult a qualified financial professional before making major financial decisions.",
        styles["disclaimer"]
    ))
    story.append(Spacer(1, 0.1*inch))

    # ── Section 1: Summary Snapshot ───────────────────────────────────────────
    story.append(Paragraph("1. Financial Snapshot", styles["h2"]))

    snapshot_rows = [
        ["Current Age / Target Retirement", f"{current_age} / {target_age}  ({years_left} years to go)"],
        ["Current Net Worth", fmtfull(net_worth)],
        ["Retirement Savings (current)", fmtfull(ret_savings)],
        ["Investment Portfolio Value", fmtfull(portfolio_value)],
        ["Total Non-Retirement Assets", fmtfull(total_assets)],
        ["Total Debts", fmtfull(total_debts)],
        ["Primary Home Value", fmtfull(home_val)],
        ["Risk Tolerance", str(intake.get("riskTolerance") or "Moderate").title()],
        ["Primary Goal", str(intake.get("primaryGoal") or "Comfortable retirement").title()],
        ["Retirement Lifestyle", str(intake.get("retirementLifestyle") or "Comfortable").title()],
    ]
    story.append(kv_table(snapshot_rows))

    # ── Section 2: Income & Cash Flow ─────────────────────────────────────────
    story.append(Paragraph("2. Income & Expenses", styles["h2"]))

    income_freq = intake.get("currentIncomeFrequency") or "monthly"
    spouse_freq = intake.get("spouseCurrentIncomeFrequency") or "monthly"
    income_rows = [
        ["Your Current Income", f"{fmtfull(intake.get('currentIncome') or 0)} / {income_freq}"],
        ["Spouse Current Income", f"{fmtfull(intake.get('spouseCurrentIncome') or 0)} / {spouse_freq}"],
        ["Monthly Expenses (current)", fmtfull(intake.get("monthlyExpenses") or 0)],
        ["Monthly Expenses (retirement)", fmtfull(monthly_exp)],
        ["Monthly Retirement Contribution", fmtfull(monthly_contrib)],
        ["Expected Annual Return", pct(intake.get("expectedAnnualReturn") or 7)],
        ["Inflation Rate", pct(intake.get("inflationRate") or 3)],
        ["Withdrawal Rate", pct(intake.get("withdrawalRate") or 4)],
        ["Effective Tax Rate", pct(intake.get("effectiveTaxRate") or 15)],
    ]
    story.append(kv_table(income_rows))

    # ── Section 3: Retirement Projections ────────────────────────────────────
    story.append(Paragraph("3. Retirement Income Projections", styles["h2"]))

    ss_fully_active = your_ss + (spouse_ss if spouse_ss_start is not None else 0)
    eventual_income = net_monthly + ss_fully_active + other_ret_income
    proj_rows = [
        ["Projected Nest Egg at Retirement", fmtfull(projected_nest)],
        ["Cash Buffer (added to liquid base)", fmtfull(cash_buffer)],
        ["Total Liquid Capital at Retirement", fmtfull(total_liquid)],
        ["Gross Monthly Withdrawal", fmtfull(gross_monthly)],
        ["Estimated Tax on Withdrawals", fmtfull(gross_monthly - net_monthly)],
        ["Net Monthly Withdrawal (after tax)", fmtfull(net_monthly)],
        ["Your Social Security", f"{fmtfull(your_ss)} / mo starting {age_str(ss_start)}" +
            (" (not yet active at retirement)" if target_age < ss_start else "")],
        ["Spouse Social Security", f"{fmtfull(spouse_ss)} / mo" +
            (f" starting {age_str(spouse_ss_start)}" if spouse_ss_start else " (N/A)") +
            (" (not yet active at retirement)" if spouse_ss_start and target_age < spouse_ss_start else "")],
        ["Other Retirement Income (pension/other)", fmtfull(other_ret_income) + " / mo"] if other_ret_income > 0 else None,
        ["Income at Retirement Start", fmtfull(total_ret_income) + " / mo"],
        ["Income Once All SS Active", fmtfull(eventual_income) + " / mo"] if eventual_income > total_ret_income else None,
        ["Inflation-Adjusted Monthly Expenses", fmtfull(inflated_exp)],
        ["Monthly Surplus / (Shortfall)", fmtfull(total_ret_income - inflated_exp)],
        ["Legacy Goal", fmtfull(legacy_goal)],
    ]
    proj_rows = [r for r in proj_rows if r is not None]
    story.append(kv_table(proj_rows))

    # Surplus color note
    surplus = total_ret_income - inflated_exp
    surplus_color = EMERALD if surplus >= 0 else RED
    surplus_label = "surplus" if surplus >= 0 else "shortfall"
    story.append(Paragraph(
        f"Projected monthly {surplus_label} at retirement: <b>{fmtfull(abs(surplus))}</b>",
        ParagraphStyle("surp", fontName="Helvetica-Bold", fontSize=9,
                       textColor=surplus_color, spaceAfter=4)
    ))

    # ── Section 4: Retirement Readiness ──────────────────────────────────────
    story.append(Paragraph("4. Retirement Readiness", styles["h2"]))

    story.append(score_bar(f"Overall Readiness Score", readiness, styles))
    story.append(Spacer(1, 4))
    story.append(score_bar("Income Coverage (40%)", income_cover, styles))
    story.append(Spacer(1, 4))
    story.append(score_bar("Nest Egg Progress (30%)", nest_score, styles))
    story.append(Spacer(1, 4))
    story.append(score_bar("Savings Rate (15%)", savings_rate_score, styles))
    story.append(Spacer(1, 4))
    story.append(score_bar("Time Horizon (15%)", time_horizon_score, styles))
    story.append(Spacer(1, 8))

    readiness_label = "Excellent" if readiness >= 85 else "On Track" if readiness >= 65 else "Needs Attention" if readiness >= 45 else "At Risk"
    story.append(Paragraph(
        f"Readiness: <b>{readiness}% — {readiness_label}</b>",
        styles["body"]
    ))

    # ── Section 5: Assets ─────────────────────────────────────────────────────
    if assets:
        story.append(Paragraph("5. Assets", styles["h2"]))
        asset_rows = [[a.get("name","—"), fmtfull(a.get("value", 0)), str(a.get("type","—")).title()] for a in assets]
        story.append(data_table(
            ["Asset Name", "Value", "Type"],
            asset_rows,
            col_widths=[3.0*inch, 1.8*inch, 1.5*inch],
        ))
        story.append(Paragraph(f"Total: {fmtfull(total_assets - home_val)}", styles["caption"]))

    # ── Section 6: Debts ──────────────────────────────────────────────────────
    if debts:
        story.append(Paragraph("6. Debts", styles["h2"]))
        debt_rows = [
            [d.get("name","—"), fmtfull(d.get("amount",0)), fmtfull(d.get("minimumPayment",0)), pct(d.get("interestRate",0))]
            for d in debts
        ]
        story.append(data_table(
            ["Debt Name", "Balance", "Min Payment", "Rate"],
            debt_rows,
            col_widths=[2.5*inch, 1.5*inch, 1.5*inch, 0.8*inch],
        ))
        story.append(Paragraph(f"Total Debt: {fmtfull(total_debts)}", styles["caption"]))

    # ── Section 7: Portfolio Holdings ─────────────────────────────────────────
    all_holdings = []
    for p in portfolios:
        for h in (p.get("holdings") or []):
            val = float(h.get("shares") or 0) * float(h.get("currentPrice") or 0)
            all_holdings.append({
                "portfolio": p.get("name","—"),
                "ticker": h.get("ticker","—"),
                "name": h.get("name","—"),
                "shares": float(h.get("shares") or 0),
                "price": float(h.get("currentPrice") or 0),
                "value": val,
            })

    if all_holdings:
        story.append(Paragraph("7. Portfolio Holdings", styles["h2"]))
        holding_rows = [
            [h["ticker"], h["name"][:28], h["portfolio"][:20],
             f"{h['shares']:,.2f}", fmtfull(h["price"]), fmtfull(h["value"])]
            for h in all_holdings
        ]
        story.append(data_table(
            ["Ticker", "Name", "Portfolio", "Shares", "Price", "Value"],
            holding_rows,
            col_widths=[0.7*inch, 2.2*inch, 1.5*inch, 0.7*inch, 0.8*inch, 0.8*inch],
        ))
        story.append(Paragraph(f"Total Portfolio Value: {fmtfull(portfolio_value)}", styles["caption"]))

    # ── Section 8: Year-by-Year Snapshot (10 years) ───────────────────────────
    story.append(Paragraph("8. 10-Year Projection Snapshot", styles["h2"]))
    yr_rows = []
    # Include cash buffer in starting balance (liquid capital)
    balance = ret_savings + portfolio_value + cash_buffer
    for yr in range(11):
        age = current_age + yr
        inflM = (1 + inflation) ** yr
        is_ret = age >= target_age
        if not is_ret:
            # Accumulation: contributions grow the portfolio; expenses come from income (not portfolio)
            balance = balance * (1 + annual_ret) + monthly_contrib * 12
            display_exp = "$0"  # expenses not drawn from portfolio pre-retirement
        else:
            # Retirement: portfolio covers expenses net of SS and other income
            annual_exp  = monthly_exp * 12 * inflM
            has_ss      = age >= ss_start
            has_sp_ss   = spouse_ss_start is not None and age >= spouse_ss_start
            ss_annual   = ((your_ss if has_ss else 0) + (spouse_ss if has_sp_ss else 0)) * 12
            other_annual = other_ret_income * 12
            balance     = max(0, balance * (1 + annual_ret) - max(0, annual_exp - ss_annual - other_annual))
            display_exp = fmtfull(monthly_exp * inflM)
        phase = "Accumulation" if not is_ret else "Retirement"
        yr_rows.append([str(age), phase, fmtfull(balance), display_exp])

    story.append(data_table(
        ["Age", "Phase", "Est. Balance", "Monthly Exp."],
        yr_rows,
        col_widths=[0.7*inch, 1.8*inch, 2.5*inch, 1.5*inch],
    ))

    # ── Section 9: Healthcare & LTC ───────────────────────────────────────────
    hc_cost  = float(intake.get("estimatedHealthcareCost") or 0)
    medicare = intake.get("medicareEligibilityAge") or 65
    ltc_cost = float(intake.get("longTermCareCost") or 0)
    ltc_age  = intake.get("longTermCareStartAge") or 80

    if hc_cost > 0 or ltc_cost > 0:
        story.append(Paragraph("9. Healthcare & Long-Term Care", styles["h2"]))
        hc_rows = [
            ["Pre-Medicare Healthcare Cost", f"{fmtfull(hc_cost)} / mo"],
            ["Medicare Eligibility Age", str(medicare)],
            ["Long-Term Care Cost", f"{fmtfull(ltc_cost)} / mo"],
            ["LTC Start Age", str(ltc_age)],
            ["30-Year Healthcare Estimate", fmtfull(hc_cost * 12 * max(0, int(float(medicare)) - target_age) + ltc_cost * 12 * 15)],
        ]
        story.append(kv_table(hc_rows))

    # ── Section 10: Spousal Summary ───────────────────────────────────────────
    spouse_age = intake.get("spouseAge")
    if spouse_age:
        story.append(Paragraph("10. Spousal Coordination Summary", styles["h2"]))
        s_retire = intake.get("spouseTargetRetirementAge") or target_age
        sp_ss_start = intake.get("spouseSocialSecurityStartAge") or "N/A"
        sp_rows = [
            ["Spouse Age", str(int(float(spouse_age)))],
            ["Spouse Target Retirement Age", str(int(float(s_retire)))],
            ["Spouse Social Security", f"{fmtfull(spouse_ss)} / mo starting {age_str(sp_ss_start)}"],
            ["Combined Household SS", f"{fmtfull(your_ss + spouse_ss)} / mo"],
            ["Retirement Gap", f"{abs(target_age - int(float(s_retire)))} years"],
        ]
        story.append(kv_table(sp_rows))

    # ── Final Disclaimer ──────────────────────────────────────────────────────
    story.append(Spacer(1, 0.2*inch))
    story.append(HRFlowable(width="100%", thickness=1, color=BORDER, spaceAfter=8))
    story.append(Paragraph(
        "This report is for educational and informational purposes only. "
        "GlidePathway is not a registered investment advisor. "
        "All figures are projections based on user-entered assumptions and are not guaranteed. "
        "Please consult a licensed financial advisor, CPA, or attorney for advice specific to your situation.",
        styles["disclaimer"]
    ))

    doc.build(story, onFirstPage=make_header_footer, onLaterPages=make_header_footer)
    return buf.getvalue()


if __name__ == "__main__":
    raw = sys.stdin.read()
    data = json.loads(raw)
    pdf_bytes = generate_report(data)
    sys.stdout.buffer.write(pdf_bytes)
