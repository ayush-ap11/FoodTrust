import type { PhotoCategoryId, PhotoEvidence } from '../../../types/premises';

export function findLinkedPhotosForQuestion(
  relatedCategories: PhotoCategoryId[],
  photos: PhotoEvidence[]
): PhotoEvidence[] {
  if (relatedCategories.length === 0 || photos.length === 0) return [];
  const catSet = new Set(relatedCategories);
  return photos.filter((p) => catSet.has(p.category));
}
