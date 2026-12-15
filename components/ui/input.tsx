import * as React from "react"

import { DateInput } from "./date-input"
import { cn } from "@/lib/utils"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  if (type === "date") return <DateInput {...props} className={className} />
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "erp-field h-9 w-full py-1 selection:bg-primary selection:text-primary-foreground file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground disabled:pointer-events-none",
        className
      )}
      {...props}
    />
  )
}

export { Input }
