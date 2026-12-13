// Hand-written from supabase/migrations/0001_init.sql, in the same shape the
// Supabase CLI generates. Replace with the generated file once the CLI is logged in:
//   npx supabase login && npm run gen:types
// Relationships are left empty, so embedded selects (e.g. `*, categories(name)`)
// are not typed until the file is generated.

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

type Timestamps = { created_at: string; updated_at: string }

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string
          email: string | null
          full_name: string
          avatar_url: string | null
          upi_id: string | null
          preferred_upi_app: string | null
          default_currency: string
        } & Timestamps
        Insert: {
          id: string
          email?: string | null
          full_name?: string
          avatar_url?: string | null
          upi_id?: string | null
          preferred_upi_app?: string | null
          default_currency?: string
          created_at?: string
          updated_at?: string
        }
        Update: Partial<Database['public']['Tables']['profiles']['Insert']>
        Relationships: []
      }
      accounts: {
        Row: {
          id: string
          user_id: string
          name: string
          type: Database['public']['Enums']['account_type']
          opening_balance: number
          is_archived: boolean
        } & Timestamps
        Insert: {
          id?: string
          user_id: string
          name: string
          type: Database['public']['Enums']['account_type']
          opening_balance?: number
          is_archived?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: Partial<Database['public']['Tables']['accounts']['Insert']>
        Relationships: []
      }
      categories: {
        Row: {
          id: string
          user_id: string | null
          name: string
          kind: Database['public']['Enums']['category_kind']
          parent_id: string | null
          icon: string | null
          color: string | null
          is_archived: boolean
        } & Timestamps
        Insert: {
          id?: string
          user_id?: string | null
          name: string
          kind?: Database['public']['Enums']['category_kind']
          parent_id?: string | null
          icon?: string | null
          color?: string | null
          is_archived?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: Partial<Database['public']['Tables']['categories']['Insert']>
        Relationships: []
      }
      groups: {
        Row: { id: string; name: string; created_by: string } & Timestamps
        Insert: { id?: string; name: string; created_by?: string; created_at?: string; updated_at?: string }
        Update: Partial<Database['public']['Tables']['groups']['Insert']>
        Relationships: []
      }
      group_members: {
        Row: { group_id: string; user_id: string; joined_at: string }
        Insert: { group_id: string; user_id: string; joined_at?: string }
        Update: Partial<Database['public']['Tables']['group_members']['Insert']>
        Relationships: []
      }
      recurring_rules: {
        Row: {
          id: string
          created_by: string
          group_id: string | null
          name: string
          template: Json
          frequency: Database['public']['Enums']['recurrence_freq']
          interval_count: number
          start_on: string
          end_on: string | null
          next_run_on: string
          last_run_on: string | null
          is_active: boolean
        } & Timestamps
        Insert: {
          id?: string
          created_by?: string
          group_id?: string | null
          name: string
          template: Json
          frequency?: Database['public']['Enums']['recurrence_freq']
          interval_count?: number
          start_on: string
          end_on?: string | null
          next_run_on: string
          last_run_on?: string | null
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: Partial<Database['public']['Tables']['recurring_rules']['Insert']>
        Relationships: []
      }
      transactions: {
        Row: {
          id: string
          type: Database['public']['Enums']['txn_type']
          group_id: string | null
          description: string
          total_amount: number
          currency: string
          category_id: string | null
          account_id: string | null
          txn_date: string
          split_method: Database['public']['Enums']['split_method'] | null
          notes: string | null
          recurring_rule_id: string | null
          created_by: string
          updated_by: string | null
          deleted_at: string | null
        } & Timestamps
        // Create and edit go through the save_transaction RPC. Direct writes
        // are only for soft delete (deleted_at).
        Insert: {
          id?: string
          type: Database['public']['Enums']['txn_type']
          group_id?: string | null
          description: string
          total_amount: number
          currency?: string
          category_id?: string | null
          account_id?: string | null
          txn_date?: string
          split_method?: Database['public']['Enums']['split_method'] | null
          notes?: string | null
          recurring_rule_id?: string | null
          created_by?: string
          updated_by?: string | null
          deleted_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: Partial<Database['public']['Tables']['transactions']['Insert']>
        Relationships: []
      }
      transaction_payers: {
        Row: { id: string; transaction_id: string; user_id: string; account_id: string | null; amount_paid: number }
        Insert: { id?: string; transaction_id: string; user_id: string; account_id?: string | null; amount_paid: number }
        Update: Partial<Database['public']['Tables']['transaction_payers']['Insert']>
        Relationships: []
      }
      transaction_splits: {
        Row: { id: string; transaction_id: string; user_id: string; split_value: number | null; share_amount: number }
        Insert: { id?: string; transaction_id: string; user_id: string; split_value?: number | null; share_amount: number }
        Update: Partial<Database['public']['Tables']['transaction_splits']['Insert']>
        Relationships: []
      }
      settlements: {
        Row: {
          id: string
          group_id: string | null
          from_user_id: string
          to_user_id: string
          amount: number
          currency: string
          from_account_id: string | null
          to_account_id: string | null
          method: Database['public']['Enums']['settlement_method']
          payment_app: string | null
          external_ref: string | null
          settled_on: string
          note: string | null
          created_by: string
          deleted_at: string | null
        } & Timestamps
        Insert: {
          id?: string
          group_id?: string | null
          from_user_id: string
          to_user_id: string
          amount: number
          currency?: string
          from_account_id?: string | null
          to_account_id?: string | null
          method?: Database['public']['Enums']['settlement_method']
          payment_app?: string | null
          external_ref?: string | null
          settled_on?: string
          note?: string | null
          created_by?: string
          deleted_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: Partial<Database['public']['Tables']['settlements']['Insert']>
        Relationships: []
      }
    }
    Views: {
      account_balances: {
        Row: {
          account_id: string | null
          user_id: string | null
          name: string | null
          type: Database['public']['Enums']['account_type'] | null
          is_archived: boolean | null
          opening_balance: number | null
          balance: number | null
        }
        Relationships: []
      }
      member_balances: {
        Row: { group_id: string | null; user_id: string | null; net: number | null }
        Relationships: []
      }
      spending_by_category: {
        Row: {
          user_id: string | null
          month: string | null
          category_id: string | null
          is_shared: boolean | null
          spent: number | null
        }
        Relationships: []
      }
    }
    Functions: {
      add_group_member: { Args: { gid: string; member_email: string }; Returns: undefined }
      save_transaction: { Args: { p: Json }; Returns: string }
      run_due_recurring: { Args: Record<PropertyKey, never>; Returns: number }
      is_group_member: { Args: { gid: string }; Returns: boolean }
      shares_group: { Args: { other: string }; Returns: boolean }
      can_see_transaction: { Args: { tid: string }; Returns: boolean }
    }
    Enums: {
      account_type: 'cash' | 'bank' | 'credit_card' | 'wallet' | 'other'
      category_kind: 'expense' | 'income'
      txn_type: 'expense' | 'income' | 'group_expense' | 'loan'
      split_method: 'equal' | 'exact' | 'percent' | 'shares'
      settlement_method: 'cash' | 'upi' | 'bank_transfer' | 'other'
      recurrence_freq: 'daily' | 'weekly' | 'monthly' | 'yearly'
    }
    CompositeTypes: { [_ in never]: never }
  }
}

type PublicSchema = Database['public']

export type Tables<T extends keyof PublicSchema['Tables'] | keyof PublicSchema['Views']> =
  T extends keyof PublicSchema['Tables']
    ? PublicSchema['Tables'][T]['Row']
    : T extends keyof PublicSchema['Views']
      ? PublicSchema['Views'][T]['Row']
      : never
export type TablesInsert<T extends keyof PublicSchema['Tables']> = PublicSchema['Tables'][T]['Insert']
export type TablesUpdate<T extends keyof PublicSchema['Tables']> = PublicSchema['Tables'][T]['Update']
export type Enums<T extends keyof PublicSchema['Enums']> = PublicSchema['Enums'][T]
