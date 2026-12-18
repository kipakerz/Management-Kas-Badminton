import { useMemo, useRef, useState, type ReactNode } from 'react'
import { AdminAuthForm, MemberForm, Modal, NewSessionForm, NewTransactionForm } from '@/components/Modals'
import { useAuth } from '@/hooks/useAuth'
import { useKasData } from '@/hooks/useKasData'
import {
  currentMonthLabel,
  dateLabel,
  getInitials,
  isCurrentMonth,
  longDate,
  rupiah,
  signed,
} from '@/lib/format'
import { isSupabaseConfigured } from '@/lib/supabase'
import type { MemberRow, SessionParticipantRow, SessionWithParticipants, TransactionRow } from '@/types/database'

const icons = {
  shuttle:
    'M8 15l-2.4 2.4a2.8 2.8 0 004 4L12 19m-4-4L6 4l4-2 3 10m-5 3 4 4 10-7-2-4-9 8m2-4 3-8 4 4',
  home: 'M3 10l9-7 9 7v9a2 2 0 01-2 2H5a2 2 0 01-2-2z M9 21v-7h6v7',
  calendar:
    'M8 3v4m8-4v4M4 10h16M6 5h12a2 2 0 012 2v12a2 2 0 01-2 2H6a2 2 0 01-2-2V7a2 2 0 012-2z',
  ledger: 'M4 7h16m-4-4 4 4-4 4M20 17H4m4-4-4 4 4 4',
  users:
    'M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2m20 0v-2a4 4 0 00-3-4m-2-12a4 4 0 010 8M13 7a4 4 0 11-8 0 4 4 0 018 0z',
  user: 'M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2 M12 11a4 4 0 100-8 4 4 0 000 8z',
  login: 'M13 4h5a2 2 0 012 2v12a2 2 0 01-2 2h-5m-2-12 4 4-4 4m4-4H3',
  wallet:
    'M20 8V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2h12a2 2 0 002-2v-2M4 8h16a1 1 0 011 1v6a1 1 0 01-1 1h-5a4 4 0 010-8m0 4h1',
  down: 'M17 7 7 17m0-8v8h8',
  up: 'M7 17 17 7m-8 0h8v8',
  right: 'M4 12h15m-6-6 6 6-6 6',
  clock: 'M22 12a10 10 0 11-20 0 10 10 0 0120 0z M12 6v6l4 2',
  check: 'm5 12 4 4L19 6',
  plus: 'M12 5v14M5 12h14',
  pin: 'M20 10c0 5-8 11-8 11s-8-6-8-11a8 8 0 1116 0z M15 10a3 3 0 11-6 0 3 3 0 016 0z',
  search: 'm21 21-5-5m2-5a7 7 0 11-14 0 7 7 0 0114 0z',
  close: 'm6 6 12 12M18 6 6 18',
  shield: 'M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11z m-3-10 2 2 4-4',
  trash: 'M3 6h18M8 6V4a1 1 0 011-1h6a1 1 0 011 1v2m2 0v14a2 2 0 01-2 2H8a2 2 0 01-2-2V6h12z',
  edit: 'M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7M18.5 2.5a2.121 2.121 0 113 3L12 15l-4 1 1-4 9.5-9.5z',
  eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z M12 15a3 3 0 100-6 3 3 0 000 6z',
  logout: 'M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4m7 14 5-5-5-5m5 5H9',
}

type IconName = keyof typeof icons

function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="shrink-0"
    >
      <path d={icons[name]} />
    </svg>
  )
}

const nav = [
  { label: 'Ringkasan', icon: 'home' },
  { label: 'Sesi Main', icon: 'calendar' },
  { label: 'Alur Kas', icon: 'ledger' },
  { label: 'Anggota', icon: 'users' },
] as const

type Page = (typeof nav)[number]['label']

type ModalState =
  | { kind: 'new-session' }
  | { kind: 'new-tx' }
  | { kind: 'member'; member?: MemberRow | null }
  | { kind: 'admin' }
  | null

const card = 'rounded-2xl border border-line bg-white'
const money = 'font-mono font-semibold tabular-nums tracking-[-0.045em] whitespace-nowrap'
const outlineButton =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-line bg-white px-3.5 text-sm font-semibold hover:bg-surface transition-colors'
const primaryButton =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-action px-4 text-sm font-semibold text-white hover:bg-green-ink transition-colors disabled:cursor-not-allowed disabled:opacity-60'
const field = 'min-h-11 w-full rounded-lg border border-line bg-white px-3 text-sm placeholder:text-muted'

function Avatar({ name }: { name: string }) {
  return (
    <span
      aria-hidden="true"
      className="grid size-10 shrink-0 place-items-center rounded-full border border-line bg-zinc-100 text-sm font-semibold text-zinc-700"
    >
      {getInitials(name)}
    </span>
  )
}

function StatusBadge({
  paid,
  memberName,
  interactive,
  busy = false,
  quick = false,
  onClick,
}: {
  paid: boolean
  memberName: string
  interactive: boolean
  busy?: boolean
  quick?: boolean
  onClick?: () => void
}) {
  if (!interactive) {
    return (
      <span
        className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold ${
          paid
            ? 'border-emerald-200 bg-emerald-50 text-green-ink'
            : 'border-rose-200 bg-rose-50 text-rose-ink'
        }`}
      >
        {paid && <Icon name="check" size={13} />}
        {paid ? 'Lunas' : 'Belum Bayar'}
      </span>
    )
  }

  return (
    <button
      type="button"
      disabled={busy}
      onClick={onClick}
      aria-pressed={paid}
      aria-label={paid ? `Batalkan pembayaran ${memberName}` : `Tandai ${memberName} lunas`}
      className="group inline-flex min-h-11 shrink-0 items-center rounded-full disabled:cursor-wait disabled:opacity-60"
    >
      <span
        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors ${
          quick
            ? 'border-line bg-white text-zinc-700 group-hover:border-green-ink group-hover:text-green-ink'
            : paid
              ? 'border-emerald-200 bg-emerald-50 text-green-ink group-hover:border-green-ink'
              : 'border-rose-200 bg-rose-50 text-rose-ink group-hover:border-rose-ink'
        }`}
      >
        {(quick || paid) && <Icon name="check" size={13} />}
        {busy ? 'Memproses…' : quick ? 'Tandai Lunas' : paid ? 'Lunas' : 'Belum Bayar'}
      </span>
    </button>
  )
}

function TransactionItem({
  entry,
  memberName,
  ledger = false,
  canDelete = false,
  onDelete,
}: {
  entry: TransactionRow
  memberName?: string | null
  ledger?: boolean
  canDelete?: boolean
  onDelete?: (entry: TransactionRow) => void
}) {
  const incoming = entry.type === 'income'
  return (
    <li className="flex min-h-[70px] items-center gap-3 px-4 py-2.5 sm:px-5">
      <span
        className={`grid size-9 shrink-0 place-items-center rounded-[10px] ${
          incoming ? 'bg-emerald-50 text-green-ink' : 'bg-rose-50 text-rose-ink'
        }`}
      >
        <Icon name={incoming ? 'down' : 'up'} size={18} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{entry.description}</p>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-sm text-muted">
          <span>{dateLabel(entry.date)}</span>
          {memberName ? (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 font-medium text-ink/80">
                <Icon name="user" size={13} />
                a.n. {memberName}
              </span>
            </>
          ) : (
            ledger && (
              <>
                <span aria-hidden="true">·</span>
                <span>Kas Klub</span>
              </>
            )
          )}
          {ledger && <span className="sm:hidden">· {entry.category}</span>}
        </div>
      </div>
      {ledger && (
        <span className="mr-3 hidden shrink-0 rounded-md border border-line bg-surface px-2 py-1 text-xs font-medium text-muted sm:inline">
          {entry.category}
        </span>
      )}
      <span className={`${money} text-sm ${incoming ? 'text-green-ink' : 'text-rose-ink'}`}>
        {signed(entry.amount, entry.type)}
      </span>
      {canDelete && onDelete && (
        <button
          type="button"
          aria-label={`Hapus transaksi ${entry.description}`}
          onClick={() => onDelete(entry)}
          className="grid size-9 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-rose-50 hover:text-rose-ink"
        >
          <Icon name="trash" size={16} />
        </button>
      )}
    </li>
  )
}

function SectionTitle({
  title,
  icon,
  children,
}: {
  title: string
  icon: IconName
  children?: ReactNode
}) {
  return (
    <div className="mb-3 flex min-h-11 items-center justify-between gap-2">
      <h2 className="flex items-center gap-2.5 text-[18px] font-semibold tracking-tight">
        <span className="text-muted">
          <Icon name={icon} size={19} />
        </span>
        {title}
        {children}
      </h2>
    </div>
  )
}

export default function App() {
  const { user, isAdmin, signIn, signOut } = useAuth()
  const {
    members,
    sessions,
    transactions,
    loading,
    error,
    busyParticipantIds,
    refetch,
    createSession,
    deleteSession,
    toggleParticipantPaid,
    createTransaction,
    deleteTransaction,
    createMember,
    updateMember,
    deleteMember,
  } = useKasData()

  const [page, setPage] = useState<Page>('Ringkasan')
  const [activeId, setActiveId] = useState<string>('')
  const [modal, setModal] = useState<ModalState>(null)
  const [filter, setFilter] = useState<'Semua' | 'Masuk' | 'Keluar'>('Semua')
  const [search, setSearch] = useState('')
  const [memberSearch, setMemberSearch] = useState('')
  const [sessionSearch, setSessionSearch] = useState('')
  const [loggingOut, setLoggingOut] = useState(false)
  const [notice, setNotice] = useState('')
  const [actionError, setActionError] = useState<string | null>(null)
  const [confirmDeleteSessionId, setConfirmDeleteSessionId] = useState<string | null>(null)
  const trigger = useRef<HTMLElement | null>(null)

  const today = useMemo(() => new Date(), [])
  const monthLabel = useMemo(() => currentMonthLabel(today), [today])

  const memberById = useMemo(
    () => Object.fromEntries(members.map((m) => [m.id, m])) as Record<string, MemberRow>,
    [members],
  )

  const activeSession: SessionWithParticipants | undefined = useMemo(
    () => sessions.find((s) => s.id === activeId) ?? sessions[0],
    [sessions, activeId],
  )

  // Dashboard metrics
  const { balance, monthIncome, monthExpense } = useMemo(() => {
    let totalIn = 0
    let totalOut = 0
    let mIn = 0
    let mOut = 0
    for (const tx of transactions) {
      if (tx.type === 'income') {
        totalIn += tx.amount
        if (isCurrentMonth(tx.date, today)) mIn += tx.amount
      } else {
        totalOut += tx.amount
        if (isCurrentMonth(tx.date, today)) mOut += tx.amount
      }
    }
    return { balance: totalIn - totalOut, monthIncome: mIn, monthExpense: mOut }
  }, [transactions, today])

  const unpaidList = useMemo(() => {
    const items: Array<{
      session: SessionWithParticipants
      participant: SessionParticipantRow
      member: MemberRow
    }> = []
    for (const session of sessions) {
      for (const participant of session.participants) {
        if (!participant.is_paid) {
          const member = memberById[participant.member_id]
          if (member) {
            items.push({ session, participant, member })
          }
        }
      }
    }
    return items
  }, [sessions, memberById])

  const recentTransactions = useMemo(() => transactions.slice(0, 5), [transactions])

  const visibleTransactions = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('id-ID')
    return transactions.filter((tx) => {
      if (filter === 'Masuk' && tx.type !== 'income') return false
      if (filter === 'Keluar' && tx.type !== 'expense') return false
      if (!query) return true
      const memberName = tx.member_id ? (memberById[tx.member_id]?.name ?? '') : 'Kas Klub'
      const haystack = `${tx.description} ${tx.category} ${memberName} ${dateLabel(tx.date)} ${rupiah(tx.amount)}`.toLocaleLowerCase(
        'id-ID',
      )
      return haystack.includes(query)
    })
  }, [transactions, filter, search, memberById])

  // Member statistics: total contribution & total arrears
  const memberStats = useMemo(() => {
    const contribution = new Map<string, number>()
    const arrears = new Map<string, { amount: number; count: number }>()

    for (const tx of transactions) {
      if (tx.type === 'income' && tx.member_id) {
        contribution.set(tx.member_id, (contribution.get(tx.member_id) ?? 0) + tx.amount)
      }
    }

    for (const session of sessions) {
      for (const p of session.participants) {
        if (!p.is_paid) {
          const current = arrears.get(p.member_id) ?? { amount: 0, count: 0 }
          arrears.set(p.member_id, {
            amount: current.amount + p.amount_due,
            count: current.count + 1,
          })
        }
      }
    }

    return { contribution, arrears }
  }, [transactions, sessions])

  function navigate(next: Page) {
    setPage(next)
    setConfirmDeleteSessionId(null)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }

  function openModal(next: Exclude<ModalState, null>) {
    if (!isAdmin && next.kind !== 'admin') return
    trigger.current = document.activeElement as HTMLElement
    setActionError(null)
    setModal(next)
  }

  async function handleHeaderLogout() {
    setLoggingOut(true)
    const res = await signOut()
    setLoggingOut(false)
    if (res.error) {
      setActionError(res.error)
      return
    }
    setNotice('Berhasil keluar dari mode admin.')
  }

  function closeModal() {
    setModal(null)
    requestAnimationFrame(() => trigger.current?.focus())
  }

  async function handleTogglePaid(
    session: SessionWithParticipants,
    participant: SessionParticipantRow,
    memberName: string,
  ) {
    if (!isAdmin) return
    setActionError(null)
    const res = await toggleParticipantPaid(session, participant, memberName)
    if (res.error) {
      setActionError(res.error)
      return
    }
    if (res.nextPaid !== undefined) {
      setNotice(
        res.nextPaid
          ? `Pembayaran ${memberName} ditandai lunas.`
          : `Pembayaran ${memberName} dibatalkan.`,
      )
    }
  }

  async function handleDeleteTransaction(entry: TransactionRow) {
    if (!isAdmin) return
    const confirmed = window.confirm(
      `Hapus transaksi "${entry.description}" (${rupiah(entry.amount)})?`,
    )
    if (!confirmed) return
    setActionError(null)
    const res = await deleteTransaction(entry)
    if (res.error) {
      setActionError(res.error)
      return
    }
    setNotice(`Transaksi "${entry.description}" dihapus.`)
  }

  async function handleDeleteSession(session: SessionWithParticipants) {
    if (!isAdmin) return
    setActionError(null)
    const res = await deleteSession(session.id)
    if (res.error) {
      setActionError(res.error)
      return
    }
    setConfirmDeleteSessionId(null)
    if (activeId === session.id) setActiveId('')
    setNotice(`Sesi ${session.location} dihapus.`)
  }

  function navigation(mobile: boolean) {
    return nav.map(({ label, icon }) => (
      <button
        key={label}
        type="button"
        aria-current={page === label ? 'page' : undefined}
        onClick={() => navigate(label)}
        className={`${
          mobile
            ? 'flex min-h-14 min-w-0 flex-1 flex-col justify-center gap-1 px-0.5 text-[14px] tracking-tight'
            : 'inline-flex min-h-11 gap-2 rounded-lg px-3.5 text-sm'
        } items-center font-semibold transition-colors ${
          page === label
            ? mobile
              ? 'text-green-ink'
              : 'bg-emerald-50 text-green-ink'
            : 'text-muted hover:bg-surface hover:text-ink'
        }`}
      >
        <Icon name={icon} size={mobile ? 20 : 17} />
        {label}
      </button>
    ))
  }

  const subtitle: Record<Page, string> = {
    Ringkasan: 'Pantau saldo kas dan pembayaran kok klub dalam satu tempat.',
    'Sesi Main': 'Bagi biaya kok dan pantau pembayaran setiap sesi.',
    'Alur Kas': 'Telusuri pemasukan dan pengeluaran kas klub.',
    Anggota: 'Lihat anggota klub, kontribusi, dan status tunggakan mereka.',
  }

  const activePaidCount = activeSession
    ? activeSession.participants.filter((p) => p.is_paid).length
    : 0

  const activeShareRange = useMemo(() => {
    if (!activeSession || activeSession.participants.length === 0) return '—'
    const amounts = activeSession.participants.map((p) => p.amount_due)
    const min = Math.min(...amounts)
    const max = Math.max(...amounts)
    return min === max ? rupiah(min) : `${rupiah(min)}–${rupiah(max)}`
  }, [activeSession])

  const matchedMembers = useMemo(() => {
    const query = memberSearch.trim().toLocaleLowerCase('id-ID')
    if (!query) return []
    return members.filter((m) => m.name.toLocaleLowerCase('id-ID').includes(query))
  }, [members, memberSearch])

  const filteredSessionParticipants = useMemo(() => {
    if (!activeSession) return []
    const query = sessionSearch.trim().toLocaleLowerCase('id-ID')
    if (!query) return activeSession.participants
    return activeSession.participants.filter((p) => {
      const name = memberById[p.member_id]?.name ?? ''
      return name.toLocaleLowerCase('id-ID').includes(query)
    })
  }, [activeSession, sessionSearch, memberById])

  return (
    <div className="min-h-dvh bg-white text-ink">
      <header className="border-b border-line">
        <div className="mx-auto flex h-[70px] max-w-[1160px] items-center justify-between gap-3 px-4 sm:px-7">
          <button
            type="button"
            onClick={() => navigate('Ringkasan')}
            className="inline-flex min-h-11 shrink-0 items-center gap-2.5 rounded-lg text-lg font-bold tracking-[-0.055em]"
          >
            <span className="grid size-9 place-items-center rounded-[10px] bg-[#059669] text-white">
              <Icon name="shuttle" size={20} />
            </span>
            Kas Shuttle
          </button>
          <nav aria-label="Navigasi utama" className="hidden items-center gap-1 md:flex">
            {navigation(false)}
          </nav>
          <div className="flex items-center gap-2">
            {isAdmin ? (
              <>
                <button
                  type="button"
                  onClick={() => openModal({ kind: 'admin' })}
                  title={user?.email ?? 'Akun Admin'}
                  className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-green-ink transition-colors hover:border-green-ink"
                >
                  <Icon name="shield" size={14} />
                  <span>Mode Admin</span>
                </button>
                <button
                  type="button"
                  disabled={loggingOut}
                  onClick={handleHeaderLogout}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-line bg-white px-2.5 text-xs font-semibold text-muted transition-colors hover:bg-surface hover:text-ink disabled:opacity-60"
                >
                  <Icon name="logout" size={14} />
                  <span className="hidden sm:inline">{loggingOut ? 'Keluar…' : 'Logout'}</span>
                </button>
              </>
            ) : (
              <>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-1 text-xs font-medium text-muted">
                  <Icon name="eye" size={14} />
                  <span className="hidden min-[390px]:inline">Mode Transparansi</span>
                  <span className="min-[390px]:hidden">Publik</span>
                </span>
                <button
                  type="button"
                  onClick={() => openModal({ kind: 'admin' })}
                  className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 text-xs font-medium text-muted transition-colors hover:bg-surface hover:text-ink"
                >
                  <Icon name="login" size={14} />
                  <span>Login Admin</span>
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1160px] px-4 pt-7 pb-8 sm:px-7 sm:pt-10">
        {!isSupabaseConfigured && (
          <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <strong>Konfigurasi Supabase belum diisi.</strong> Salin{' '}
            <code className="rounded bg-amber-100 px-1 py-0.5">.env.example</code> menjadi{' '}
            <code className="rounded bg-amber-100 px-1 py-0.5">.env</code> lalu isi{' '}
            <code className="rounded bg-amber-100 px-1 py-0.5">VITE_SUPABASE_URL</code> dan{' '}
            <code className="rounded bg-amber-100 px-1 py-0.5">VITE_SUPABASE_ANON_KEY</code>.
          </div>
        )}

        {(error || actionError) && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-ink">
            <span>{actionError ?? error}</span>
            <button
              type="button"
              onClick={() => {
                setActionError(null)
                refetch()
              }}
              className="font-semibold underline"
            >
              Muat ulang
            </button>
          </div>
        )}

        <div className="mb-6 flex flex-wrap items-end justify-between gap-4 sm:mb-7">
          <div>
            <h1 className="text-[34px] leading-tight font-bold tracking-[-0.06em] sm:text-[42px]">
              {page}
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-muted sm:text-[15px]">
              {subtitle[page]}
            </p>
          </div>

          {page === 'Ringkasan' && (
            <span className="inline-flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm font-medium text-muted">
              <Icon name="calendar" size={16} />
              {longDate(today)}
            </span>
          )}

          {page === 'Sesi Main' && isAdmin && (
            <button
              type="button"
              className={primaryButton}
              onClick={() => openModal({ kind: 'new-session' })}
            >
              <Icon name="plus" size={18} />
              Sesi Main Baru
            </button>
          )}

          {page === 'Alur Kas' && isAdmin && (
            <button
              type="button"
              className={primaryButton}
              onClick={() => openModal({ kind: 'new-tx' })}
            >
              <Icon name="plus" size={18} />
              Catat Transaksi
            </button>
          )}

          {page === 'Anggota' && isAdmin && (
            <button
              type="button"
              className={primaryButton}
              onClick={() => openModal({ kind: 'member', member: null })}
            >
              <Icon name="plus" size={18} />
              Tambah Anggota
            </button>
          )}
        </div>

        {loading ? (
          <div className={`${card} p-8 text-center text-sm text-muted`}>Memuat data kas…</div>
        ) : (
          <>
            {page === 'Ringkasan' && (
              <>
                <section
                  aria-labelledby="saldo"
                  className="overflow-hidden rounded-2xl border border-line bg-surface"
                >
                  <div className="grid sm:grid-cols-[1.1fr_1fr]">
                    <div className="px-5 pt-5 pb-6 sm:px-7 sm:py-6">
                      <span className="mb-3 grid size-10 place-items-center rounded-[10px] border border-emerald-100 bg-emerald-50 text-green-ink">
                        <Icon name="wallet" size={21} />
                      </span>
                      <h2 id="saldo" className="text-sm font-medium text-muted">
                        Saldo Kas Saat Ini
                      </h2>
                      <p
                        className={`${money} mt-1 text-[clamp(1.85rem,8vw,3.25rem)] leading-[1.15] tracking-[-0.065em]`}
                      >
                        {rupiah(balance)}
                      </p>
                    </div>
                    <div className="grid grid-cols-2 self-stretch border-t border-line sm:my-7 sm:border-t-0 sm:border-l">
                      {[
                        {
                          label: 'Pemasukan',
                          sub: monthLabel,
                          value: monthIncome,
                          icon: 'down' as IconName,
                          color: 'text-green-ink bg-emerald-50',
                        },
                        {
                          label: 'Pengeluaran',
                          sub: monthLabel,
                          value: monthExpense,
                          icon: 'up' as IconName,
                          color: 'text-rose-ink bg-rose-50',
                        },
                      ].map((stat, i) => (
                        <div
                          key={stat.label}
                          className={`flex min-w-0 flex-col justify-center px-3.5 py-4 min-[380px]:px-5 sm:px-6 lg:px-8 ${
                            i ? 'border-l border-line' : ''
                          }`}
                        >
                          <span
                            className={`mb-2.5 grid size-8 place-items-center rounded-lg ${stat.color}`}
                          >
                            <Icon name={stat.icon} size={17} />
                          </span>
                          <p className="text-sm font-medium text-muted">{stat.label}</p>
                          <p
                            className={`${money} mt-1 text-[clamp(1rem,4vw,1.45rem)] leading-tight ${stat.color.split(' ')[0]}`}
                          >
                            {rupiah(stat.value)}
                          </p>
                          <p className="mt-0.5 text-xs text-muted">{stat.sub}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </section>

                <section
                  aria-label="Cari Nama Saya"
                  className={`${card} mt-6 p-4 sm:px-5`}
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <h2 className="text-sm font-semibold">Cari Nama Saya</h2>
                      <p className="text-xs text-muted">
                        Ketik namamu untuk cek cepat status pembayaran dan tunggakan patungan.
                      </p>
                    </div>
                    <div className="relative w-full sm:max-w-xs">
                      <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted">
                        <Icon name="search" size={16} />
                      </span>
                      <input
                        type="search"
                        aria-label="Cari nama saya"
                        placeholder="Ketik namamu…"
                        value={memberSearch}
                        onChange={(e) => setMemberSearch(e.target.value)}
                        className={`${field} pl-9`}
                      />
                    </div>
                  </div>

                  {memberSearch.trim() !== '' && (
                    <div className="mt-4 border-t border-line pt-3">
                      {matchedMembers.length > 0 ? (
                        <ul className="divide-y divide-line">
                          {matchedMembers.map((member) => {
                            const memberUnpaid = unpaidList.filter(
                              (item) => item.member.id === member.id,
                            )
                            const totalArrears = memberUnpaid.reduce(
                              (sum, item) => sum + item.participant.amount_due,
                              0,
                            )
                            const totalContribution =
                              memberStats.contribution.get(member.id) ?? 0
                            return (
                              <li key={member.id} className="py-3 first:pt-1 last:pb-1">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex items-center gap-2.5">
                                    <Avatar name={member.name} />
                                    <div>
                                      <p className="text-sm font-semibold">{member.name}</p>
                                      <p className="text-xs text-muted">
                                        Total kontribusi:{' '}
                                        <span className={`${money} text-ink`}>
                                          {rupiah(totalContribution)}
                                        </span>
                                      </p>
                                    </div>
                                  </div>
                                  <span
                                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold ${
                                      memberUnpaid.length > 0
                                        ? 'border-rose-200 bg-rose-50 text-rose-ink'
                                        : 'border-emerald-200 bg-emerald-50 text-green-ink'
                                    }`}
                                  >
                                    {memberUnpaid.length === 0 && <Icon name="check" size={13} />}
                                    {memberUnpaid.length > 0
                                      ? `${memberUnpaid.length} sesi belum bayar · ${rupiah(totalArrears)}`
                                      : 'Lunas · Tidak ada tunggakan'}
                                  </span>
                                </div>
                                {memberUnpaid.length > 0 && (
                                  <ul className="mt-2.5 space-y-1.5 rounded-lg bg-surface px-3 py-2 text-xs">
                                    {memberUnpaid.map(({ session, participant }) => (
                                      <li
                                        key={participant.id}
                                        className="flex items-center justify-between gap-2"
                                      >
                                        <span className="truncate text-muted">
                                          {dateLabel(session.date)} · {session.location}
                                        </span>
                                        <span className={`${money} text-rose-ink`}>
                                          {rupiah(participant.amount_due)}
                                        </span>
                                      </li>
                                    ))}
                                  </ul>
                                )}
                              </li>
                            )
                          })}
                        </ul>
                      ) : (
                        <p className="text-sm text-muted">
                          Nama "{memberSearch.trim()}" tidak ditemukan di daftar anggota.
                        </p>
                      )}
                    </div>
                  )}
                </section>

                <div className="mt-6 grid items-start gap-6 lg:grid-cols-2">
                  <section>
                    <SectionTitle title="Belum Lunas" icon="clock">
                      <span className="rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-xs font-semibold text-rose-ink">
                        {unpaidList.length}
                      </span>
                    </SectionTitle>
                    <div className={card}>
                      {unpaidList.length > 0 ? (
                        <ul className="divide-y divide-line">
                          {unpaidList.slice(0, 5).map(({ session, participant, member }) => (
                            <li
                              key={participant.id}
                              className="flex min-h-[70px] items-center gap-2.5 px-3.5 py-2 sm:gap-3 sm:px-5"
                            >
                              <Avatar name={member.name} />
                              <div className="min-w-0 flex-1">
                                <p className="text-sm leading-tight font-semibold">{member.name}</p>
                                <p className="mt-1 truncate text-sm leading-tight text-muted">
                                  {dateLabel(session.date)} · {session.location}
                                </p>
                              </div>
                              <div className="flex shrink-0 flex-col items-end min-[430px]:flex-row min-[430px]:items-center min-[430px]:gap-2.5">
                                <span className={`${money} text-sm`}>
                                  {rupiah(participant.amount_due)}
                                </span>
                                <StatusBadge
                                  paid={false}
                                  memberName={member.name}
                                  interactive={isAdmin}
                                  busy={Boolean(busyParticipantIds[participant.id])}
                                  quick={isAdmin}
                                  onClick={() =>
                                    handleTogglePaid(session, participant, member.name)
                                  }
                                />
                              </div>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="p-5 text-sm text-muted">Semua pembayaran sudah lunas.</p>
                      )}
                      <button
                        type="button"
                        onClick={() => navigate('Sesi Main')}
                        className="flex min-h-12 w-full items-center justify-between rounded-b-2xl border-t border-line px-4 text-left text-sm font-semibold text-green-ink hover:bg-emerald-50 sm:px-5"
                      >
                        Lihat sesi main
                        <Icon name="right" size={17} />
                      </button>
                    </div>
                  </section>

                  <section>
                    <SectionTitle title="Transaksi Terakhir" icon="ledger" />
                    <div className={card}>
                      {recentTransactions.length > 0 ? (
                        <ul className="divide-y divide-line">
                          {recentTransactions.map((entry) => (
                            <TransactionItem
                              key={entry.id}
                              entry={entry}
                              memberName={
                                entry.member_id
                                  ? (memberById[entry.member_id]?.name ?? 'Anggota terhapus')
                                  : null
                              }
                            />
                          ))}
                        </ul>
                      ) : (
                        <p className="p-5 text-sm text-muted">Belum ada transaksi tercatat.</p>
                      )}
                      <button
                        type="button"
                        onClick={() => navigate('Alur Kas')}
                        className="flex min-h-12 w-full items-center justify-between rounded-b-2xl border-t border-line px-4 text-left text-sm font-semibold text-green-ink hover:bg-emerald-50 sm:px-5"
                      >
                        Lihat semua transaksi
                        <Icon name="right" size={17} />
                      </button>
                    </div>
                  </section>
                </div>
              </>
            )}

            {page === 'Sesi Main' && (
              <>
                {!activeSession ? (
                  <div className={`${card} p-6 text-sm text-muted`}>
                    Belum ada sesi main yang tercatat.
                    {isAdmin && ' Klik "Sesi Main Baru" untuk mulai membagi biaya kok.'}
                  </div>
                ) : (
                  <>
                    {sessions.length > 1 && (
                      <label className="mb-4 block max-w-sm text-sm font-medium">
                        Pilih sesi
                        <select
                          className={`${field} mt-2`}
                          value={activeSession.id}
                          onChange={(e) => {
                            setActiveId(e.target.value)
                            setConfirmDeleteSessionId(null)
                          }}
                        >
                          {sessions.map((s) => (
                            <option value={s.id} key={s.id}>
                              {s.location} · {dateLabel(s.date)}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}

                    <div className="grid items-start gap-6 lg:grid-cols-[0.85fr_1.15fr]">
                      <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
                        <span className="inline-flex items-center gap-1.5 rounded-md border border-line bg-white px-2 py-1 text-xs font-semibold text-muted">
                          <Icon name="calendar" size={14} />
                          {dateLabel(activeSession.date)}
                        </span>
                        <h2 className="mt-3 flex items-start gap-2 break-words text-[23px] font-semibold tracking-tight">
                          <span className="mt-1 text-muted">
                            <Icon name="pin" />
                          </span>
                          <span className="min-w-0 break-words">{activeSession.location}</span>
                        </h2>
                        {activeSession.notes && (
                          <p className="mt-2 text-sm text-muted">{activeSession.notes}</p>
                        )}
                        <dl className="mt-5 divide-y divide-line border-t border-line text-sm">
                          <div className="flex flex-wrap justify-between gap-2 py-3">
                            <dt className="text-muted">Biaya kok</dt>
                            <dd className={money}>{rupiah(activeSession.shuttlecock_cost)}</dd>
                          </div>
                          {activeSession.other_cost > 0 && (
                            <div className="flex flex-wrap justify-between gap-2 py-3">
                              <dt className="text-muted">Biaya lainnya</dt>
                              <dd className={money}>{rupiah(activeSession.other_cost)}</dd>
                            </div>
                          )}
                          <div className="flex flex-wrap justify-between gap-2 py-3">
                            <dt className="text-muted">Total biaya</dt>
                            <dd className={money}>{rupiah(activeSession.total_cost)}</dd>
                          </div>
                          <div className="flex justify-between gap-2 py-3">
                            <dt className="text-muted">Jumlah peserta</dt>
                            <dd>{activeSession.participants.length} orang</dd>
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-4">
                            <dt className="font-semibold">Patungan per orang</dt>
                            <dd className={`${money} text-lg`}>{activeShareRange}</dd>
                          </div>
                        </dl>

                        {isAdmin && (
                          <div className="mt-5 border-t border-line pt-4">
                            {confirmDeleteSessionId === activeSession.id ? (
                              <div className="space-y-2 rounded-lg border border-rose-200 bg-rose-50 p-3">
                                <p className="text-xs text-rose-ink">
                                  Hapus sesi ini beserta transaksi patungannya?
                                </p>
                                <div className="flex gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteSessionId(null)}
                                    className="min-h-9 flex-1 rounded-md border border-line bg-white px-3 text-xs font-semibold"
                                  >
                                    Batal
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteSession(activeSession)}
                                    className="min-h-9 flex-1 rounded-md border border-rose-200 bg-white px-3 text-xs font-semibold text-rose-ink hover:border-rose-ink"
                                  >
                                    Ya, Hapus
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteSessionId(activeSession.id)}
                                className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted transition-colors hover:text-rose-ink"
                              >
                                <Icon name="trash" size={14} />
                                Hapus sesi ini
                              </button>
                            )}
                          </div>
                        )}
                      </section>

                      <section className={card}>
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line p-4 sm:px-5">
                          <h2 className="text-lg font-semibold tracking-tight">
                            Pembayaran Peserta
                          </h2>
                          <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-green-ink">
                            {activePaidCount} dari {activeSession.participants.length} lunas
                          </span>
                        </div>
                        {activeSession.participants.length > 0 && (
                          <div className="border-b border-line bg-surface px-4 py-2.5 sm:px-5">
                            <label className="relative block">
                              <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted">
                                <Icon name="search" size={16} />
                              </span>
                              <input
                                type="search"
                                aria-label="Cari nama peserta di sesi ini"
                                placeholder="Cari nama saya di sesi ini…"
                                value={sessionSearch}
                                onChange={(e) => setSessionSearch(e.target.value)}
                                className="min-h-10 w-full rounded-lg border border-line bg-white pr-3 pl-9 text-sm placeholder:text-muted"
                              />
                            </label>
                          </div>
                        )}
                        {activeSession.participants.length > 0 ? (
                          filteredSessionParticipants.length > 0 ? (
                            <ul className="divide-y divide-line">
                              {filteredSessionParticipants.map((p) => {
                                const member = memberById[p.member_id]
                                const memberName = member?.name ?? 'Anggota terhapus'
                                return (
                                  <li
                                    key={p.id}
                                    className="flex min-h-16 items-center gap-2.5 px-3.5 py-2 sm:px-5"
                                  >
                                    <Avatar name={memberName} />
                                    <div className="min-w-0 flex-1 text-sm font-semibold">
                                      {memberName}
                                      <p className={`${money} mt-0.5 text-muted`}>
                                        {rupiah(p.amount_due)}
                                      </p>
                                    </div>
                                    <StatusBadge
                                      paid={p.is_paid}
                                      memberName={memberName}
                                      interactive={isAdmin}
                                      busy={Boolean(busyParticipantIds[p.id])}
                                      onClick={() =>
                                        handleTogglePaid(activeSession, p, memberName)
                                      }
                                    />
                                  </li>
                                )
                              })}
                            </ul>
                          ) : (
                            <p className="p-5 text-sm text-muted">
                              Nama "{sessionSearch.trim()}" tidak ada di peserta sesi ini.
                            </p>
                          )
                        ) : (
                          <p className="p-5 text-sm text-muted">
                            Tidak ada peserta pada sesi ini.
                          </p>
                        )}
                      </section>
                    </div>
                  </>
                )}
              </>
            )}

            {page === 'Alur Kas' && (
              <section className={card} aria-label="Daftar transaksi">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4 sm:p-5">
                  <div
                    role="group"
                    aria-label="Jenis transaksi"
                    className="inline-flex rounded-lg border border-line bg-surface p-0.5"
                  >
                    {(['Semua', 'Masuk', 'Keluar'] as const).map((option) => (
                      <button
                        key={option}
                        type="button"
                        aria-pressed={filter === option}
                        onClick={() => setFilter(option)}
                        className={`min-h-11 rounded-md px-3.5 text-sm font-semibold ${
                          filter === option
                            ? 'border border-line bg-white text-ink'
                            : 'border border-transparent text-muted hover:text-ink'
                        }`}
                      >
                        {option}
                      </button>
                    ))}
                  </div>
                  <label className="relative w-full sm:max-w-xs">
                    <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted">
                      <Icon name="search" size={17} />
                    </span>
                    <input
                      type="search"
                      aria-label="Cari transaksi"
                      placeholder="Cari transaksi atau nama anggota…"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      className={`${field} pl-10`}
                    />
                  </label>
                </div>
                <p className="border-b border-line bg-surface px-4 py-2 text-sm text-muted sm:px-5">
                  {visibleTransactions.length} transaksi
                </p>
                {visibleTransactions.length > 0 ? (
                  <ul className="divide-y divide-line">
                    {visibleTransactions.map((entry) => (
                      <TransactionItem
                        key={entry.id}
                        entry={entry}
                        memberName={
                          entry.member_id
                            ? (memberById[entry.member_id]?.name ?? 'Anggota terhapus')
                            : null
                        }
                        ledger
                        canDelete={isAdmin}
                        onDelete={handleDeleteTransaction}
                      />
                    ))}
                  </ul>
                ) : (
                  <p className="p-6 text-sm text-muted">Tidak ada transaksi yang cocok.</p>
                )}
              </section>
            )}

            {page === 'Anggota' && (
              <section className={card} aria-label="Daftar anggota">
                <div className="border-b border-line bg-surface px-5 py-3 text-sm font-medium text-muted">
                  {members.length} anggota
                </div>
                {members.length > 0 ? (
                  <ul className="divide-y divide-line">
                    {members.map((member) => {
                      const totalContribution = memberStats.contribution.get(member.id) ?? 0
                      const memberArrears = memberStats.arrears.get(member.id) ?? {
                        amount: 0,
                        count: 0,
                      }
                      return (
                        <li
                          key={member.id}
                          className="flex min-h-[76px] flex-wrap items-center gap-3 px-4 py-3 sm:flex-nowrap sm:px-5"
                        >
                          <Avatar name={member.name} />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-sm font-semibold">{member.name}</p>
                              {!member.is_active && (
                                <span className="rounded-md border border-line bg-surface px-1.5 py-0.5 text-[11px] font-medium text-muted">
                                  Nonaktif
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 text-xs text-muted">
                              Kontribusi:{' '}
                              <span className={`${money} text-ink`}>
                                {rupiah(totalContribution)}
                              </span>
                              {member.phone && <span> · {member.phone}</span>}
                            </p>
                          </div>

                          <div className="flex items-center gap-2">
                            <span
                              className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${
                                memberArrears.count > 0
                                  ? 'border-rose-200 bg-rose-50 text-rose-ink'
                                  : 'border-emerald-200 bg-emerald-50 text-green-ink'
                              }`}
                            >
                              {memberArrears.count > 0
                                ? `Tunggakan ${rupiah(memberArrears.amount)}`
                                : 'Lunas'}
                            </span>

                            {isAdmin && (
                              <button
                                type="button"
                                aria-label={`Edit ${member.name}`}
                                onClick={() => openModal({ kind: 'member', member })}
                                className="grid size-9 place-items-center rounded-lg border border-line bg-white text-muted transition-colors hover:bg-surface hover:text-ink"
                              >
                                <Icon name="edit" size={16} />
                              </button>
                            )}
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                ) : (
                  <p className="p-6 text-sm text-muted">
                    Belum ada anggota terdaftar.
                    {isAdmin && ' Klik "Tambah Anggota" untuk menambahkan.'}
                  </p>
                )}
              </section>
            )}
          </>
        )}

        <footer className="mt-8 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4 text-sm text-muted">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <Icon name="shuttle" size={15} />
            Kas Shuttle
          </span>
          <div className="flex flex-wrap items-center gap-3">
            <span>
              {!isSupabaseConfigured
                ? 'Supabase belum dikonfigurasi'
                : isAdmin
                  ? `Mode Admin · ${user?.email ?? ''}`
                  : 'Mode Transparansi · Akses Publik'}
            </span>
            {!isAdmin && isSupabaseConfigured && (
              <button
                type="button"
                onClick={() => openModal({ kind: 'admin' })}
                className="text-xs font-medium text-muted underline-offset-2 hover:text-ink hover:underline"
              >
                Login Admin
              </button>
            )}
          </div>
        </footer>
      </main>

      <div className="h-[calc(64px+env(safe-area-inset-bottom))] md:hidden" />
      <nav
        aria-label="Navigasi seluler"
        className="fixed inset-x-0 bottom-0 z-10 flex justify-around border-t border-line bg-white px-1 pt-1 pb-[max(4px,env(safe-area-inset-bottom))] md:hidden"
      >
        {navigation(true)}
      </nav>
      <p role="status" className="sr-only">
        {notice}
      </p>

      {modal?.kind === 'new-session' && (
        <Modal label="Buat Sesi Baru" onClose={closeModal}>
          <NewSessionForm
            members={members}
            onSubmit={async (input) => {
              const res = await createSession(input)
              if (!res.error && res.id) {
                setActiveId(res.id)
                setNotice('Sesi baru berhasil dibuat.')
                closeModal()
              }
              return res
            }}
          />
        </Modal>
      )}

      {modal?.kind === 'new-tx' && (
        <Modal label="Catat Transaksi" onClose={closeModal}>
          <NewTransactionForm
            members={members}
            onSubmit={async (input) => {
              const res = await createTransaction(input)
              if (!res.error) {
                setNotice('Transaksi berhasil dicatat.')
                closeModal()
              }
              return res
            }}
          />
        </Modal>
      )}

      {modal?.kind === 'member' && (
        <Modal label={modal.member ? 'Edit Anggota' : 'Tambah Anggota'} onClose={closeModal}>
          <MemberForm
            initial={modal.member}
            onSubmit={async (input) => {
              const res = modal.member
                ? await updateMember(modal.member.id, input)
                : await createMember(input)
              if (!res.error) {
                setNotice(
                  modal.member
                    ? `Data ${input.name} berhasil diperbarui.`
                    : `${input.name} berhasil ditambahkan.`,
                )
                closeModal()
              }
              return res
            }}
            onDelete={
              modal.member
                ? async () => {
                    const target = modal.member!
                    const res = await deleteMember(target.id)
                    if (!res.error) {
                      setNotice(`${target.name} berhasil dihapus.`)
                      closeModal()
                    }
                    return res
                  }
                : undefined
            }
          />
        </Modal>
      )}

      {modal?.kind === 'admin' && (
        <Modal label={isAdmin ? 'Akun Admin' : 'Login Admin'} onClose={closeModal}>
          <AdminAuthForm
            userEmail={user?.email ?? null}
            isConfigured={isSupabaseConfigured}
            onSignIn={async (email, password) => {
              const res = await signIn(email, password)
              if (!res.error) {
                setNotice('Berhasil masuk sebagai admin.')
                closeModal()
              }
              return res
            }}
            onSignOut={async () => {
              const res = await signOut()
              if (!res.error) {
                setNotice('Berhasil keluar dari mode admin.')
                closeModal()
              }
              return res
            }}
          />
        </Modal>
      )}
    </div>
  )
}
