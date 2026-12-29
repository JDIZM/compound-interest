<img src="docs/logo.svg" alt="" width="96">

# Finance Calculator

[![npm version](https://img.shields.io/npm/v/@jdizm/finance-calculator)](https://www.npmjs.com/package/@jdizm/finance-calculator)
[![Tests](https://github.com/JDIZM/compound-interest/actions/workflows/node.yml/badge.svg)](https://github.com/JDIZM/compound-interest/actions/workflows/node.yml)

A TypeScript library for compound interest, mortgages, savings goals, early mortgage payoff and FIRE numbers. FIRE means "financial independence, retire early".

It is for developers who want these figures in an app and do not want to write the formulas. It works in the browser and in Node.js 20 or newer. It has no runtime dependencies.

Try it on the demo site: [financecalculator.dev](https://www.financecalculator.dev/) ([source](https://github.com/JDIZM/finance-calculator)).

**Status:** published on npm as `@jdizm/finance-calculator`. The [releases](https://github.com/JDIZM/compound-interest/releases) list each version. Read the [known problems](#known-problems) before you use `compoundInterestPerPeriod`.

The results are estimates. The library does not include tax or fees, and it does not give financial advice.

## Install

```bash
npm install @jdizm/finance-calculator
```

The package has ES module and CommonJS builds, and its own types.

## Quick start

```ts
import { mortgageCalculator } from "@jdizm/finance-calculator";

const mortgage = mortgageCalculator(
  { homeValue: 150_000, deposit: 15_000, interestRate: 6, years: 25 },
  "repayment"
);

if ("monthlyRepayment" in mortgage) console.log(mortgage.monthlyRepayment); // 869.81
```

The `in` test tells TypeScript which kind of mortgage came back. In JavaScript, you can leave it out.

With CommonJS, use `const { mortgageCalculator } = require("@jdizm/finance-calculator")`.

## What it calculates

| Function | What it gives you |
| --- | --- |
| [`compoundInterestPerPeriod`](#compound-interest) | The balance and interest of a lump sum, regular payments or borrowed money, for each period |
| [`mortgageCalculator`](#mortgage) | The monthly payment of a repayment or interest-only mortgage |
| [`solveContributionForGoal`](#savings-goal) | The monthly payment that you need to reach a target |
| [`solveYearsToGoal`](#savings-goal) | The years that you need to reach a target |
| [`earlyMortgagePayoff`](#early-mortgage-payoff) | The months and interest that you save with extra payments |
| [`fireNumber`](#fire-number) | The savings target for a yearly spend |
| [`yearsToFire`](#fire-number) | The years that you need to reach that target |

Pass a rate as a percentage: `6` means 6%. For a rate below 1%, read [Rates below 1%](#rates-below-1) first.

Most functions throw an error for a value that is out of range, such as a negative deposit. `compoundInterestPerPeriod` accepts even negative amounts. Do not rely on a function to catch `NaN`, which an empty form field can give. Some return `NaN` or a wrong result without an error. Make sure that each value is a valid number before you call a function.

## Examples

### Compound interest

A lump sum of 500 at 3.4% for 2 years:

```ts
import { compoundInterestPerPeriod } from "@jdizm/finance-calculator";

const lumpSum = compoundInterestPerPeriod({
  type: "lumpSum",
  principal: 500,
  rate: 3.4,
  years: 2,
  paymentsPerAnnum: 12
});

lumpSum.endBalance; // 534.578
lumpSum.interestPerAnnum; // about [17, 17.58]
lumpSum.interestMatrix.get("1"); // the balance after each month of year 1
```

The same lump sum, with 500 more each month:

```ts
const regular = compoundInterestPerPeriod({
  type: "contribution",
  principal: 500,
  rate: 3.4,
  years: 2,
  paymentsPerAnnum: 12,
  amountPerAnnum: 6_000,
  accrualOfPaymentsPerAnnum: true
});

regular.endBalance; // 12969.51
regular.totalInvestment; // 12500
```

Borrow 250,000 at 6% interest-only, and invest it at 4%:

```ts
const borrowed = compoundInterestPerPeriod({
  type: "debtRepayment",
  principal: 250_000,
  rate: 4,
  years: 25,
  paymentsPerAnnum: 12,
  debtRepayment: { interestRate: 6, type: "interestOnly" }
});

borrowed.endBalance; // about 666459.08
borrowed.totalInvestment; // 375000, the interest that you pay on the loan
```

For a loan that you pay back, set `debtRepayment.type` to `"repayment"`.

| Option | Meaning |
| --- | --- |
| `type` | `"lumpSum"`, `"contribution"` or `"debtRepayment"` |
| `principal` | The first amount that you invest or borrow |
| `rate` | The growth rate for each year |
| `years` | A whole number of years |
| `paymentsPerAnnum` | The periods in a year, such as `12` for months. The default is `1` |
| `currentPositionInYears` | Optional. The year that `currentBalance` reports |
| `amountPerAnnum` | For `"contribution"`: the total that you add in a year |
| `accrualOfPaymentsPerAnnum` | For `"contribution"`: set it to `true` to earn interest on the added payments. Without it, only the principal earns interest |
| `contributionPerAnnumChange` | Do not use it yet. Read [Yearly rise in contributions](#yearly-rise-in-contributions) |
| `debtRepayment` | For `"debtRepayment"`: the `interestRate` of the loan, and its `type` |

If `accrualOfPaymentsPerAnnum` is `true`, interest compounds each period. If not, it compounds once a year.

### Mortgage

The [quick start](#quick-start) shows a repayment mortgage. For interest-only:

```ts
const interestOnly = mortgageCalculator(
  { homeValue: 150_000, deposit: 15_000, interestRate: 6, years: 25 },
  "interestOnly"
);

if ("interestPayments" in interestOnly) console.log(interestOnly.interestPayments.monthly); // 675
```

### Savings goal

```ts
import { solveContributionForGoal, solveYearsToGoal } from "@jdizm/finance-calculator";

const goal = solveContributionForGoal({
  target: 100_000,
  years: 10,
  annualRate: 6,
  startingBalance: 5_000
});

goal.contributionPerMonth; // 554.69
goal.totalContributions; // 66563.37
goal.interestEarned; // 28436.63

solveYearsToGoal({
  target: 100_000,
  contributionPerMonth: 500,
  annualRate: 7,
  startingBalance: 5_000
}); // 10.27
```

Interest compounds each month. To change that, set `compoundingPerYear`.

### Early mortgage payoff

An extra 200 each month, and one payment of 10,000 in month 24:

```ts
import { earlyMortgagePayoff } from "@jdizm/finance-calculator";

const early = earlyMortgagePayoff({
  homeValue: 300_000,
  deposit: 30_000,
  interestRate: 5,
  years: 25,
  extraMonthly: 200,
  lumpSums: [{ month: 24, amount: 10_000 }]
});

early.baseMonthlyPayment; // 1578.39
early.monthsSaved; // 72
early.interestSaved; // 59261.55
early.schedule; // one entry for each month
```

### FIRE number

```ts
import { fireNumber, yearsToFire } from "@jdizm/finance-calculator";

const fire = fireNumber({ annualSpend: 40_000, withdrawalRate: 4 });

fire.target; // 1000000

yearsToFire({
  currentSavings: 50_000,
  annualContribution: 20_000,
  annualReturn: 7,
  target: fire.target
}); // 19.85
```

The default `withdrawalRate` is `4`.

[`types/calculator.ts`](types/calculator.ts) has every option and result field.

## Known problems

### Rates below 1%

`compoundInterestPerPeriod` and the interest-only mortgage read a rate below `1` as a decimal, so `0.5` means 50%. For 0.5%, pass `0.005`.

The other functions always read a percentage, so for them `0.5` means 0.5%. The `interestRate` of a `"repayment"` loan in `debtRepayment` is also always a percentage.

### Yearly rise in contributions

Do not use `contributionPerAnnumChange` with more than one payment a year. From the second year it raises the payment in every period, when it must do so once a year. The result is much too high. `totalInvestment` is also wrong when you set this option.

### Monthly payment of a loan

For a `"repayment"` loan, `monthlyRepaymentAmount` is correct only when `paymentsPerAnnum` is `12`. The default is `1`, and it gives a figure that is much too high.

### Type errors about vite

The published types refer to `vite`. If TypeScript reports `Cannot find module 'vite'`, set `skipLibCheck` to `true` in your `tsconfig.json`.

## Development

You need Node.js 24 and npm.

```bash
git clone https://github.com/JDIZM/compound-interest.git
cd compound-interest
npm install
npm test
npm run build
```

The build goes to `dist/`. Before you open a pull request, also run `npm run lint`, `npm run format:check` and `npm run tsc:check`. [AGENTS.md](AGENTS.md) has the code layout and the release steps.

## Licence

ISC, as `package.json` says.
