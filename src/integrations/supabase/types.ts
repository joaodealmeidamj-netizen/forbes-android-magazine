export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      albuns: {
        Row: {
          dono: string
          id: string
          nome: string
        }
        ComputedFields: never
        Insert: {
          dono?: string
          id?: string
          nome: string
        }
        Update: {
          dono?: string
          id?: string
          nome?: string
        }
        Relationships: [
          {
            foreignKeyName: "albuns_dono_fkey"
            columns: ["dono"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      albuns_ficheiros: {
        Row: {
          album_id: string
          ficheiro_id: string
        }
        ComputedFields: never
        Insert: {
          album_id: string
          ficheiro_id: string
        }
        Update: {
          album_id?: string
          ficheiro_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "albuns_ficheiros_album_id_fkey"
            columns: ["album_id"]
            isOneToOne: false
            referencedRelation: "albuns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "albuns_ficheiros_ficheiro_id_fkey"
            columns: ["ficheiro_id"]
            isOneToOne: false
            referencedRelation: "ficheiros_nuvem"
            referencedColumns: ["id"]
          },
        ]
      }
      albuns_membros: {
        Row: {
          album_id: string
          utilizador_id: string
        }
        ComputedFields: never
        Insert: {
          album_id: string
          utilizador_id: string
        }
        Update: {
          album_id?: string
          utilizador_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "albuns_membros_album_id_fkey"
            columns: ["album_id"]
            isOneToOne: false
            referencedRelation: "albuns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "albuns_membros_utilizador_id_fkey"
            columns: ["utilizador_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      definicoes_nuvem: {
        Row: {
          copia_automatica: boolean
          so_wifi: boolean
          utilizador_id: string
        }
        ComputedFields: never
        Insert: {
          copia_automatica?: boolean
          so_wifi?: boolean
          utilizador_id: string
        }
        Update: {
          copia_automatica?: boolean
          so_wifi?: boolean
          utilizador_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "definicoes_nuvem_utilizador_id_fkey"
            columns: ["utilizador_id"]
            isOneToOne: true
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      ficheiros_nuvem: {
        Row: {
          caminho_storage: string
          criado_em: string
          dono: string
          id: string
          nome: string
          offline: boolean
          pasta: string
          tamanho: number
          tipo: string | null
        }
        ComputedFields: never
        Insert: {
          caminho_storage: string
          criado_em?: string
          dono?: string
          id?: string
          nome: string
          offline?: boolean
          pasta?: string
          tamanho?: number
          tipo?: string | null
        }
        Update: {
          caminho_storage?: string
          criado_em?: string
          dono?: string
          id?: string
          nome?: string
          offline?: boolean
          pasta?: string
          tamanho?: number
          tipo?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ficheiros_nuvem_dono_fkey"
            columns: ["dono"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      links_partilha: {
        Row: {
          ativo: boolean
          dono: string
          expira_em: string | null
          ficheiro_id: string
          id: string
          token: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          dono?: string
          expira_em?: string | null
          ficheiro_id: string
          id?: string
          token?: string
        }
        Update: {
          ativo?: boolean
          dono?: string
          expira_em?: string | null
          ficheiro_id?: string
          id?: string
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "links_partilha_dono_fkey"
            columns: ["dono"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "links_partilha_ficheiro_id_fkey"
            columns: ["ficheiro_id"]
            isOneToOne: false
            referencedRelation: "ficheiros_nuvem"
            referencedColumns: ["id"]
          },
        ]
      }
      perfis: {
        Row: {
          criado_em: string
          id: string
          nome: string
          omnia_id: string
          telefone: string
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          id: string
          nome: string
          omnia_id: string
          telefone: string
        }
        Update: {
          criado_em?: string
          id?: string
          nome?: string
          omnia_id?: string
          telefone?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      albuns_partilhados_comigo: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      bytes_guardados_nuvem: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      espaco_usado_nuvem: { Args: Record<PropertyKey, never>; Returns: number }
      ficheiros_partilhados_comigo: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      gerar_omnia_id: { Args: Record<PropertyKey, never>; Returns: string }
      limite_nuvem: { Args: Record<PropertyKey, never>; Returns: number }
      meus_albuns: { Args: Record<PropertyKey, never>; Returns: string[] }
      meus_ficheiros: { Args: Record<PropertyKey, never>; Returns: string[] }
      procurar_por_omnia_id: {
        Args: { p_omnia_id: string }
        Returns: {
          id: string
          nome: string
        }[]
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
