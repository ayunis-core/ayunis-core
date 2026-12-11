import { Charge } from './charge';

describe('Charge', () => {
  it('converts the EUR cost to credits', () => {
    expect(Charge.of(0.25, 100)).toEqual(new Charge(0.25, 25));
  });

  it('is absent without a cost', () => {
    expect(Charge.of(null, 100)).toBeNull();
  });

  it('keeps the EUR cost without credits when credits per euro is unknown', () => {
    expect(Charge.of(0.25, null)).toEqual(new Charge(0.25, null));
  });
});
