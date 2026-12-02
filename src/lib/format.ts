export function formatMoney(m: { amount: string; currencyCode: string }) {
  return new Intl.NumberFormat("en-GB", { style: "currency", currency: m.currencyCode }).format(Number(m.amount));
}
