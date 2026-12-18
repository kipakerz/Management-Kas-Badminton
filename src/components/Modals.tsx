import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { calculateEvenShare, localDate, rupiah } from '@/lib/format'
import type { CreateSessionInput, CreateTransactionInput, MemberFormInput } from '@/hooks/useKasData'
import type { MemberRow, TransactionType } from '@/types/database'

const money = 'font-mono font-semibold tabular-nums tracking-[-0.045em] whitespace-nowrap'
const outlineButton =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-line bg-white px-3.5 text-sm font-semibold hover:bg-surface transition-colors disabled:cursor-not-allowed disabled:opacity-60'
const primaryButton =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-action px-4 text-sm font-semibold text-white hover:bg-green-ink transition-colors disabled:cursor-not-allowed disabled:opacity-60'
const dangerOutlineButton =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 text-sm font-semibold text-rose-ink hover:border-rose-ink transition-colors disabled:cursor-not-allowed disabled:opacity-60'
const field = 'min-h-11 w-full rounded-lg border border-line bg-white px-3 text-sm placeholder:text-muted'

export function Modal({
  label,
  onClose,
  children,
}: {
  label: string
  onClose: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    ref.current?.showModal()
  }, [])

  return (
    <dialog
      ref={ref}
      aria-labelledby="judul-dialog"
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
      className="fixed inset-x-0 top-auto bottom-0 m-0 ml-auto max-h-[90dvh] w-full max-w-none overflow-y-auto rounded-t-2xl border border-line bg-white text-ink backdrop:bg-zinc-900/35 sm:inset-y-0 sm:right-0 sm:left-auto sm:my-0 sm:h-dvh sm:max-h-none sm:w-[480px] sm:rounded-none"
    >
      <div className="min-h-full p-5 sm:p-7">
        <div className="mb-6 flex items-center justify-between gap-3">
          <h2 id="judul-dialog" className="text-2xl font-semibold tracking-tight">
            {label}
          </h2>
          <button
            type="button"
            aria-label="Tutup"
            onClick={onClose}
            className="grid size-11 place-items-center rounded-lg hover:bg-surface"
          >
            <svg
              aria-hidden="true"
              width={20}
              height={20}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m6 6 12 12M18 6 6 18" />
            </svg>
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

export function NewSessionForm({
  members,
  onSubmit,
}: {
  members: MemberRow[]
  onSubmit: (input: CreateSessionInput) => Promise<{ error?: string }>
}) {
  const activeMembers = useMemo(() => members.filter((m) => m.is_active), [members])
  const [selected, setSelected] = useState<string[]>([])
  const [shuttleCost, setShuttleCost] = useState('')
  const [otherCost, setOtherCost] = useState('0')
  const [notes, setNotes] = useState('')
  const [customAmounts, setCustomAmounts] = useState<Record<string, string>>({})
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const shuttleNum = Math.max(0, Number(shuttleCost) || 0)
  const otherNum = Math.max(0, Number(otherCost) || 0)
  const totalCost = shuttleNum + otherNum
  const autoShare = calculateEvenShare(totalCost, selected.length)

  function toggleMember(memberId: string, checked: boolean) {
    setSelected((prev) => (checked ? [...prev, memberId] : prev.filter((id) => id !== memberId)))
    if (!checked) {
      setCustomAmounts((prev) => {
        const next = { ...prev }
        delete next[memberId]
        return next
      })
    }
  }

  function selectAllActive() {
    if (selected.length === activeMembers.length) {
      setSelected([])
      setCustomAmounts({})
    } else {
      setSelected(activeMembers.map((m) => m.id))
    }
  }

  function getAmountFor(memberId: string): number {
    if (memberId in customAmounts) {
      const parsed = Number(customAmounts[memberId])
      return Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed) : 0
    }
    return autoShare
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    const data = new FormData(event.currentTarget)
    const location = String(data.get('location') ?? '').trim()
    const date = String(data.get('date') ?? '')
    if (!location || !date || selected.length === 0 || totalCost <= 0) {
      setError('Lengkapi lokasi, tanggal, biaya, dan minimal satu peserta.')
      return
    }

    setSubmitting(true)
    const result = await onSubmit({
      date,
      location,
      shuttlecock_cost: Math.round(shuttleNum),
      other_cost: Math.round(otherNum),
      notes: notes.trim() || null,
      participants: selected.map((memberId) => ({
        member_id: memberId,
        amount_due: getAmountFor(memberId),
      })),
    })
    setSubmitting(false)
    if (result.error) {
      setError(result.error)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <p className="text-sm leading-relaxed text-muted">
        Masukkan detail sesi untuk membagi biaya kok dan mencatat pembayaran peserta.
      </p>

      {error && (
        <p className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-ink">
          {error}
        </p>
      )}

      <label className="block space-y-2 text-sm font-medium">
        <span>Lokasi GOR</span>
        <input
          name="location"
          required
          pattern=".*\S.*"
          maxLength={80}
          placeholder="Contoh: GOR Bulutangkis Bintang"
          className={field}
        />
      </label>

      <label className="block space-y-2 text-sm font-medium">
        <span>Tanggal sesi</span>
        <input type="date" name="date" defaultValue={localDate()} required className={field} />
      </label>

      <div className="grid grid-cols-2 gap-3">
        <label className="space-y-2 text-sm font-medium">
          <span>Biaya kok (Rp)</span>
          <input
            type="number"
            min="0"
            max="100000000"
            required
            value={shuttleCost}
            onChange={(e) => setShuttleCost(e.target.value)}
            placeholder="150000"
            className={field}
          />
        </label>
        <label className="space-y-2 text-sm font-medium">
          <span>Biaya lain (Rp)</span>
          <input
            type="number"
            min="0"
            max="100000000"
            value={otherCost}
            onChange={(e) => setOtherCost(e.target.value)}
            placeholder="0"
            className={field}
          />
        </label>
      </div>

      <label className="block space-y-2 text-sm font-medium">
        <span>Catatan (opsional)</span>
        <input
          type="text"
          maxLength={160}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Contoh: 2 slop kok + lapangan 2 jam"
          className={field}
        />
      </label>

      <fieldset>
        <div className="mb-2 flex items-center justify-between gap-2">
          <legend className="text-sm font-medium">Peserta ({selected.length})</legend>
          {activeMembers.length > 0 && (
            <button
              type="button"
              onClick={selectAllActive}
              className="text-xs font-semibold text-green-ink hover:underline"
            >
              {selected.length === activeMembers.length ? 'Batal pilih semua' : 'Pilih semua aktif'}
            </button>
          )}
        </div>
        {activeMembers.length === 0 ? (
          <p className="rounded-lg border border-line bg-surface p-3 text-sm text-muted">
            Belum ada anggota aktif. Tambahkan anggota di halaman Anggota terlebih dahulu.
          </p>
        ) : (
          <div className="divide-y divide-line rounded-lg border border-line">
            {activeMembers.map((member) => {
              const isSelected = selected.includes(member.id)
              return (
                <div
                  key={member.id}
                  className="flex min-h-11 items-center justify-between gap-2 px-3 py-1.5 hover:bg-surface"
                >
                  <label className="flex flex-1 cursor-pointer items-center gap-3 text-sm">
                    <input
                      type="checkbox"
                      className="size-4 accent-action"
                      checked={isSelected}
                      onChange={(e) => toggleMember(member.id, e.target.checked)}
                    />
                    <span className="truncate">{member.name}</span>
                  </label>
                  {isSelected && (
                    <input
                      type="number"
                      min="0"
                      max="100000000"
                      aria-label={`Nominal patungan ${member.name}`}
                      value={member.id in customAmounts ? customAmounts[member.id] : String(autoShare)}
                      onChange={(e) =>
                        setCustomAmounts((prev) => ({ ...prev, [member.id]: e.target.value }))
                      }
                      className="h-9 w-28 rounded-md border border-line bg-white px-2 text-right font-mono text-xs font-semibold tabular-nums"
                    />
                  )}
                </div>
              )
            })}
          </div>
        )}
      </fieldset>

      <div className="space-y-1.5 rounded-lg bg-surface p-3 text-sm">
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted">Total biaya sesi</span>
          <strong className={money}>{rupiah(totalCost)}</strong>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted">Rata per orang (otomatis)</span>
          <strong className={money}>{selected.length ? rupiah(autoShare) : '—'}</strong>
        </div>
      </div>

      <button
        type="submit"
        className={`${primaryButton} w-full`}
        disabled={submitting || !selected.length || totalCost <= 0}
      >
        {submitting ? 'Menyimpan…' : 'Buat Sesi Baru'}
      </button>
    </form>
  )
}

export function NewTransactionForm({
  members,
  onSubmit,
}: {
  members: MemberRow[]
  onSubmit: (input: CreateTransactionInput) => Promise<{ error?: string }>
}) {
  const [type, setType] = useState<TransactionType>('expense')
  const [date, setDate] = useState(localDate())
  const [category, setCategory] = useState('Perlengkapan')
  const [description, setDescription] = useState('')
  const [amount, setAmount] = useState('')
  const [memberId, setMemberId] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const presets =
    type === 'income'
      ? ['Iuran', 'Patungan', 'Donasi', 'Lainnya']
      : ['Perlengkapan', 'Lapangan', 'Konsumsi', 'Lainnya']

  function switchType(next: TransactionType) {
    setType(next)
    setCategory(next === 'income' ? 'Iuran' : 'Perlengkapan')
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    const numericAmount = Math.round(Number(amount) || 0)
    if (!description.trim() || !category.trim() || numericAmount <= 0) {
      setError('Lengkapi keterangan, kategori, dan nominal yang valid.')
      return
    }

    setSubmitting(true)
    const res = await onSubmit({
      date,
      type,
      category: category.trim(),
      description: description.trim(),
      amount: numericAmount,
      member_id: memberId || null,
    })
    setSubmitting(false)
    if (res.error) setError(res.error)
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <p className="text-sm leading-relaxed text-muted">
        Catat pemasukan atau pengeluaran manual seperti pembelian stok kok atau sewa lapangan.
      </p>

      {error && (
        <p className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-ink">
          {error}
        </p>
      )}

      <div className="grid grid-cols-2 gap-2 rounded-lg border border-line bg-surface p-1">
        {(
          [
            { value: 'expense', label: 'Pengeluaran' },
            { value: 'income', label: 'Pemasukan' },
          ] as const
        ).map((item) => (
          <button
            key={item.value}
            type="button"
            aria-pressed={type === item.value}
            onClick={() => switchType(item.value)}
            className={`min-h-10 rounded-md text-sm font-semibold transition-colors ${
              type === item.value
                ? 'border border-line bg-white text-ink'
                : 'border border-transparent text-muted hover:text-ink'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <label className="block space-y-2 text-sm font-medium">
        <span>Tanggal</span>
        <input
          type="date"
          required
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className={field}
        />
      </label>

      <label className="block space-y-2 text-sm font-medium">
        <span>Kategori</span>
        <input
          type="text"
          required
          maxLength={40}
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          placeholder="Contoh: Perlengkapan"
          className={field}
        />
        <div className="flex flex-wrap gap-1.5 pt-1">
          {presets.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setCategory(preset)}
              className={`rounded-md border px-2 py-1 text-xs font-medium transition-colors ${
                category === preset
                  ? 'border-action bg-emerald-50 text-green-ink'
                  : 'border-line bg-surface text-muted hover:text-ink'
              }`}
            >
              {preset}
            </button>
          ))}
        </div>
      </label>

      <label className="block space-y-2 text-sm font-medium">
        <span>Keterangan</span>
        <input
          type="text"
          required
          pattern=".*\S.*"
          maxLength={120}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder={type === 'expense' ? 'Contoh: Beli 2 Slop Kok' : 'Contoh: Iuran Kas Bulanan'}
          className={field}
        />
      </label>

      <label className="block space-y-2 text-sm font-medium">
        <span>Nominal (Rp)</span>
        <input
          type="number"
          min="1"
          max="1000000000"
          required
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="150000"
          className={field}
        />
      </label>

      <label className="block space-y-2 text-sm font-medium">
        <span>Atas nama anggota (opsional)</span>
        <select value={memberId} onChange={(e) => setMemberId(e.target.value)} className={field}>
          <option value="">— Kas Klub / Umum —</option>
          {members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
      </label>

      <button type="submit" className={`${primaryButton} w-full`} disabled={submitting}>
        {submitting ? 'Menyimpan…' : 'Simpan Transaksi'}
      </button>
    </form>
  )
}

export function MemberForm({
  initial,
  onSubmit,
  onDelete,
}: {
  initial?: MemberRow | null
  onSubmit: (input: MemberFormInput) => Promise<{ error?: string }>
  onDelete?: () => Promise<{ error?: string }>
}) {
  const [name, setName] = useState(initial?.name ?? '')
  const [phone, setPhone] = useState(initial?.phone ?? '')
  const [isActive, setIsActive] = useState(initial?.is_active ?? true)
  const [submitting, setSubmitting] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    if (!name.trim()) {
      setError('Nama anggota wajib diisi.')
      return
    }
    setSubmitting(true)
    const res = await onSubmit({
      name: name.trim(),
      phone: phone.trim() || null,
      is_active: isActive,
    })
    setSubmitting(false)
    if (res.error) setError(res.error)
  }

  async function handleDelete() {
    if (!onDelete) return
    setError(null)
    setSubmitting(true)
    const res = await onDelete()
    setSubmitting(false)
    if (res.error) setError(res.error)
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <p className="text-sm leading-relaxed text-muted">
        {initial
          ? 'Perbarui data anggota atau nonaktifkan jika sedang tidak rutin bermain.'
          : 'Tambahkan anggota baru agar dapat dipilih saat membuat sesi main.'}
      </p>

      {error && (
        <p className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-ink">
          {error}
        </p>
      )}

      <label className="block space-y-2 text-sm font-medium">
        <span>Nama lengkap</span>
        <input
          type="text"
          required
          pattern=".*\S.*"
          maxLength={80}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Contoh: Andi Rahman"
          className={field}
        />
      </label>

      <label className="block space-y-2 text-sm font-medium">
        <span>Nomor WhatsApp / HP (opsional)</span>
        <input
          type="tel"
          maxLength={30}
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="Contoh: 081234567890"
          className={field}
        />
      </label>

      <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-line px-3 text-sm font-medium">
        <input
          type="checkbox"
          className="size-4 accent-action"
          checked={isActive}
          onChange={(e) => setIsActive(e.target.checked)}
        />
        Anggota aktif
      </label>

      <button type="submit" className={`${primaryButton} w-full`} disabled={submitting}>
        {submitting ? 'Menyimpan…' : initial ? 'Simpan Perubahan' : 'Tambah Anggota'}
      </button>

      {initial && onDelete && (
        <div className="border-t border-line pt-4">
          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className={`${dangerOutlineButton} w-full`}
              disabled={submitting}
            >
              Hapus Anggota
            </button>
          ) : (
            <div className="space-y-2 rounded-lg border border-rose-200 bg-rose-50 p-3">
              <p className="text-xs leading-relaxed text-rose-ink">
                Yakin ingin menghapus <strong>{initial.name}</strong>? Riwayat partisipasi sesinya
                juga akan ikut terhapus.
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className={`${outlineButton} flex-1`}
                  disabled={submitting}
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleDelete}
                  className={`${dangerOutlineButton} flex-1 bg-white`}
                  disabled={submitting}
                >
                  Ya, Hapus
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </form>
  )
}

export function AdminAuthForm({
  userEmail,
  isConfigured,
  onSignIn,
  onSignOut,
}: {
  userEmail: string | null
  isConfigured: boolean
  onSignIn: (email: string, password: string) => Promise<{ error: string | null }>
  onSignOut: () => Promise<{ error: string | null }>
}) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setSubmitting(true)
    const res = await onSignIn(email, password)
    setSubmitting(false)
    if (res.error) setError(res.error)
  }

  async function handleLogout() {
    setError(null)
    setSubmitting(true)
    const res = await onSignOut()
    setSubmitting(false)
    if (res.error) setError(res.error)
  }

  if (userEmail) {
    return (
      <div className="space-y-5">
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm">
          <p className="font-semibold text-green-ink">Masuk sebagai Admin</p>
          <p className="mt-1 break-all text-muted">{userEmail}</p>
        </div>
        <p className="text-sm leading-relaxed text-muted">
          Anda memiliki akses penuh untuk membuat sesi main, mengubah status pembayaran, mencatat
          transaksi, dan mengelola daftar anggota.
        </p>
        {error && (
          <p className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-ink">
            {error}
          </p>
        )}
        <button
          type="button"
          onClick={handleLogout}
          disabled={submitting}
          className={`${dangerOutlineButton} w-full`}
        >
          {submitting ? 'Memproses…' : 'Keluar (Logout)'}
        </button>
      </div>
    )
  }

  return (
    <form onSubmit={handleLogin} className="space-y-5">
      <p className="text-sm leading-relaxed text-muted">
        Masuk dengan akun admin Supabase untuk membuat sesi baru, menandai pembayaran lunas, dan
        mencatat kas klub.
      </p>

      {!isConfigured && (
        <p className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-ink">
          Environment variable <code>VITE_SUPABASE_URL</code> dan{' '}
          <code>VITE_SUPABASE_ANON_KEY</code> belum diatur.
        </p>
      )}

      {error && (
        <p className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-ink">
          {error}
        </p>
      )}

      <label className="block space-y-2 text-sm font-medium">
        <span>Email Admin</span>
        <input
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="admin@kasshuttle.id"
          className={field}
        />
      </label>

      <label className="block space-y-2 text-sm font-medium">
        <span>Kata Sandi</span>
        <input
          type="password"
          required
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••••"
          className={field}
        />
      </label>

      <button
        type="submit"
        className={`${primaryButton} w-full`}
        disabled={submitting || !isConfigured}
      >
        {submitting ? 'Memverifikasi…' : 'Masuk sebagai Admin'}
      </button>
    </form>
  )
}
