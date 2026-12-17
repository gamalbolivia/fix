export type AreaRule = { municipalityId: string; categoryKey: string; areaId: string };

export function routeToArea(categoryKey: string, municipalityId: string, rules: AreaRule[]): string | null {
  return rules.find((r) => r.municipalityId === municipalityId && r.categoryKey === categoryKey)?.areaId ?? null;
}
