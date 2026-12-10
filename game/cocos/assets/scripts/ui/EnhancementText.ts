import type { BattleRules, EnhancementId } from "../../generated/core/contracts/index.js";

export function enhancementText(id: EnhancementId, rules: BattleRules["enhancements"]): string {
  const percent = (value: number) => `${Number((value * 100).toFixed(2))}%`;
  const desc: Record<EnhancementId, string> = {
    teamHp: `上场猫最大生命 +${percent(rules.teamHp)}`,
    teamAtk: `上场猫攻击 +${percent(rules.teamAtk)}`,
    teamDef: `上场猫防御 +${rules.teamDef}`,
    openingShield: `开场获得最大生命 ${percent(rules.openingShield)} 的护盾`,
    coreHp: `核心位最大生命 +${percent(rules.coreHp)}`,
    middleAtk: `中层攻击 +${percent(rules.middleAtk)}`,
    backAtk: `后排攻击 +${percent(rules.backAtk)}`,
    backDef: `后排防御 +${rules.backDef}`,
    huntAtk: `捕猎成员攻击 +${percent(rules.huntAtk)}`,
    exploreOffense: `探索成员速度 +${rules.exploreOffense.speed}，攻击 +${percent(rules.exploreOffense.atkPercent)}`,
    guardDef: `警戒成员防御 +${rules.guardDef}`,
    affinityHp: `亲和成员最大生命 +${percent(rules.affinityHp)}`,
    earlyOffense: `前 ${rules.earlyOffense.rounds} 回合全队攻击 +${percent(rules.earlyOffense.atkPercent)}`,
    roundHeal: `第 ${rules.roundHeal.round} 回合末为最低血量比例友军回复 ${percent(rules.roundHeal.hpPercent)} 最大生命`,
    lowHpShield: `首次承伤至 ${percent(rules.lowHpShield.threshold)} 生命或以下，获得 ${percent(rules.lowHpShield.hpPercent)} 最大生命护盾`,
    highestBaseAtk: `开场时基础攻击最高的猫攻击 +${percent(rules.highestBaseAtk)}`,
  };
  return desc[id];
}
