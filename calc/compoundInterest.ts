import type { IOptions, CompoundInterestResult, InvestmentType, DebtRepaymentResult } from "../types/calculator";
import { toDecimalRate } from "./helpers";

export const compoundInterestOverYears = (principal: number, rate: number, years: number): number => {
  const multiplier = Math.pow(1 + toDecimalRate(rate), years);

  return principal * multiplier;
};

export const calcTotalPayments = (years: number, paymentsPerAnnum: number, type: InvestmentType) => {
  switch (type) {
    case "lumpSum":
      return 1;
    case "contribution":
    case "debtRepayment":
    default:
      return years * paymentsPerAnnum;
  }
};

/**
 * The PMT function calculates the periodic payment
 * for an annuity investment based on constant-amount periodic payments
 * and a constant interest rate.
 */
export const PMT = (mir: number, nper: number, pv: number, fv = 0, type: 0 | 1) => {
  // mir - monthly interest rate in decimal form
  // nper - number of periods (months)
  // pv   - present value
  // fv   - future value
  // type - when the payments are due:
  //    0: end of the period, e.g. end of month (default)
  //    1: beginning of period

  // At a zero interest rate the annuity formula divides by zero ((1+mir)^nper - 1 === 0),
  // which silently yields NaN. With no interest the payment is simply the amount owed spread
  // evenly across the periods, so handle it explicitly.
  if (mir === 0) return (pv + fv) / nper;

  return (mir * (pv * Math.pow(1 + mir, nper) + fv)) / ((1 + mir * type) * (Math.pow(1 + mir, nper) - 1));
};

const calcTotalContributions = (amountPerAnnum: number, years: number, contributionPerAnnumChange: number) => {
  if (!contributionPerAnnumChange) return amountPerAnnum * years;

  let total = 0;
  for (let i = 0; i < years; i++) {
    total += amountPerAnnum * Math.pow(1 + contributionPerAnnumChange / 100, i);
  }
  return total;
};

export const calcTotalInvestment = (options: IOptions, investmentType: InvestmentType) => {
  const { principal, years, paymentsPerAnnum = 1 } = options;

  if (investmentType === "contribution" && "amountPerAnnum" in options) {
    const { amountPerAnnum = 0, contributionPerAnnumChange = 0 } = options;
    return principal + calcTotalContributions(amountPerAnnum, years, contributionPerAnnumChange);
  }

  if ("debtRepayment" in options) {
    if (options.debtRepayment.type === "interestOnly") {
      const interestPayments = calcInterestPayments(principal, options.debtRepayment.interestRate, paymentsPerAnnum);
      return interestPayments.yearly * years;
    }

    if (options.debtRepayment.type === "repayment") {
      return PMT(options.debtRepayment.interestRate / 100 / 12, years * 12, principal, 0, 0) * 12 * years;
    }
  }

  return principal;
};

export const calcInterestPayments = (principal: number, interestRate: number, paymentsPerAnnum: number) => {
  const rateOfBorrowing = toDecimalRate(interestRate);
  return {
    yearly: principal * rateOfBorrowing,
    monthly: (principal * rateOfBorrowing) / 12,
    period: (principal * rateOfBorrowing) / paymentsPerAnnum
  };
};

/**
 * @example
 * // calculate a lump sum over 2 years
 * const lumpSum = compoundInterestPerPeriod({
 *  type: "lumpSum",
 *  principal: 500,
 *  rate: 3.4,
 *  years: 2,
 *  paymentsPerAnnum: 12 // displays monthly interest balance
 * });
 *
 * @example
 * // calculate a lump sum over 2 years with additional contributions of 500 per month
 * const additionalContributions = compoundInterestPerPeriod({
 *   type: "contribution",
 *   principal: 500,
 *   rate: 3.4,
 *   years: 2,
 *   paymentsPerAnnum: 12,
 *   amountPerAnnum: 6_000,
 *   accrualOfPaymentsPerAnnum: true
 *  });
 * @example
 * // calculate a lump sum over 2 years with additional contributions of 500 per month with 2% adjustment every year
 * const additionalContributions = compoundInterestPerPeriod({
 *   type: "contribution",
 *   principal: 500,
 *   rate: 3.4,
 *   years: 2,
 *   paymentsPerAnnum: 12,
 *   amountPerAnnum: 6_000,
 *   contributionPerAnnumChange: 2,
 *   accrualOfPaymentsPerAnnum: true
 *  });
 *
 * @example
 * // example interest only payment that compounds at 4% per annum
 * // with an interest rate of 6% on a principal of 250,000
 * const interestOnly = compoundInterestPerPeriod({
 *  type: "debtRepayment",
 *  principal: 250_000,
 *  rate: 4,
 *  years: 25,
 *  paymentsPerAnnum: 12,
 *  debtRepayment: {
 *      interestRate: 6,
 *      type: "interestOnly"
 *    }
 *  });
 */
export const compoundInterestPerPeriod = (options: IOptions): CompoundInterestResult => {
  const rate = toDecimalRate(options.rate);
  const { type: investmentType, principal, years, paymentsPerAnnum = 1, currentPositionInYears } = options;

  let amountPerAnnum = 0;
  let contributionPerAnnumChange = 0;
  let accrualOfPaymentsPerAnnum = false;

  if ("amountPerAnnum" in options && options.amountPerAnnum && options.amountPerAnnum > 0) {
    amountPerAnnum = options.amountPerAnnum;
  }

  if ("accrualOfPaymentsPerAnnum" in options && options.accrualOfPaymentsPerAnnum) {
    accrualOfPaymentsPerAnnum = options.accrualOfPaymentsPerAnnum;
  }

  if ("contributionPerAnnumChange" in options && options.contributionPerAnnumChange !== undefined) {
    contributionPerAnnumChange = options.contributionPerAnnumChange;
  }

  if ("debtRepayment" in options) {
    if (options.debtRepayment && accrualOfPaymentsPerAnnum) {
      throw new Error("Invalid option combination: debtRepayment and accrualOfPaymentsPerAnnum");
    }
  }

  const totalPayments = calcTotalPayments(years, paymentsPerAnnum, investmentType);

  const ratePerPeriod = rate / paymentsPerAnnum;
  const multiplierTotal = Math.pow(1 + rate, years);
  const multiplierPerPeriod = 1 + ratePerPeriod;

  const totalInvestment = calcTotalInvestment(options, investmentType);

  const interestPerAnnum: number[] = [];
  const interestMatrix = new Map<string, number[]>();

  let prevBalance: number = principal;
  let currentBalance: number = principal;
  let contributionThisYear = amountPerAnnum;

  for (let i = 0; i < years; i++) {
    const monthlyBalance: number[] = [];

    if (i > 0) {
      const currentMonthsInterest = interestMatrix.get(`${i}`);
      if (!currentMonthsInterest) throw new Error("Invalid interestMatrix");

      const result = currentMonthsInterest[paymentsPerAnnum - 1];
      if (!result) throw new Error("Invalid interestMatrix");

      prevBalance = result;
    }

    // Adjust contributions once a year, from the 2nd year
    if (i >= 1 && contributionPerAnnumChange) contributionThisYear *= 1 + contributionPerAnnumChange / 100;

    const interestThisYear = prevBalance * rate;
    const interestParts: number[] = [];

    if (!accrualOfPaymentsPerAnnum) interestPerAnnum.push(interestThisYear);

    for (let p = 0; p < paymentsPerAnnum; p++) {
      if (accrualOfPaymentsPerAnnum) {
        const newBalanceWithAccrual = prevBalance + contributionThisYear / paymentsPerAnnum;
        const interest = newBalanceWithAccrual * ratePerPeriod;
        prevBalance = prevBalance + interest + contributionThisYear / paymentsPerAnnum;
        interestParts.push(interest);
      } else {
        const interest = interestThisYear / paymentsPerAnnum;
        prevBalance = prevBalance + interest;
      }

      monthlyBalance.push(Number(prevBalance.toFixed(2)));
    }

    if (accrualOfPaymentsPerAnnum) {
      const totalInterestForYear = interestParts.reduce((a, b) => a + b, 0);
      interestPerAnnum.push(totalInterestForYear);
    }

    interestMatrix.set(`${i + 1}`, monthlyBalance);
  }

  if (currentPositionInYears) {
    const newBalance = interestMatrix.get(`${currentPositionInYears}`);
    if (!newBalance) throw new Error("Invalid currentPositionInYears");

    const result = newBalance[paymentsPerAnnum - 1];
    if (!result) throw new Error("Invalid currentPositionInYears");

    currentBalance = result;
  }

  const totalInterest = interestPerAnnum.reduce((a, b) => a + b, 0);

  function getEndBalance() {
    if (accrualOfPaymentsPerAnnum) {
      const balance = interestMatrix.get(`${years}`);
      if (!balance) throw new Error("Invalid endBalance");

      const result = balance[paymentsPerAnnum - 1];
      if (!result) throw new Error("Invalid endBalance");

      return result;
    } else {
      const contributionTotal = calcTotalContributions(amountPerAnnum, years, contributionPerAnnumChange);
      return principal * multiplierTotal + contributionTotal;
    }
  }

  const endBalance = getEndBalance();

  const result: CompoundInterestResult = {
    principal,
    rate,
    years,
    currentPositionInYears: currentPositionInYears || 0,
    paymentsPerAnnum,
    totalPayments,
    ratePerPeriod,
    multiplierTotal,
    multiplierPerPeriod,
    totalInvestment,
    currentBalance,
    endBalance,
    accrualOfPaymentsPerAnnum,
    // this is the interest accrued not the total interest paid
    interestMatrix,
    interestPerAnnum,
    totalInterest,
    investmentType
  };

  if ("debtRepayment" in options) {
    if (options.debtRepayment.type === "interestOnly") {
      const resultWithDebt: DebtRepaymentResult = {
        ...result,
        totalEquity: endBalance - principal,
        remainingDebt: principal,
        interestPayments: calcInterestPayments(principal, options.debtRepayment.interestRate, paymentsPerAnnum),
        netInvestment: endBalance - totalInvestment - principal
      };
      return resultWithDebt;
    }

    if (options.debtRepayment.type === "repayment") {
      const resultWithDebt: DebtRepaymentResult = {
        ...result,
        totalEquity: endBalance,
        remainingDebt: 0,
        totalDebtPaid: totalInvestment - principal,
        monthlyRepaymentAmount: PMT(options.debtRepayment.interestRate / 100 / 12, years * 12, principal, 0, 0),
        netInvestment: endBalance - totalInvestment
      };
      return resultWithDebt;
    }
  }

  return result;
};
