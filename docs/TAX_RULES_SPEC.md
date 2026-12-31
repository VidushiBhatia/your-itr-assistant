# Tax Rules Specification

## Assessment-Year Versioning

Rules live at `src/rules/ay_YYYY_YY/`. An active assessment year must freeze:

- Residential and ITR form eligibility
- Tax slabs and rebate thresholds
- Capital-gains periods and rates
- Foreign-income, Schedule FA, FSI, TR, and Form 67 rules
- Applicable schedules and required fields
- Source-specific rounding and exchange-rate rules

Every calculation must record the rule-package version and effective date.

## Canonical Schedule Mapping

The canonical model maps income and tax values to ITR-2 schedules. A schedule may be applicable but empty; applicability and value completeness are separate states.

## Known Edge Cases for v1

- **RSU cost basis:** avoid double taxation of foreign employment income and capital gains.
- **Schedule FA:** foreign accounts and assets use the calendar year, not only the Indian financial year.
- **Form 67:** verify eligibility, foreign-tax evidence, and filing timestamp.
- **SBI TTBR:** record the applicable assessment-year selection date and source snapshot.
- **Capital gains:** distinguish listed Indian securities, Section 112A values, holding periods, and applicable exemptions.
- **Loss carry-forward:** verify prior-year ITR continuity and only carry forward valid losses.

## Rule Provenance

No formula may exist without a source reference and effective date. Public tax guidance, official ITR JSON schema, and official forms must be stored as dated references rather than embedded without provenance.
