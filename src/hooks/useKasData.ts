import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { localDate } from '@/lib/format'
import type {
  MemberRow,
  SessionParticipantRow,
  SessionRow,
  SessionWithParticipants,
  TransactionRow,
  TransactionType,
} from '@/types/database'

export interface CreateSessionInput {
  date: string
  location: string
  shuttlecock_cost: number
  other_cost: number
  notes: string | null
  participants: Array<{ member_id: string; amount_due: number }>
}

export interface CreateTransactionInput {
  date: string
  type: TransactionType
  category: string
  description: string
  amount: number
  member_id: string | null
}

export interface MemberFormInput {
  name: string
  phone: string | null
  is_active: boolean
}

export function useKasData() {
  const [members, setMembers] = useState<MemberRow[]>([])
  const [sessions, setSessions] = useState<SessionWithParticipants[]>([])
  const [transactions, setTransactions] = useState<TransactionRow[]>([])
  const [loading, setLoading] = useState<boolean>(Boolean(supabase))
  const [error, setError] = useState<string | null>(null)
  const [busyParticipantIds, setBusyParticipantIds] = useState<Record<string, boolean>>({})
  const inFlightParticipants = useRef<Set<string>>(new Set())

  const fetchAll = useCallback(async (silent = false) => {
    if (!supabase) {
      setLoading(false)
      return
    }
    if (!silent) setLoading(true)
    setError(null)

    const [membersRes, sessionsRes, participantsRes, transactionsRes] = await Promise.all([
      supabase.from('members').select('*').order('name', { ascending: true }),
      supabase.from('sessions').select('*').order('date', { ascending: false }).order('created_at', { ascending: false }),
      supabase.from('session_participants').select('*'),
      supabase.from('transactions').select('*').order('date', { ascending: false }).order('created_at', { ascending: false }),
    ])

    const firstError = membersRes.error || sessionsRes.error || participantsRes.error || transactionsRes.error
    if (firstError) {
      setError(firstError.message)
      setLoading(false)
      return
    }

    const memberRows = membersRes.data ?? []
    const sessionRows = sessionsRes.data ?? []
    const participantRows = participantsRes.data ?? []
    const transactionRows = transactionsRes.data ?? []

    const participantsBySession = new Map<string, SessionParticipantRow[]>()
    for (const row of participantRows) {
      const list = participantsBySession.get(row.session_id) ?? []
      list.push(row)
      participantsBySession.set(row.session_id, list)
    }

    const memberOrder = new Map<string, number>()
    memberRows.forEach((m, index) => memberOrder.set(m.id, index))

    const combinedSessions: SessionWithParticipants[] = sessionRows.map((s: SessionRow) => {
      const list = participantsBySession.get(s.id) ?? []
      list.sort((a, b) => (memberOrder.get(a.member_id) ?? 9999) - (memberOrder.get(b.member_id) ?? 9999))
      return { ...s, participants: list }
    })

    setMembers(memberRows)
    setSessions(combinedSessions)
    setTransactions(transactionRows)
    setLoading(false)
  }, [])

  useEffect(() => {
    fetchAll()
  }, [fetchAll])

  // Realtime subscription so public & admin clients stay synchronized automatically
  useEffect(() => {
    if (!supabase) return

    const channel = supabase
      .channel('kas-shuttle-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'members' }, () => {
        fetchAll(true)
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'sessions' }, () => {
        fetchAll(true)
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'session_participants' }, () => {
        fetchAll(true)
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'transactions' }, () => {
        fetchAll(true)
      })
      .subscribe()

    return () => {
      supabase?.removeChannel(channel)
    }
  }, [fetchAll])

  async function createSession(input: CreateSessionInput): Promise<{ id?: string; error?: string }> {
    if (!supabase) return { error: 'Supabase belum dikonfigurasi.' }

    const totalCost = input.shuttlecock_cost + input.other_cost
    const { data: sessionData, error: sessionError } = await supabase
      .from('sessions')
      .insert({
        date: input.date,
        location: input.location,
        shuttlecock_cost: input.shuttlecock_cost,
        other_cost: input.other_cost,
        total_cost: totalCost,
        notes: input.notes,
      })
      .select()
      .single()

    if (sessionError || !sessionData) {
      return { error: sessionError?.message ?? 'Gagal menyimpan sesi.' }
    }

    if (input.participants.length > 0) {
      const rows = input.participants.map((p) => ({
        session_id: sessionData.id,
        member_id: p.member_id,
        amount_due: p.amount_due,
        is_paid: false,
        paid_at: null,
      }))

      const { error: partError } = await supabase.from('session_participants').insert(rows)
      if (partError) {
        // Rollback session if participants insert fails
        await supabase.from('sessions').delete().eq('id', sessionData.id)
        return { error: partError.message }
      }
    }

    await fetchAll(true)
    return { id: sessionData.id }
  }

  async function deleteSession(sessionId: string): Promise<{ error?: string }> {
    if (!supabase) return { error: 'Supabase belum dikonfigurasi.' }
    const { error: deleteError } = await supabase.from('sessions').delete().eq('id', sessionId)
    if (deleteError) return { error: deleteError.message }
    await fetchAll(true)
    return {}
  }

  async function toggleParticipantPaid(
    session: SessionWithParticipants,
    participant: SessionParticipantRow,
    memberName: string,
  ): Promise<{ error?: string; nextPaid?: boolean }> {
    if (!supabase) return { error: 'Supabase belum dikonfigurasi.' }
    if (inFlightParticipants.current.has(participant.id)) {
      return {}
    }

    inFlightParticipants.current.add(participant.id)
    setBusyParticipantIds((prev) => ({ ...prev, [participant.id]: true }))

    try {
      const nextPaid = !participant.is_paid

      if (nextPaid) {
        const paidAt = new Date().toISOString()
        const { error: updateErr } = await supabase
          .from('session_participants')
          .update({ is_paid: true, paid_at: paidAt })
          .eq('id', participant.id)

        if (updateErr) return { error: updateErr.message }

        // Remove any lingering duplicate just in case before inserting
        await supabase.from('transactions').delete().eq('participant_id', participant.id)

        const { error: txErr } = await supabase.from('transactions').insert({
          date: localDate(new Date()),
          type: 'income',
          category: 'Patungan',
          description: `Patungan ${memberName} · ${session.location}`,
          amount: participant.amount_due,
          member_id: participant.member_id,
          session_id: session.id,
          participant_id: participant.id,
        })

        if (txErr) {
          // Revert participant paid state if transaction insert fails
          await supabase
            .from('session_participants')
            .update({ is_paid: false, paid_at: null })
            .eq('id', participant.id)
          return { error: txErr.message }
        }
      } else {
        const { error: deleteTxErr } = await supabase
          .from('transactions')
          .delete()
          .eq('participant_id', participant.id)

        if (deleteTxErr) return { error: deleteTxErr.message }

        const { error: updateErr } = await supabase
          .from('session_participants')
          .update({ is_paid: false, paid_at: null })
          .eq('id', participant.id)

        if (updateErr) return { error: updateErr.message }
      }

      await fetchAll(true)
      return { nextPaid }
    } finally {
      inFlightParticipants.current.delete(participant.id)
      setBusyParticipantIds((prev) => {
        const copy = { ...prev }
        delete copy[participant.id]
        return copy
      })
    }
  }

  async function createTransaction(input: CreateTransactionInput): Promise<{ error?: string }> {
    if (!supabase) return { error: 'Supabase belum dikonfigurasi.' }
    const { error: txErr } = await supabase.from('transactions').insert({
      date: input.date,
      type: input.type,
      category: input.category,
      description: input.description,
      amount: input.amount,
      member_id: input.member_id,
    })
    if (txErr) return { error: txErr.message }
    await fetchAll(true)
    return {}
  }

  async function deleteTransaction(transaction: TransactionRow): Promise<{ error?: string }> {
    if (!supabase) return { error: 'Supabase belum dikonfigurasi.' }

    const { error: delErr } = await supabase.from('transactions').delete().eq('id', transaction.id)
    if (delErr) return { error: delErr.message }

    // Keep session_participants in sync if this transaction came from a session payment
    if (transaction.participant_id) {
      await supabase
        .from('session_participants')
        .update({ is_paid: false, paid_at: null })
        .eq('id', transaction.participant_id)
    }

    await fetchAll(true)
    return {}
  }

  async function createMember(input: MemberFormInput): Promise<{ error?: string }> {
    if (!supabase) return { error: 'Supabase belum dikonfigurasi.' }
    const { error: err } = await supabase.from('members').insert({
      name: input.name,
      phone: input.phone,
      is_active: input.is_active,
    })
    if (err) return { error: err.message }
    await fetchAll(true)
    return {}
  }

  async function updateMember(id: string, input: MemberFormInput): Promise<{ error?: string }> {
    if (!supabase) return { error: 'Supabase belum dikonfigurasi.' }
    const { error: err } = await supabase
      .from('members')
      .update({
        name: input.name,
        phone: input.phone,
        is_active: input.is_active,
      })
      .eq('id', id)
    if (err) return { error: err.message }
    await fetchAll(true)
    return {}
  }

  async function deleteMember(id: string): Promise<{ error?: string }> {
    if (!supabase) return { error: 'Supabase belum dikonfigurasi.' }
    const { error: err } = await supabase.from('members').delete().eq('id', id)
    if (err) return { error: err.message }
    await fetchAll(true)
    return {}
  }

  return {
    members,
    sessions,
    transactions,
    loading,
    error,
    busyParticipantIds,
    refetch: fetchAll,
    createSession,
    deleteSession,
    toggleParticipantPaid,
    createTransaction,
    deleteTransaction,
    createMember,
    updateMember,
    deleteMember,
  }
}
