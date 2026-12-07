export type BmiCategory = 'Underweight' | 'Normal weight' | 'Overweight' | 'Obesity';

export const BMI_DISCLAIMER =
  'BMI is a general screening measure, not a medical diagnosis. It does not distinguish muscle from fat or account for individual circumstances.';

export function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function calculateBmi(weightKg: number, heightCm: number): number | null {
  if (!Number.isFinite(weightKg) || !Number.isFinite(heightCm) || weightKg <= 0 || heightCm <= 0) {
    return null;
  }
  const heightM = heightCm / 100;
  return Math.round((weightKg / (heightM * heightM)) * 100) / 100;
}

export function bmiCategory(bmi: number | null): BmiCategory | null {
  if (bmi === null || !Number.isFinite(bmi)) return null;
  if (bmi < 18.5) return 'Underweight';
  if (bmi < 25) return 'Normal weight';
  if (bmi < 30) return 'Overweight';
  return 'Obesity';
}
