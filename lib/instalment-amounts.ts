// Keep form previews in the same currency units as the posted plan.
export function instalmentAmounts(currency: string) {
  const digits = new Intl.NumberFormat("en",{style:"currency",currency}).resolvedOptions().maximumFractionDigits ?? 2
  const units = (value: string) => {
    const [whole,frac=""] = value.split(".")
    return /^\d{1,12}(\.\d{1,4})?$/.test(value) && !/[1-9]/.test(frac.slice(digits))
      ? BigInt(whole + frac.slice(0,digits).padEnd(digits,"0")) : BigInt(0)
  }
  function money(n: bigint) {
    const s = (n<BigInt(0)?-n:n).toString().padStart(digits+1,"0")
    return (n<BigInt(0)?"-":"")+(digits?s.slice(0,-digits)+"."+s.slice(-digits):s)
  }
  function distribute(total: bigint, weights: bigint[]) {
    const basis = weights.reduce((a,b)=>a+b,BigInt(0))
    let previous = BigInt(0), running = BigInt(0)
    return weights.map(weight=>{
      running+=weight
      const next = basis ? (running*total+basis/BigInt(2))/basis : BigInt(0)
      const amount = money(next-previous)
      previous=next
      return amount
    })
  }
  return { units,money,distribute }
}
