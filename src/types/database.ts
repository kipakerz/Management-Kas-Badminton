export type TransactionType = 'income' | 'expense'

export type MemberRow = {
  id: string
  name: string
  phone: string | null
  is_active: boolean
  created_at: string
}

export type SessionRow = {
  id: string
  date: string
  location: string
  shuttlecock_cost: number
  other_cost: number
  total_cost: number
  notes: string | null
  created_at: string
}

export type SessionParticipantRow = {
  id: string
  session_id: string
  member_id: string
  amount_due: number
  is_paid: boolean
  paid_at: string | null
}

export type TransactionRow = {
  id: string
  date: string
  type: TransactionType
  category: string
  description: string
  amount: number
  member_id: string | null
  session_id: string | null
  participant_id: string | null
  created_at: string
}

export type Database = {
  public: {
    Tables: {
      members: {
        Row: MemberRow
        Insert: {
          id?: string
          name: string
          phone?: string | null
          is_active?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          name?: string
          phone?: string | null
          is_active?: boolean
          created_at?: string
        }
        Relationships: []
      }
      sessions: {
        Row: SessionRow
        Insert: {
          id?: string
          date: string
          location: string
          shuttlecock_cost: number
          other_cost?: number
          total_cost: number
          notes?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          date?: string
          location?: string
          shuttlecock_cost?: number
          other_cost?: number
          total_cost?: number
          notes?: string | null
          created_at?: string
        }
        Relationships: []
      }
      session_participants: {
        Row: SessionParticipantRow
        Insert: {
          id?: string
          session_id: string
          member_id: string
          amount_due: number
          is_paid?: boolean
          paid_at?: string | null
        }
        Update: {
          id?: string
          session_id?: string
          member_id?: string
          amount_due?: number
          is_paid?: boolean
          paid_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'session_participants_session_id_fkey'
            columns: ['session_id']
            isOneToOne: false
            referencedRelation: 'sessions'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'session_participants_member_id_fkey'
            columns: ['member_id']
            isOneToOne: false
            referencedRelation: 'members'
            referencedColumns: ['id']
          },
        ]
      }
      transactions: {
        Row: TransactionRow
        Insert: {
          id?: string
          date: string
          type: TransactionType
          category: string
          description: string
          amount: number
          member_id?: string | null
          session_id?: string | null
          participant_id?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          date?: string
          type?: TransactionType
          category?: string
          description?: string
          amount?: number
          member_id?: string | null
          session_id?: string | null
          participant_id?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'transactions_member_id_fkey'
            columns: ['member_id']
            isOneToOne: false
            referencedRelation: 'members'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'transactions_session_id_fkey'
            columns: ['session_id']
            isOneToOne: false
            referencedRelation: 'sessions'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'transactions_participant_id_fkey'
            columns: ['participant_id']
            isOneToOne: false
            referencedRelation: 'session_participants'
            referencedColumns: ['id']
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

export type SessionWithParticipants = SessionRow & {
  participants: SessionParticipantRow[]
}
