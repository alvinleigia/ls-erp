"use client"

import * as React from "react"
import { CalendarIcon } from "lucide-react"
import { useDateFormatter } from "@/hooks/use-date-formatter"
import { displayInputDate, inputDateFormat, parseInputDate } from "@/lib/date-input"
import { cn } from "@/lib/utils"

type Props = React.ComponentProps<"input"> & {
  onDateCommit?: (iso: string) => void
}

export function DateInput({ value, defaultValue, onChange, onDateCommit, className, disabled, readOnly,
  min, max, step, name, form, required, ...props }: Props) {
  const { configuredDateFormat } = useDateFormatter()
  const iso = String(value ?? defaultValue ?? "")
  const picker = React.useRef<HTMLInputElement>(null)
  const text = React.useRef<HTMLInputElement>(null)
  const [draft, setDraft] = React.useState<{ original: string; format: string; text: string } | null>(null)
  // A delayed settings response must never reinterpret an unfinished date.
  const editing = draft?.original === iso
  const format = editing ? draft.format : inputDateFormat(configuredDateFormat)
  const shown = editing ? draft.text : displayInputDate(iso, format)
  const parsed = parseInputDate(shown, format)
  const hint = format.toUpperCase()
  const error = parsed === null ? "Enter a valid date (" + hint + ")."
    : parsed && typeof min === "string" && min && parsed < min ? "Earliest date is " + displayInputDate(min, format) + "."
    : parsed && typeof max === "string" && max && parsed > max ? "Latest date is " + displayInputDate(max, format) + "."
    : ""
  const [touched, setTouched] = React.useState(false)
  const showError = !!error && (touched || shown.length >= format.length)
  const errorId = React.useId()

  React.useLayoutEffect(() => {
    text.current?.setCustomValidity(error)
  }, [error])

  function typeDate(raw: string) {
    const control = picker.current
    if (!control) return
    const next = parseInputDate(raw, format)
    if (onDateCommit || (next === null && control.form)) {
      setDraft({ original: iso, format, text: raw })
      return
    }
    // Dialog actions outside forms cannot rely on native submit validation.
    // Clear their previous value while the user types an incomplete date.
    setDraft(next === null ? { original: "", format, text: raw } : null)
    if ((next ?? "") === iso) return
    // Dispatch from the real date control so every existing handler reads ISO
    // from both target and currentTarget, including range and validity checks.
    control.valueAsNumber = next ? Date.parse(next + "T00:00:00Z") : NaN
    control.dispatchEvent(new Event("input", { bubbles: true }))
  }

  return (
    <span className="block min-w-0">
      <span className={cn("relative block h-9 w-full", className)}>
        <input
          {...props}
          type="text"
          ref={text}
          form={form}
          className="erp-field h-full w-full py-1 pr-9 disabled:pointer-events-none"
          value={shown}
          autoComplete="off"
          placeholder={hint}
          data-slot="input"
          title={hint}
          aria-invalid={showError || props["aria-invalid"]}
          aria-describedby={showError ? errorId : props["aria-describedby"]}
          disabled={disabled}
          required={required}
          readOnly={readOnly}
          onFocus={event => { setTouched(false); props.onFocus?.(event) }}
          onInvalid={() => setTouched(true)}
          onChange={event => typeDate(event.currentTarget.value)}
          onBlur={event => {
            setTouched(true)
            if (onDateCommit && !error && parsed !== null) {
              setDraft(null)
              if (parsed && parsed !== iso) onDateCommit(parsed)
            }
            props.onBlur?.(event)
          }}
          onKeyDown={event => {
            props.onKeyDown?.(event)
            if (event.key === "Escape" && editing) {
              event.preventDefault()
              event.stopPropagation()
              setDraft(null)
            }
          }}
        />
        <input
          ref={picker}
          type="date"
          form={form}
          name={name}
          min={min}
          max={max}
          step={step}
          value={iso}
          tabIndex={-1}
          aria-hidden="true"
          disabled={disabled}
          readOnly={readOnly}
          className="pointer-events-none absolute right-0 top-0 h-full w-8 opacity-0"
          onInvalid={event => {
            event.preventDefault()
            if (text.current && !error) {
              text.current.setCustomValidity(event.currentTarget.validationMessage)
              text.current.reportValidity()
              text.current.setCustomValidity("")
            }
          }}
          onChange={event => {
            setDraft(null)
            if (onDateCommit) onDateCommit(event.currentTarget.value)
            else onChange?.(event)
          }}
        />
        <button
          type="button"
          aria-label="Open calendar"
          disabled={disabled || readOnly}
          className="absolute right-0 top-0 flex h-full w-9 items-center justify-center rounded-md disabled:opacity-50"
          onClick={() => {
            const control = picker.current
            if (!control) return
            if (control.showPicker) control.showPicker()
            else control.click()
          }}
        >
          <CalendarIcon className="size-4" aria-hidden="true" />
        </button>
      </span>
      {showError && <span id={errorId} role="alert" className="block text-xs text-destructive">{error}</span>}
    </span>
  )
}
