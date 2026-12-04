// Completeness rating for a review. Soft signal — never blocks publishing.
// 1 ⭐ : the bare minimum (any body)
// 2 ⭐ : has either prose or visuals
// 3 ⭐ : has BOTH meaningful prose AND images

export function completenessStars(opts: {
  bodyLength: number;
  imageCount: number;
  tagCount?: number;
}): 1 | 2 | 3 {
  const longProse = opts.bodyLength >= 120;
  const hasImages = opts.imageCount >= 1;
  const hasTags = (opts.tagCount ?? 0) >= 1;
  if (longProse && hasImages) return 3;
  if (longProse || (hasImages && hasTags) || (hasImages && opts.bodyLength >= 40))
    return 2;
  return 1;
}

export function isQuickReview(opts: {
  bodyLength: number;
  imageCount: number;
}): boolean {
  // Threshold matched to /r/[slug] split: anything below counts as a quick review.
  return opts.bodyLength < 80 && opts.imageCount === 0;
}
