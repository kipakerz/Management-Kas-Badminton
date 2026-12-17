const dateFormat = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

const longDateFormat = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})

const monthYearFormat = new Intl.DateTimeFormat('id-ID', {
  month: 'long',
  year: 'numeric',
})

const numberFormat = new Intl.NumberFormat('id-ID')

export function rupiah(value: number): string {
  const safe = Number.isFinite(value) ? Math.round(value) : 0
  return `Rp ${numberFormat.format(safe)}`
}

export function asDate(value: string): Date {
  // Handle both YYYY-MM-DD and ISO timestamps
  if (value.length === 10) {
    return new Date(`${value}T12:00:00`)
  }
  return new Date(value)
}

export function dateLabel(value: string): string {
  return dateFormat.format(asDate(value))
}

export function longDate(date: Date = new Date()): string {
  return longDateFormat.format(date)
}

export function currentMonthLabel(date: Date = new Date()): string {
  return monthYearFormat.format(date)
}

export function localDate(date: Date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function signed(amount: number, type: 'income' | 'expense'): string {
  return `${type === 'income' ? '+' : '−'}${rupiah(Math.abs(amount))}`
}

export function isCurrentMonth(dateStr: string, now: Date = new Date()): boolean {
  const d = asDate(dateStr)
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth()
}

export function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

/**
 * Hitung patungan rata per orang, dibulatkan wajar ke kelipatan Rp 100 terdekat ke atas
 * agar kas tidak kurang, namun tetap bulat rapi.
 */
export function calculateEvenShare(totalCost: number, participantCount: number): number {
  if (participantCount <= 0 || totalCost <= 0) return 0
  const raw = totalCost / participantCount
  if (Number.isInteger(raw)) return raw
  return Math.ceil(raw / 100) * 100
}
