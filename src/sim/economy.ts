/** Pure transitions; the owning stage removes entities before applying rewards again. */
export function spendMoney(money: number, cost: number): number {
  if (money < cost) throw new Error('money: insufficient funds at commit');
  return money - cost;
}

export function awardBounty(money: number, bounty: number): number {
  return money + bounty;
}

export function applyLeak(baseDurability: number, leakDamage: number): number {
  return Math.max(0, baseDurability - leakDamage);
}
