export function calculateAverageMatchRating(ratingSum: number, ratedAppearances: number): number {
  return ratedAppearances > 0 ? ratingSum / ratedAppearances : 0;
}
