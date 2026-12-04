import {
  getCurrencyDecimals,
  getCurrencyFullName,
} from '../../../../utils/currencyNames.ts'

export function formatPayoutMoney(currency: string, amountText: string) {
  const amountNumber = Number(amountText)
  const amount = Number.isFinite(amountNumber) ? amountNumber : 0
  const decimals = getCurrencyDecimals(currency)
  return `${currency} ${amount.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`
}

export function currencyOptionLabel(code: string) {
  return `${code} - ${getCurrencyFullName(code)}`
}
