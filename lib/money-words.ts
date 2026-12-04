// Presentation only: read the canonical decimal string without floating-point
// conversion, rounding, currency conversion or changes to the recorded amount.
const small = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"]
const tens = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"]
function underThousand(value: bigint): string {
  const n = Number(value)
  if (n < 20) return small[n]
  if (n < 100) return tens[Math.floor(n / 10)] + (n % 10 ? "-" + small[n % 10] : "")
  return small[Math.floor(n / 100)] + " hundred" + (n % 100 ? " " + underThousand(BigInt(n % 100)) : "")
}
function integerWords(value: bigint, indian: boolean): string {
  const scales: [bigint, string][] = indian
    ? [[BigInt("10000000"), "crore"], [BigInt("100000"), "lakh"], [BigInt("1000"), "thousand"]]
    : [[BigInt("1000000000000000000"), "quintillion"], [BigInt("1000000000000000"), "quadrillion"], [BigInt("1000000000000"), "trillion"], [BigInt("1000000000"), "billion"], [BigInt("1000000"), "million"], [BigInt("1000"), "thousand"]]
  for (const [scale, name] of scales) if (value >= scale) return integerWords(value / scale, indian) + " " + name + (value % scale ? " " + integerWords(value % scale, indian) : "")
  return underThousand(value)
}
export function amountInWords(value: string, currency: string): string {
  if (!/^\d{1,18}(?:\.\d{1,4})?$/.test(value) || !/^[A-Z]{3}$/.test(currency)) throw new Error("Use a non-negative canonical amount and currency code.")
  const [whole, fraction = ""] = value.split("."), remainder = fraction.replace(/0+$/, ""), indian = currency === "INR"
  const integer = integerWords(BigInt(whole), indian)
  const decimal = !remainder ? "" : indian && remainder.length <= 2
    ? " and " + integerWords(BigInt(remainder.padEnd(2, "0")), false) + " paise"
    : " point " + remainder.split("").map(digit => small[Number(digit)]).join(" ")
  return (indian ? "Indian rupees " : currency + " ") + integer + decimal + " only"
}
