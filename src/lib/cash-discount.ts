// Client-safe cash discount rules, shared by the registration summary and
// invoice creation so both always agree.
// - Monthly plan: $5 off per enrolled class (monthly renewals use the same rate).
// - Semester plan: $10 off per enrolled class.
import { CASH_DISCOUNT_PER_CLASS_CENTS } from "@/lib/business";

export const SEMESTER_CASH_DISCOUNT_PER_CLASS_CENTS = 1000;

export type TuitionPlan = "monthly" | "semester";

export function cashDiscountPerClassCents(plan: TuitionPlan): number {
  return plan === "semester" ? SEMESTER_CASH_DISCOUNT_PER_CLASS_CENTS : CASH_DISCOUNT_PER_CLASS_CENTS;
}

export function cashDiscountTotalCents(plan: TuitionPlan, classCount: number, cashPayment: boolean): number {
  if (!cashPayment || classCount <= 0) return 0;
  return cashDiscountPerClassCents(plan) * classCount;
}
