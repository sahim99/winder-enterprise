export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Database {
  public: {
    Tables: {
      categories: {
        Row: {
          id: string
          name: string
          slug: string
        }
        Insert: {
          id?: string
          name: string
          slug: string
        }
        Update: {
          id?: string
          name?: string
          slug?: string
        }
        Relationships: []
      }
      products: {
        Row: {
          id: string
          name: string
          slug: string
          description: string | null
          price: number
          stock: number
          category_id: string | null
          images: string[]
          is_published: boolean | null
          hsn_code: string | null
          gst_rate: number
          unit: string
          cost_price: number | null
          created_at: string | null
        }
        Insert: {
          id?: string
          name: string
          slug: string
          description?: string | null
          price: number
          stock?: number
          category_id?: string | null
          images?: string[]
          is_published?: boolean | null
          hsn_code?: string | null
          gst_rate?: number
          unit?: string
          cost_price?: number | null
          created_at?: string | null
        }
        Update: {
          id?: string
          name?: string
          slug?: string
          description?: string | null
          price?: number
          stock?: number
          category_id?: string | null
          images?: string[]
          is_published?: boolean | null
          hsn_code?: string | null
          gst_rate?: number
          unit?: string
          cost_price?: number | null
          created_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          }
        ]
      }
      orders: {
        Row: {
          id: string
          customer_name: string
          phone: string
          address: string
          pin_code: string
          city: string
          state: string
          items: Json
          total: number
          status: string
          user_id: string | null
          invoice_no: string | null
          fy_code: string | null
          customer_gstin: string | null
          is_interstate: boolean
          tax_inclusive: boolean
          taxable_total: number
          cgst_total: number
          sgst_total: number
          igst_total: number
          round_off: number
          order_source: string
          cancelled_at: string | null
          cancel_reason: string | null
          credit_note_no: string | null
          created_at: string | null
        }
        Insert: {
          id?: string
          customer_name: string
          phone: string
          address: string
          pin_code: string
          city: string
          state: string
          items: Json
          total: number
          status?: string
          user_id?: string | null
          invoice_no?: string | null
          fy_code?: string | null
          customer_gstin?: string | null
          is_interstate?: boolean
          tax_inclusive?: boolean
          taxable_total?: number
          cgst_total?: number
          sgst_total?: number
          igst_total?: number
          round_off?: number
          order_source?: string
          cancelled_at?: string | null
          cancel_reason?: string | null
          credit_note_no?: string | null
          created_at?: string | null
        }
        Update: {
          id?: string
          customer_name?: string
          phone?: string
          address?: string
          pin_code?: string
          city?: string
          state?: string
          items?: Json
          total?: number
          status?: string
          user_id?: string | null
          invoice_no?: string | null
          fy_code?: string | null
          customer_gstin?: string | null
          is_interstate?: boolean
          tax_inclusive?: boolean
          taxable_total?: number
          cgst_total?: number
          sgst_total?: number
          igst_total?: number
          round_off?: number
          order_source?: string
          cancelled_at?: string | null
          cancel_reason?: string | null
          credit_note_no?: string | null
          created_at?: string | null
        }
        Relationships: []
      }
      shop_gst_settings: {
        Row: {
          id: number
          shop_name: string
          legal_name: string
          gstin: string
          pan: string
          state: string
          state_code: string
          address: string
          city: string
          pin_code: string
          phone: string
          whatsapp_number: string
          email: string
          bank_name: string
          account_number: string
          ifsc_code: string
          branch_name: string
          upi_id: string
          qr_code_url: string
          invoice_prefix: string
          tax_inclusive: boolean
          opening_igst_itc: number
          opening_cgst_itc: number
          opening_sgst_itc: number
          updated_at: string | null
        }
        Insert: Partial<Database['public']['Tables']['shop_gst_settings']['Row']>
        Update: Partial<Database['public']['Tables']['shop_gst_settings']['Row']>
        Relationships: []
      }
      stock_purchases: {
        Row: {
          id: string
          supplier_name: string
          supplier_gstin: string
          supplier_state: string
          supplier_state_code: string
          purchase_invoice_no: string
          purchase_date: string
          is_interstate: boolean
          itc_eligible: boolean
          bill_url: string | null
          status: string
          items: Json
          taxable_total: number
          cgst_total: number
          sgst_total: number
          igst_total: number
          grand_total: number
          notes: string | null
          created_at: string | null
        }
        Insert: Partial<Database['public']['Tables']['stock_purchases']['Row']> & {
          supplier_name: string
          purchase_invoice_no: string
          items: Json
        }
        Update: Partial<Database['public']['Tables']['stock_purchases']['Row']>
        Relationships: []
      }
      profiles: {
        Row: {
          id: string
          name: string | null
          phone: string | null
          role: string
          saved_address: Json | null
          created_at: string | null
        }
        Insert: {
          id: string
          name?: string | null
          phone?: string | null
          role?: string
          saved_address?: Json | null
          created_at?: string | null
        }
        Update: {
          id?: string
          name?: string | null
          phone?: string | null
          role?: string
          saved_address?: Json | null
          created_at?: string | null
        }
        Relationships: []
      }
      wishlist_items: {
        Row: {
          id: string
          user_id: string | null
          product_id: string | null
          created_at: string | null
        }
        Insert: {
          id?: string
          user_id?: string | null
          product_id?: string | null
          created_at?: string | null
        }
        Update: {
          id?: string
          user_id?: string | null
          product_id?: string | null
          created_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "wishlist_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          }
        ]
      }
      payment_methods: {
        Row: {
          id: string
          user_id: string | null
          card_brand: string
          last_four: string
          exp_month: number
          exp_year: number
          is_default: boolean | null
          created_at: string | null
        }
        Insert: {
          id?: string
          user_id?: string | null
          card_brand: string
          last_four: string
          exp_month: number
          exp_year: number
          is_default?: boolean | null
          created_at?: string | null
        }
        Update: {
          id?: string
          user_id?: string | null
          card_brand?: string
          last_four?: string
          exp_month?: number
          exp_year?: number
          is_default?: boolean | null
          created_at?: string | null
        }
        Relationships: []
      }
      support_tickets: {
        Row: {
          id: string
          user_id: string | null
          order_id: string | null
          subject: string
          description: string
          status: string | null
          created_at: string | null
        }
        Insert: {
          id?: string
          user_id?: string | null
          order_id?: string | null
          subject: string
          description: string
          status?: string | null
          created_at?: string | null
        }
        Update: {
          id?: string
          user_id?: string | null
          order_id?: string | null
          subject?: string
          description?: string
          status?: string | null
          created_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "support_tickets_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          }
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      place_order_and_decrement_stock: {
        Args: {
          p_customer_name: string
          p_phone: string
          p_address: string
          p_pin_code: string
          p_city: string
          p_state: string
          p_items: Json
          p_total?: number
          p_user_id?: string | null
          p_customer_gstin?: string | null
          p_order_source?: string
        }
        Returns: Json
      }
      cancel_order_and_restore_stock: {
        Args: {
          p_order_id: string
          p_reason?: string | null
        }
        Returns: Json
      }
      record_stock_purchase_and_increment_stock: {
        Args: {
          p_supplier_name: string
          p_supplier_gstin: string
          p_supplier_state: string
          p_supplier_state_code: string
          p_purchase_invoice_no: string
          p_purchase_date: string
          p_items: Json
          p_bill_url?: string | null
          p_notes?: string | null
        }
        Returns: Json
      }
      void_stock_purchase_and_revert_stock: {
        Args: {
          p_purchase_id: string
        }
        Returns: Json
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

// Extracted types for convenience
export type Product = Database['public']['Tables']['products']['Row'] & {
  categories?: {
    id?: string
    name: string
    slug: string
  } | null
}
export type Category = Database['public']['Tables']['categories']['Row']
export type Order = Database['public']['Tables']['orders']['Row']
export type Profile = Database['public']['Tables']['profiles']['Row']
export type ShopGstSettings = Database['public']['Tables']['shop_gst_settings']['Row']
export type StockPurchase = Database['public']['Tables']['stock_purchases']['Row']
