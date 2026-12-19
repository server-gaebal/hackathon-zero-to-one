export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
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
      demo_mailbox: { Args: { command: Json }; Returns: Json }
    }
    Enums: Record<string, never>
    CompositeTypes: Record<string, never>
  }
}
