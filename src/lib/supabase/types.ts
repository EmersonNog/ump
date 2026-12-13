
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "agenda_eventos": {
                  Row: {
                    "arte_path": string | null,"autor_nome": string,"created_at": string,"criado_por": string | null,"data": string,"descricao": string | null,"hora": string | null,"id": string,"local": string | null,"titulo": string
                  }
                  ComputedFields: never
                  Insert: {
                    "arte_path"?: string | null,"autor_nome"?: string,"created_at"?: string,"criado_por"?: string | null,"data": string,"descricao"?: string | null,"hora"?: string | null,"id"?: string,"local"?: string | null,"titulo": string
                  }
                  Update: {
                    "arte_path"?: string | null,"autor_nome"?: string,"created_at"?: string,"criado_por"?: string | null,"data"?: string,"descricao"?: string | null,"hora"?: string | null,"id"?: string,"local"?: string | null,"titulo"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "agenda_eventos_criado_por_fkey"
      columns: ["criado_por"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"agenda_presencas": {
                  Row: {
                    "evento_id": string,"membro_id": string,"updated_at": string,"vai": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "evento_id": string,"membro_id"?: string,"updated_at"?: string,"vai": boolean
                  }
                  Update: {
                    "evento_id"?: string,"membro_id"?: string,"updated_at"?: string,"vai"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "agenda_presencas_evento_id_fkey"
      columns: ["evento_id"]
isOneToOne: false
      referencedRelation: "agenda_eventos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "agenda_presencas_membro_id_fkey"
      columns: ["membro_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"campanhas_ficha": {
                  Row: {
                    "criada_em": string,"criada_por": string | null,"id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "criada_em"?: string,"criada_por"?: string | null,"id"?: string
                  }
                  Update: {
                    "criada_em"?: string,"criada_por"?: string | null,"id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "campanhas_ficha_criada_por_fkey"
      columns: ["criada_por"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"cobrancas": {
                  Row: {
                    "ativa": boolean,"competencia": string | null,"created_at": string,"descricao": string | null,"id": string,"tipo": Database["public"]['Enums']["cobranca_tipo"],"titulo": string,"valor": number,"vencimento": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "ativa"?: boolean,"competencia"?: string | null,"created_at"?: string,"descricao"?: string | null,"id"?: string,"tipo": Database["public"]['Enums']["cobranca_tipo"],"titulo": string,"valor": number,"vencimento"?: string | null
                  }
                  Update: {
                    "ativa"?: boolean,"competencia"?: string | null,"created_at"?: string,"descricao"?: string | null,"id"?: string,"tipo"?: Database["public"]['Enums']["cobranca_tipo"],"titulo"?: string,"valor"?: number,"vencimento"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"comentarios": {
                  Row: {
                    "autor_nome": string,"comunicado_id": string | null,"created_at": string,"evento_id": string | null,"id": string,"membro_id": string,"texto": string
                  }
                  ComputedFields: never
                  Insert: {
                    "autor_nome"?: string,"comunicado_id"?: string | null,"created_at"?: string,"evento_id"?: string | null,"id"?: string,"membro_id"?: string,"texto": string
                  }
                  Update: {
                    "autor_nome"?: string,"comunicado_id"?: string | null,"created_at"?: string,"evento_id"?: string | null,"id"?: string,"membro_id"?: string,"texto"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "comentarios_comunicado_id_fkey"
      columns: ["comunicado_id"]
isOneToOne: false
      referencedRelation: "comunicados"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "comentarios_evento_id_fkey"
      columns: ["evento_id"]
isOneToOne: false
      referencedRelation: "agenda_eventos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "comentarios_membro_id_fkey"
      columns: ["membro_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"comunicados": {
                  Row: {
                    "autor_nome": string,"created_at": string,"criado_por": string | null,"editado_em": string | null,"fixado": boolean,"id": string,"imagem_path": string | null,"texto": string
                  }
                  ComputedFields: never
                  Insert: {
                    "autor_nome"?: string,"created_at"?: string,"criado_por"?: string | null,"editado_em"?: string | null,"fixado"?: boolean,"id"?: string,"imagem_path"?: string | null,"texto": string
                  }
                  Update: {
                    "autor_nome"?: string,"created_at"?: string,"criado_por"?: string | null,"editado_em"?: string | null,"fixado"?: boolean,"id"?: string,"imagem_path"?: string | null,"texto"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "comunicados_criado_por_fkey"
      columns: ["criado_por"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"curtidas": {
                  Row: {
                    "comunicado_id": string | null,"created_at": string,"evento_id": string | null,"id": string,"membro_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "comunicado_id"?: string | null,"created_at"?: string,"evento_id"?: string | null,"id"?: string,"membro_id"?: string
                  }
                  Update: {
                    "comunicado_id"?: string | null,"created_at"?: string,"evento_id"?: string | null,"id"?: string,"membro_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "curtidas_comunicado_id_fkey"
      columns: ["comunicado_id"]
isOneToOne: false
      referencedRelation: "comunicados"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "curtidas_evento_id_fkey"
      columns: ["evento_id"]
isOneToOne: false
      referencedRelation: "agenda_eventos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "curtidas_membro_id_fkey"
      columns: ["membro_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"fichas": {
                  Row: {
                    "atualizado_em": string,"criado_em": string,"deficiencia": string,"escolaridade": string,"estado_civil": string,"faixa_etaria": string,"genero": string,"membro_id": string,"nome_completo": string,"outras_necessidades": string,"tem_filhos": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "atualizado_em"?: string,"criado_em"?: string,"deficiencia": string,"escolaridade": string,"estado_civil": string,"faixa_etaria": string,"genero": string,"membro_id"?: string,"nome_completo": string,"outras_necessidades": string,"tem_filhos": boolean
                  }
                  Update: {
                    "atualizado_em"?: string,"criado_em"?: string,"deficiencia"?: string,"escolaridade"?: string,"estado_civil"?: string,"faixa_etaria"?: string,"genero"?: string,"membro_id"?: string,"nome_completo"?: string,"outras_necessidades"?: string,"tem_filhos"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "fichas_membro_id_fkey"
      columns: ["membro_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"lancamentos": {
                  Row: {
                    "categoria": string,"created_at": string,"criado_por": string | null,"data": string,"detalhes": string,"forma": string,"id": string,"origem": string,"pagamento_id": string | null,"socio_id": string | null,"valor": number
                  }
                  ComputedFields: never
                  Insert: {
                    "categoria"?: string,"created_at"?: string,"criado_por"?: string | null,"data": string,"detalhes": string,"forma"?: string,"id"?: string,"origem"?: string,"pagamento_id"?: string | null,"socio_id"?: string | null,"valor": number
                  }
                  Update: {
                    "categoria"?: string,"created_at"?: string,"criado_por"?: string | null,"data"?: string,"detalhes"?: string,"forma"?: string,"id"?: string,"origem"?: string,"pagamento_id"?: string | null,"socio_id"?: string | null,"valor"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "lancamentos_criado_por_fkey"
      columns: ["criado_por"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lancamentos_pagamento_id_fkey"
      columns: ["pagamento_id"]
isOneToOne: true
      referencedRelation: "pagamentos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lancamentos_socio_id_fkey"
      columns: ["socio_id"]
isOneToOne: false
      referencedRelation: "socios"
      referencedColumns: ["id"]
    }
                  ]
                },"pagamentos": {
                  Row: {
                    "cobranca_id": string,"comprovante_path": string,"created_at": string,"data_pagamento": string,"id": string,"membro_id": string,"motivo": string | null,"observacao": string | null,"revisado_em": string | null,"revisado_por": string | null,"status": Database["public"]['Enums']["pagamento_status"],"valor": number
                  }
                  ComputedFields: never
                  Insert: {
                    "cobranca_id": string,"comprovante_path": string,"created_at"?: string,"data_pagamento": string,"id"?: string,"membro_id": string,"motivo"?: string | null,"observacao"?: string | null,"revisado_em"?: string | null,"revisado_por"?: string | null,"status"?: Database["public"]['Enums']["pagamento_status"],"valor": number
                  }
                  Update: {
                    "cobranca_id"?: string,"comprovante_path"?: string,"created_at"?: string,"data_pagamento"?: string,"id"?: string,"membro_id"?: string,"motivo"?: string | null,"observacao"?: string | null,"revisado_em"?: string | null,"revisado_por"?: string | null,"status"?: Database["public"]['Enums']["pagamento_status"],"valor"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "pagamentos_cobranca_id_fkey"
      columns: ["cobranca_id"]
isOneToOne: false
      referencedRelation: "cobrancas"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pagamentos_membro_id_fkey"
      columns: ["membro_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pagamentos_revisado_por_fkey"
      columns: ["revisado_por"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "app_instalado_em": string | null,"aprovado_em": string | null,"ativo": boolean,"created_at": string,"email": string,"id": string,"nome": string,"papel": Database["public"]['Enums']["papel"],"telefone": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "app_instalado_em"?: string | null,"aprovado_em"?: string | null,"ativo"?: boolean,"created_at"?: string,"email": string,"id": string,"nome": string,"papel"?: Database["public"]['Enums']["papel"],"telefone"?: string | null
                  }
                  Update: {
                    "app_instalado_em"?: string | null,"aprovado_em"?: string | null,"ativo"?: boolean,"created_at"?: string,"email"?: string,"id"?: string,"nome"?: string,"papel"?: Database["public"]['Enums']["papel"],"telefone"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"push_subscriptions": {
                  Row: {
                    "auth": string,"created_at": string,"endpoint": string,"id": string,"p256dh": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "auth": string,"created_at"?: string,"endpoint": string,"id"?: string,"p256dh": string,"user_id": string
                  }
                  Update: {
                    "auth"?: string,"created_at"?: string,"endpoint"?: string,"id"?: string,"p256dh"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "push_subscriptions_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"socios": {
                  Row: {
                    "created_at": string,"id": string,"nascimento": string | null,"nome": string,"situacao": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id": string,"nascimento"?: string | null,"nome": string,"situacao"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"nascimento"?: string | null,"nome"?: string,"situacao"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"stories": {
                  Row: {
                    "autor_id": string,"autor_nome": string,"created_at": string,"expira_em": string,"fundo": string,"id": string,"imagem_path": string | null,"texto": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "autor_id"?: string,"autor_nome"?: string,"created_at"?: string,"expira_em"?: string,"fundo"?: string,"id"?: string,"imagem_path"?: string | null,"texto"?: string | null
                  }
                  Update: {
                    "autor_id"?: string,"autor_nome"?: string,"created_at"?: string,"expira_em"?: string,"fundo"?: string,"id"?: string,"imagem_path"?: string | null,"texto"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "stories_autor_id_fkey"
      columns: ["autor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"story_visualizacoes": {
                  Row: {
                    "membro_id": string,"story_id": string,"visto_em": string
                  }
                  ComputedFields: never
                  Insert: {
                    "membro_id"?: string,"story_id": string,"visto_em"?: string
                  }
                  Update: {
                    "membro_id"?: string,"story_id"?: string,"visto_em"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "story_visualizacoes_membro_id_fkey"
      columns: ["membro_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "story_visualizacoes_story_id_fkey"
      columns: ["story_id"]
isOneToOne: false
      referencedRelation: "stories"
      referencedColumns: ["id"]
    }
                  ]
                },"tentativas_recuperacao": {
                  Row: {
                    "criado_em": string,"email_hash": string,"id": number
                  }
                  ComputedFields: never
                  Insert: {
                    "criado_em"?: string,"email_hash": string,"id"?: never
                  }
                  Update: {
                    "criado_em"?: string,"email_hash"?: string,"id"?: never
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "arquivos_orfaos":
{ Args: Record<PropertyKey, never>; Returns: {
              "bucket": string,"nome": string
            }[]
                           },
"envios_comprovante_hoje":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"is_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"membro_ativo":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"registrar_tentativa_recuperacao":
{ Args: { "p_email_hash": string }; Returns: number
                           }
          }
          Enums: {
            "cobranca_tipo": "mensalidade"|"evento","pagamento_status": "em_analise"|"pago"|"nao_pago","papel": "membro"|"admin"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "cobranca_tipo": ["mensalidade", "evento"],"pagamento_status": ["em_analise", "pago", "nao_pago"],"papel": ["membro", "admin"]
          }
        }
} as const
