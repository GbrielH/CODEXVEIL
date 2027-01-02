const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

/** Só a relação autorizada pelo banco pode acrescentar o saldo à ficha. */
export function withCpIp(sheet: unknown, account: { balance: number } | null | undefined): unknown {
  if (!isRecord(sheet)) return sheet;
  if (!account && !('improvementPoints' in sheet) && !('ipTarget' in sheet)) return sheet;
  const { improvementPoints: _old, ipTarget: _target, ...visible } = sheet;
  return account ? { ...visible, improvementPoints: account.balance } : visible;
}

/** O cliente antigo não conhece ipTarget. O banco confere o preço antes de aceitar. */
export function cpIpWrite(sheet: unknown): unknown {
  if (!isRecord(sheet) || !isRecord(sheet.humanity)) return sheet;
  const { improvementPoints, ipTarget: _target, ...rest } = sheet;
  return improvementPoints === undefined ? rest : { ...rest, ipTarget: improvementPoints };
}
