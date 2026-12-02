import { z } from "zod"

export const quotationItemMeasureSchema=z.object({quantity:z.string().regex(/^\d{1,12}(\.\d{1,4})?$/).refine(value=>Number(value)>0),unit:z.string().min(1).max(40)}).strict()
export type QuotationItemMeasure=z.infer<typeof quotationItemMeasureSchema>

// Informational price per accepted physical measure, separate from commercial
// quantity/pricing. Integer arithmetic never changes the agreed line amount.
export function quotationMeasuredRate(amount:string,measure:QuotationItemMeasure,commercialQuantity="1"){
 const {quantity,unit}=quotationItemMeasureSchema.parse(measure),[whole,fraction=""]=amount.split("."),digits=fraction.length,precision=Math.max(digits,4),factor=BigInt(10)**BigInt(precision)
 const scaled=(value:string)=>{const [whole,fraction=""]=quotationItemMeasureSchema.shape.quantity.parse(value).split(".");return BigInt(whole)*BigInt(10000)+BigInt(fraction.padEnd(4,"0"))}
 const denominator=scaled(quantity)*scaled(commercialQuantity),numerator=(BigInt(whole)*factor+BigInt(fraction.padEnd(precision,"0")||"0"))*BigInt(100000000),minor=(numerator+denominator/BigInt(2))/denominator
 const belowPrecision=minor===BigInt(0)&&numerator>BigInt(0),display=belowPrecision?BigInt(1):minor
 let decimals=String(display%factor).padStart(precision,"0");while(decimals.length>digits&&decimals.endsWith("0"))decimals=decimals.slice(0,-1)
 return {amount:decimals?`${display/factor}.${decimals}`:String(display/factor),unit,approximate:numerator%denominator!==BigInt(0),...(belowPrecision?{belowPrecision:true}:{})}
}
