import { profileCompleteness } from './profile';

const user = {
  id: 'u',
  phone: '+919876543210',
  name: 'Ramesh',
  role: null,
  companyName: null,
} as const;

describe('profileCompleteness', () => {
  it('naya user: naam hai, role nahi', () => {
    expect(profileCompleteness(user, 0)).toEqual({ percent: 33, next: 'Choose your role' });
  });

  it('broker ko company chahiye', () => {
    expect(profileCompleteness({ ...user, role: 'broker' }, 0)).toEqual({
      percent: 50,
      next: 'Add your company name',
    });
  });

  it('sab poora', () => {
    expect(
      profileCompleteness({ ...user, role: 'broker', companyName: 'Kumar Realty' }, 2),
    ).toEqual({ percent: 100, next: null });
    expect(profileCompleteness({ ...user, role: 'owner' }, 1)).toEqual({
      percent: 100,
      next: null,
    });
  });
});
