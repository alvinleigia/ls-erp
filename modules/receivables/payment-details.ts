export const paymentMethodLabels:Record<string,string>={BANK_TRANSFER:'Bank transfer',UPI:'UPI',CARD:'Card',CASH:'Cash',CHEQUE:'Cheque',OTHER:'Other'}
export const transferTypeLabels:Record<string,string>={NEFT:'NEFT',RTGS:'RTGS',IMPS:'IMPS',WIRE:'Wire transfer',DD:'Demand draft'}
export function paymentMethodLabel(method:string,transferType:string){return transferTypeLabels[transferType]||paymentMethodLabels[method]||method}

export function needsPaymentReview(original: string, corrected: string, today: string, documents: number, closed: boolean, oldMethod?: string, method?: string) {
  // No period-close ledger is available. Treat earlier months conservatively.
  return oldMethod !== method || closed || documents > 0 || [original, corrected].some(value => value.slice(0, 7) !== today.slice(0, 7))
}
