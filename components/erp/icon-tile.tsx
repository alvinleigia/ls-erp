import type { LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"

export function IconTile({ icon: Icon, className }: { icon: LucideIcon; className?: string }) {
  return <span aria-hidden="true" className={cn("inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-blue-500/10 text-blue-700 dark:text-blue-300", className)}>
    <Icon className="size-4" />
  </span>
}
