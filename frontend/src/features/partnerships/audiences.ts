export type PartnershipAudience = 'universities' | 'schools';

export const INITIAL_AUDIENCE: PartnershipAudience = 'universities';

/** Partnership audience.address stays on the partnerships path. */
export function partnershipsPath(locale: 'en' | 'ar'): string {
  return `/${locale}/partnerships`;
}

export function switchAudience(
  current: PartnershipAudience,
  next: PartnershipAudience,
): PartnershipAudience {
  return next === 'schools' || next === 'universities' ? next : current;
}
