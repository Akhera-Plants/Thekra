/** «لحظة التسجيل» trial: the recommended set is on at first, and «شمسة اليوم» and «سكون» never show together. */

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
}));

import { useLogMomentStore } from '../lib/stores/log-moment-store';

describe('log moment trial', () => {
  it('starts with the recommended ideas on', () => {
    expect(useLogMomentStore.getState().ideas).toEqual({ ink: true, shamsa: true, still: false, fruit: true, wasl: true, moon: false });
  });

  it('turns «شمسة اليوم» off when «سكون» goes on, and back', () => {
    const { setIdea } = useLogMomentStore.getState();
    setIdea('still', true);
    expect(useLogMomentStore.getState().ideas).toMatchObject({ still: true, shamsa: false });
    setIdea('shamsa', true);
    expect(useLogMomentStore.getState().ideas).toMatchObject({ still: false, shamsa: true });
    setIdea('moon', true);
    expect(useLogMomentStore.getState().ideas).toMatchObject({ moon: true, shamsa: true });
  });
});
