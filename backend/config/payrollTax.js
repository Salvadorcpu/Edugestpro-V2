// Suggested (editable) payroll tax estimates for a Centrafrique school.
//
// The IRPP bracket table and quotient-familial formula below were
// cross-checked against a real payslip: applying it to that example
// reproduces the payslip's own IGR/IRPP figure to the centime. There is no
// BEAC retirement line here — that scheme is specific to BEAC's own staff,
// not a regular employer — so pension coverage for a school's staff runs
// through CNSS (sécurité sociale, 3%) alone, applied flatly on the taxable
// base with no ceiling — real payslips may apply a plafond the school's
// accountant knows and this module does not — so every amount returned
// here is a starting suggestion, never written silently: the caller always
// lets the admin review/edit it before saving.

const IRPP_BRACKETS = [
  { min: 0, max: 360000, rate: 0, constant: 0 },
  { min: 360001, max: 600000, rate: 0.1, constant: 36000 },
  { min: 600001, max: 900000, rate: 0.2, constant: 96000 },
  { min: 900001, max: 1200000, rate: 0.25, constant: 141000 },
  { min: 1200001, max: 1600000, rate: 0.3, constant: 201000 },
  { min: 1600001, max: 2000000, rate: 0.35, constant: 281000 },
  { min: 2000001, max: 2600000, rate: 0.4, constant: 381000 },
  { min: 2600001, max: 3300000, rate: 0.45, constant: 511000 },
  { min: 3300001, max: 4000000, rate: 0.5, constant: 676000 },
  { min: 4000001, max: Infinity, rate: 0.55, constant: 876000 },
];

const CNSS_RATE = 0.03;
const IFPP_RATE = 0.05;
const TAX_ABATEMENT = 0.3;

// Employer-side charges (never deducted from the employee's net_a_payer).
// These two rates (19% / 2%) are taken directly from a real Bangui payslip
// the admin shared, not derived — like the retenues above, they are only a
// starting suggestion the admin/comptable should confirm against their own
// CNSS/ACFPE affiliation before trusting the figure.
const CNSS_EMPLOYEUR_RATE = 0.19;
const ACFPE_EMPLOYEUR_RATE = 0.02;

function round2(value) {
  return Math.round(value * 100) / 100;
}

function findBracket(amount) {
  return IRPP_BRACKETS.find((b) => amount >= b.min && amount <= b.max) || IRPP_BRACKETS[IRPP_BRACKETS.length - 1];
}

function computeIRPP(monthlyBaseAfterPension, familyParts) {
  const parts = familyParts > 0 ? familyParts : 1;
  const afterAbatement = monthlyBaseAfterPension * (1 - TAX_ABATEMENT);
  const annualBase = afterAbatement * 12;
  const quotient = annualBase / parts;
  const bracket = findBracket(quotient);
  const taxPerPartAnnual = Math.max(0, quotient * bracket.rate - bracket.constant);
  const annualTax = taxPerPartAnnual * parts;
  return round2(annualTax / 12);
}

function computeSuggestedRetenues({ taxableBase, familyParts }) {
  const base = Number(taxableBase) || 0;
  const parts = Number(familyParts) || 1;

  const cnss = round2(base * CNSS_RATE);
  const afterPension = base - cnss;
  const ifpp = round2(afterPension * IFPP_RATE);
  const irpp = computeIRPP(afterPension, parts);

  return { cnss, ifpp, irpp };
}

function computeSuggestedEmployerCharges({ taxableBase }) {
  const base = Number(taxableBase) || 0;
  return {
    cnss_employeur: round2(base * CNSS_EMPLOYEUR_RATE),
    acfpe_employeur: round2(base * ACFPE_EMPLOYEUR_RATE),
  };
}

module.exports = { IRPP_BRACKETS, computeIRPP, computeSuggestedRetenues, computeSuggestedEmployerCharges };
