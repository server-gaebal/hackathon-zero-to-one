export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type ProfileGender = 'male' | 'female'

export type Database = {
  public: {
    Tables: {
      memory_letters: {
        Row: {
          owner_id: string
          answers: Json
          sealed_at: string
          adult: boolean
          processing: boolean
          reconnect: boolean
          consent_version: string
        }
        Insert: never
        Update: never
        Relationships: []
      }
      demo_entries: {
        Row: {
          id: string
          title: string
          detail: string
          created_at: string
        }
        Insert: {
          id?: string
          title: string
          detail: string
          created_at?: string
        }
        Update: {
          id?: string
          title?: string
          detail?: string
          created_at?: string
        }
        Relationships: []
      }
    }
    Views: Record<string, never>
    Functions: {
      xauna_future_x: { Args: { cmd: string; payload: Json }; Returns: Json }
      memory_profile_gender: {
        Args: { expected_owner: string }
        Returns: ProfileGender | null
      }
      set_memory_profile_gender: {
        Args: { expected_owner: string; selected_gender: ProfileGender | null }
        Returns: ProfileGender | null
      }
      memory_config: { Args: Record<PropertyKey, never>; Returns: Json }
      seal_memory: {
        Args: { answers: Json; adult: boolean; processing: boolean; reconnect: boolean }
        Returns: undefined
      }
      memory_alert_status: {
        Args: { expected_owner: string; expected_seal: string }
        Returns: string
      }
      memory_alert_order: {
        Args: { expected_owner: string; expected_seal: string; language: string }
        Returns: string
      }
      memory_alert_confirmable: {
        Args: { expected_owner: string; order_id: string }
        Returns: boolean
      }
      memory_alert_settle: {
        Args: { order_id: string; payer: string; paid_amount: number; payment_key: string }
        Returns: boolean
      }
      memory_notifications: {
        Args: { expected_owner: string; expected_seal: string; enabled?: boolean; language?: string }
        Returns: boolean
      }
      memory_inbox_feed: { Args: { mode: string; actor: string; expected?: string; seen?: number }; Returns: Json }
      memory_room: { Args: { action?: string; expected?: string; preset?: string }; Returns: Json }
      xauna_config: { Args: Record<PropertyKey, never>; Returns: Json }
      xauna_mark: { Args: { action?: string; expected?: string | null }; Returns: Json }
      xauna_register: {
        Args: { mark: Json; old_enough: boolean; consent: boolean; consent_version: string }
        Returns: Json
      }
      xauna_room: { Args: { action?: string; expected?: string | null; content?: string | null }; Returns: Json }
      delete_my_account: { Args: { expected_owner: string }; Returns: undefined }
      demo_mailbox: { Args: { command: Json }; Returns: Json }
      search_schools: {
        Args: { query: string; school_level?: string; area?: string; max_results?: number }
        Returns: { name: string; level: string; region: string; match_name: string }[]
      }
    }
    Enums: Record<string, never>
    CompositeTypes: Record<string, never>
  }
}
