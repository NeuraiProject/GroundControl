/** Only transparent addresses and public transaction IDs belong in push subscriptions. */
export function isSeldonIdentifier(value: unknown): boolean {
  return typeof value === "string" && /^\s*(?:xsel534c4131|xsview1|xsaudit1)/i.test(value);
}
