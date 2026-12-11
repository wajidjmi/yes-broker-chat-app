import type { MyProfile } from '@yes-broker/schemas';

export interface ProfileCompleteness {
  percent: number;
  /** Agla kya bharna hai (button pe dikhta hai); sab ho gaya to null */
  next: string | null;
}

/** Profile C ka "Profile 80% complete" — naam, role, company (broker/builder), pehli listing */
export function profileCompleteness(user: MyProfile, listingCount: number): ProfileCompleteness {
  const needsCompany = user.role === 'broker' || user.role === 'builder';
  const steps: [done: boolean, hint: string][] = [
    [!!user.name, 'Add your name'],
    [!!user.role, 'Choose your role'],
    ...(needsCompany
      ? ([[!!user.companyName, 'Add your company name']] as [boolean, string][])
      : []),
    [listingCount > 0, 'Post your first property'],
  ];
  const done = steps.filter(([d]) => d).length;
  return {
    percent: Math.round((done / steps.length) * 100),
    next: steps.find(([d]) => !d)?.[1] ?? null,
  };
}
