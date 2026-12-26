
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
            "administrators": {
                  Row: {
                    "created_at": string,"created_by": string | null,"is_active": boolean,"is_owner": boolean,"profile_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"is_active"?: boolean,"is_owner"?: boolean,"profile_id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"is_active"?: boolean,"is_owner"?: boolean,"profile_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "administrators_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "administrators_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"audit_logs": {
                  Row: {
                    "action": string,"actor_id": string | null,"created_at": string,"id": number,"new_data": Json | null,"old_data": Json | null,"record_id": string | null,"table_name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"created_at"?: string,"id"?: never,"new_data"?: Json | null,"old_data"?: Json | null,"record_id"?: string | null,"table_name": string
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"created_at"?: string,"id"?: never,"new_data"?: Json | null,"old_data"?: Json | null,"record_id"?: string | null,"table_name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"bookings": {
                  Row: {
                    "brand_id": string | null,"cancel_reason": string | null,"contact_email": string | null,"contact_name": string,"contact_phone": string,"created_at": string,"created_by": string | null,"customer_id": string,"device_label": string | null,"id": string,"idempotency_key": string,"is_demo": boolean,"issue_description": string,"model_id": string | null,"notes": string | null,"pickup_address": string | null,"preferred_date": string,"preferred_slot": string,"quoted_price_max_paise": number | null,"quoted_price_paise": number | null,"reference": string,"repair_option_id": string | null,"service_id": string | null,"service_method": Database["public"]['Enums']["service_method"],"source": string,"status": Database["public"]['Enums']["booking_status"],"updated_at": string,"whatsapp_consent": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "brand_id"?: string | null,"cancel_reason"?: string | null,"contact_email"?: string | null,"contact_name": string,"contact_phone": string,"created_at"?: string,"created_by"?: string | null,"customer_id": string,"device_label"?: string | null,"id"?: string,"idempotency_key": string,"is_demo"?: boolean,"issue_description": string,"model_id"?: string | null,"notes"?: string | null,"pickup_address"?: string | null,"preferred_date": string,"preferred_slot": string,"quoted_price_max_paise"?: number | null,"quoted_price_paise"?: number | null,"reference": string,"repair_option_id"?: string | null,"service_id"?: string | null,"service_method"?: Database["public"]['Enums']["service_method"],"source"?: string,"status"?: Database["public"]['Enums']["booking_status"],"updated_at"?: string,"whatsapp_consent"?: boolean
                  }
                  Update: {
                    "brand_id"?: string | null,"cancel_reason"?: string | null,"contact_email"?: string | null,"contact_name"?: string,"contact_phone"?: string,"created_at"?: string,"created_by"?: string | null,"customer_id"?: string,"device_label"?: string | null,"id"?: string,"idempotency_key"?: string,"is_demo"?: boolean,"issue_description"?: string,"model_id"?: string | null,"notes"?: string | null,"pickup_address"?: string | null,"preferred_date"?: string,"preferred_slot"?: string,"quoted_price_max_paise"?: number | null,"quoted_price_paise"?: number | null,"reference"?: string,"repair_option_id"?: string | null,"service_id"?: string | null,"service_method"?: Database["public"]['Enums']["service_method"],"source"?: string,"status"?: Database["public"]['Enums']["booking_status"],"updated_at"?: string,"whatsapp_consent"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "bookings_brand_id_fkey"
      columns: ["brand_id"]
isOneToOne: false
      referencedRelation: "catalog_prices"
      referencedColumns: ["brand_id"]
    },{
      foreignKeyName: "bookings_brand_id_fkey"
      columns: ["brand_id"]
isOneToOne: false
      referencedRelation: "phone_brands"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bookings_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bookings_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bookings_model_id_fkey"
      columns: ["model_id"]
isOneToOne: false
      referencedRelation: "catalog_prices"
      referencedColumns: ["model_id"]
    },{
      foreignKeyName: "bookings_model_id_fkey"
      columns: ["model_id"]
isOneToOne: false
      referencedRelation: "phone_models"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bookings_repair_option_id_fkey"
      columns: ["repair_option_id"]
isOneToOne: false
      referencedRelation: "catalog_prices"
      referencedColumns: ["option_id"]
    },{
      foreignKeyName: "bookings_repair_option_id_fkey"
      columns: ["repair_option_id"]
isOneToOne: false
      referencedRelation: "repair_options"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bookings_service_id_fkey"
      columns: ["service_id"]
isOneToOne: false
      referencedRelation: "catalog_prices"
      referencedColumns: ["service_id"]
    },{
      foreignKeyName: "bookings_service_id_fkey"
      columns: ["service_id"]
isOneToOne: false
      referencedRelation: "repair_services"
      referencedColumns: ["id"]
    }
                  ]
                },"business_settings": {
                  Row: {
                    "created_at": string,"description": string | null,"is_public": boolean,"key": string,"updated_at": string,"updated_by": string | null,"value": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"description"?: string | null,"is_public"?: boolean,"key": string,"updated_at"?: string,"updated_by"?: string | null,"value": NonNullable<Json>
                  }
                  Update: {
                    "created_at"?: string,"description"?: string | null,"is_public"?: boolean,"key"?: string,"updated_at"?: string,"updated_by"?: string | null,"value"?: NonNullable<Json>
                  }
                  Relationships: [
                    {
      foreignKeyName: "business_settings_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"contact_enquiries": {
                  Row: {
                    "created_at": string,"email": string | null,"handled_by": string | null,"id": string,"message": string,"name": string,"phone": string | null,"status": Database["public"]['Enums']["enquiry_status"],"subject": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"email"?: string | null,"handled_by"?: string | null,"id"?: string,"message": string,"name": string,"phone"?: string | null,"status"?: Database["public"]['Enums']["enquiry_status"],"subject"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"email"?: string | null,"handled_by"?: string | null,"id"?: string,"message"?: string,"name"?: string,"phone"?: string | null,"status"?: Database["public"]['Enums']["enquiry_status"],"subject"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "contact_enquiries_handled_by_fkey"
      columns: ["handled_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"customers": {
                  Row: {
                    "address": string | null,"created_at": string,"email": string | null,"full_name": string,"id": string,"is_demo": boolean,"notes": string | null,"phone": string,"profile_id": string | null,"updated_at": string,"whatsapp_opt_in": boolean,"whatsapp_opt_in_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"created_at"?: string,"email"?: string | null,"full_name": string,"id"?: string,"is_demo"?: boolean,"notes"?: string | null,"phone": string,"profile_id"?: string | null,"updated_at"?: string,"whatsapp_opt_in"?: boolean,"whatsapp_opt_in_at"?: string | null
                  }
                  Update: {
                    "address"?: string | null,"created_at"?: string,"email"?: string | null,"full_name"?: string,"id"?: string,"is_demo"?: boolean,"notes"?: string | null,"phone"?: string,"profile_id"?: string | null,"updated_at"?: string,"whatsapp_opt_in"?: boolean,"whatsapp_opt_in_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "customers_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"diagnosis_reports": {
                  Row: {
                    "created_at": string,"created_by": string | null,"customer_summary": string | null,"estimated_cost_paise": number | null,"expected_completion_date": string | null,"id": string,"inspection_findings": string,"parts_required": string | null,"physical_condition": string | null,"recommended_repairs": string | null,"repair_job_id": string,"reported_issue": string,"technician_id": string | null,"technician_notes": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"customer_summary"?: string | null,"estimated_cost_paise"?: number | null,"expected_completion_date"?: string | null,"id"?: string,"inspection_findings": string,"parts_required"?: string | null,"physical_condition"?: string | null,"recommended_repairs"?: string | null,"repair_job_id": string,"reported_issue": string,"technician_id"?: string | null,"technician_notes"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"customer_summary"?: string | null,"estimated_cost_paise"?: number | null,"expected_completion_date"?: string | null,"id"?: string,"inspection_findings"?: string,"parts_required"?: string | null,"physical_condition"?: string | null,"recommended_repairs"?: string | null,"repair_job_id"?: string,"reported_issue"?: string,"technician_id"?: string | null,"technician_notes"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "diagnosis_reports_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "diagnosis_reports_repair_job_id_fkey"
      columns: ["repair_job_id"]
isOneToOne: false
      referencedRelation: "repair_jobs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "diagnosis_reports_technician_id_fkey"
      columns: ["technician_id"]
isOneToOne: false
      referencedRelation: "technicians"
      referencedColumns: ["id"]
    }
                  ]
                },"document_counters": {
                  Row: {
                    "doc_type": string,"last_value": number,"year": number
                  }
                  ComputedFields: never
                  Insert: {
                    "doc_type": string,"last_value"?: number,"year": number
                  }
                  Update: {
                    "doc_type"?: string,"last_value"?: number,"year"?: number
                  }
                  Relationships: [
                    
                  ]
                },"faqs": {
                  Row: {
                    "answer": string,"category": string,"created_at": string,"id": string,"is_demo": boolean,"is_published": boolean,"question": string,"service_id": string | null,"sort_order": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "answer": string,"category"?: string,"created_at"?: string,"id"?: string,"is_demo"?: boolean,"is_published"?: boolean,"question": string,"service_id"?: string | null,"sort_order"?: number,"updated_at"?: string
                  }
                  Update: {
                    "answer"?: string,"category"?: string,"created_at"?: string,"id"?: string,"is_demo"?: boolean,"is_published"?: boolean,"question"?: string,"service_id"?: string | null,"sort_order"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "faqs_service_id_fkey"
      columns: ["service_id"]
isOneToOne: false
      referencedRelation: "catalog_prices"
      referencedColumns: ["service_id"]
    },{
      foreignKeyName: "faqs_service_id_fkey"
      columns: ["service_id"]
isOneToOne: false
      referencedRelation: "repair_services"
      referencedColumns: ["id"]
    }
                  ]
                },"gallery_images": {
                  Row: {
                    "after_path": string | null,"before_path": string | null,"created_at": string,"created_by": string | null,"description": string | null,"id": string,"is_published": boolean,"model_id": string | null,"problem": string | null,"repair_job_id": string | null,"result": string | null,"service_id": string | null,"sort_order": number,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "after_path"?: string | null,"before_path"?: string | null,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"id"?: string,"is_published"?: boolean,"model_id"?: string | null,"problem"?: string | null,"repair_job_id"?: string | null,"result"?: string | null,"service_id"?: string | null,"sort_order"?: number,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "after_path"?: string | null,"before_path"?: string | null,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"id"?: string,"is_published"?: boolean,"model_id"?: string | null,"problem"?: string | null,"repair_job_id"?: string | null,"result"?: string | null,"service_id"?: string | null,"sort_order"?: number,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "gallery_images_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "gallery_images_model_id_fkey"
      columns: ["model_id"]
isOneToOne: false
      referencedRelation: "catalog_prices"
      referencedColumns: ["model_id"]
    },{
      foreignKeyName: "gallery_images_model_id_fkey"
      columns: ["model_id"]
isOneToOne: false
      referencedRelation: "phone_models"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "gallery_images_repair_job_id_fkey"
      columns: ["repair_job_id"]
isOneToOne: false
      referencedRelation: "repair_jobs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "gallery_images_service_id_fkey"
      columns: ["service_id"]
isOneToOne: false
      referencedRelation: "catalog_prices"
      referencedColumns: ["service_id"]
    },{
      foreignKeyName: "gallery_images_service_id_fkey"
      columns: ["service_id"]
isOneToOne: false
      referencedRelation: "repair_services"
      referencedColumns: ["id"]
    }
                  ]
                },"inventory": {
                  Row: {
                    "category": string,"created_at": string,"id": string,"is_active": boolean,"is_demo": boolean,"min_stock": number,"name": string,"part_grade": Database["public"]['Enums']["part_grade"],"purchase_cost_paise": number,"quantity": number,"selling_price_paise": number,"sku": string,"supplier": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category": string,"created_at"?: string,"id"?: string,"is_active"?: boolean,"is_demo"?: boolean,"min_stock"?: number,"name": string,"part_grade"?: Database["public"]['Enums']["part_grade"],"purchase_cost_paise"?: number,"quantity"?: number,"selling_price_paise"?: number,"sku": string,"supplier"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "category"?: string,"created_at"?: string,"id"?: string,"is_active"?: boolean,"is_demo"?: boolean,"min_stock"?: number,"name"?: string,"part_grade"?: Database["public"]['Enums']["part_grade"],"purchase_cost_paise"?: number,"quantity"?: number,"selling_price_paise"?: number,"sku"?: string,"supplier"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"inventory_compatible_models": {
                  Row: {
                    "inventory_id": string,"model_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "inventory_id": string,"model_id": string
                  }
                  Update: {
                    "inventory_id"?: string,"model_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "inventory_compatible_models_inventory_id_fkey"
      columns: ["inventory_id"]
isOneToOne: false
      referencedRelation: "inventory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "inventory_compatible_models_inventory_id_fkey"
      columns: ["inventory_id"]
isOneToOne: false
      referencedRelation: "inventory_low_stock"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "inventory_compatible_models_model_id_fkey"
      columns: ["model_id"]
isOneToOne: false
      referencedRelation: "catalog_prices"
      referencedColumns: ["model_id"]
    },{
      foreignKeyName: "inventory_compatible_models_model_id_fkey"
      columns: ["model_id"]
isOneToOne: false
      referencedRelation: "phone_models"
      referencedColumns: ["id"]
    }
                  ]
                },"inventory_transactions": {
                  Row: {
                    "created_at": string,"created_by": string | null,"id": number,"inventory_id": string,"note": string | null,"quantity_change": number,"reason": Database["public"]['Enums']["inventory_reason"],"repair_job_id": string | null,"unit_cost_paise": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: never,"inventory_id": string,"note"?: string | null,"quantity_change": number,"reason": Database["public"]['Enums']["inventory_reason"],"repair_job_id"?: string | null,"unit_cost_paise"?: number | null
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: never,"inventory_id"?: string,"note"?: string | null,"quantity_change"?: number,"reason"?: Database["public"]['Enums']["inventory_reason"],"repair_job_id"?: string | null,"unit_cost_paise"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "inventory_transactions_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "inventory_transactions_inventory_id_fkey"
      columns: ["inventory_id"]
isOneToOne: false
      referencedRelation: "inventory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "inventory_transactions_inventory_id_fkey"
      columns: ["inventory_id"]
isOneToOne: false
      referencedRelation: "inventory_low_stock"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "inventory_transactions_repair_job_id_fkey"
      columns: ["repair_job_id"]
isOneToOne: false
      referencedRelation: "repair_jobs"
      referencedColumns: ["id"]
    }
                  ]
                },"invoices": {
                  Row: {
                    "amount_paid_paise": number,"created_at": string,"created_by": string | null,"customer_id": string,"discount_paise": number,"due_date": string | null,"id": string,"issued_at": string | null,"line_items": NonNullable<Json>,"notes": string | null,"number": string,"quotation_id": string | null,"repair_job_id": string | null,"status": Database["public"]['Enums']["invoice_status"],"subtotal_paise": number,"tax_paise": number,"total_paise": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_paid_paise"?: number,"created_at"?: string,"created_by"?: string | null,"customer_id": string,"discount_paise"?: number,"due_date"?: string | null,"id"?: string,"issued_at"?: string | null,"line_items"?: NonNullable<Json>,"notes"?: string | null,"number": string,"quotation_id"?: string | null,"repair_job_id"?: string | null,"status"?: Database["public"]['Enums']["invoice_status"],"subtotal_paise"?: number,"tax_paise"?: number,"total_paise"?: number,"updated_at"?: string
                  }
                  Update: {
                    "amount_paid_paise"?: number,"created_at"?: string,"created_by"?: string | null,"customer_id"?: string,"discount_paise"?: number,"due_date"?: string | null,"id"?: string,"issued_at"?: string | null,"line_items"?: NonNullable<Json>,"notes"?: string | null,"number"?: string,"quotation_id"?: string | null,"repair_job_id"?: string | null,"status"?: Database["public"]['Enums']["invoice_status"],"subtotal_paise"?: number,"tax_paise"?: number,"total_paise"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "invoices_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invoices_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invoices_quotation_id_fkey"
      columns: ["quotation_id"]
isOneToOne: false
      referencedRelation: "quotations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invoices_repair_job_id_fkey"
      columns: ["repair_job_id"]
isOneToOne: false
      referencedRelation: "repair_jobs"
      referencedColumns: ["id"]
    }
                  ]
                },"model_repair_services": {
                  Row: {
                    "availability_note": string | null,"created_at": string,"id": string,"is_available": boolean,"is_demo": boolean,"model_id": string,"service_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "availability_note"?: string | null,"created_at"?: string,"id"?: string,"is_available"?: boolean,"is_demo"?: boolean,"model_id": string,"service_id": string,"updated_at"?: string
                  }
                  Update: {
                    "availability_note"?: string | null,"created_at"?: string,"id"?: string,"is_available"?: boolean,"is_demo"?: boolean,"model_id"?: string,"service_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "model_repair_services_model_id_fkey"
      columns: ["model_id"]
isOneToOne: false
      referencedRelation: "catalog_prices"
      referencedColumns: ["model_id"]
    },{
      foreignKeyName: "model_repair_services_model_id_fkey"
      columns: ["model_id"]
isOneToOne: false
      referencedRelation: "phone_models"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "model_repair_services_service_id_fkey"
      columns: ["service_id"]
isOneToOne: false
      referencedRelation: "catalog_prices"
      referencedColumns: ["service_id"]
    },{
      foreignKeyName: "model_repair_services_service_id_fkey"
      columns: ["service_id"]
isOneToOne: false
      referencedRelation: "repair_services"
      referencedColumns: ["id"]
    }
                  ]
                },"notification_logs": {
                  Row: {
                    "booking_id": string | null,"channel": Database["public"]['Enums']["notification_channel"],"created_at": string,"error": string | null,"id": number,"payload": NonNullable<Json>,"provider_message_id": string | null,"recipient": string,"repair_job_id": string | null,"status": Database["public"]['Enums']["notification_status"],"template": string
                  }
                  ComputedFields: never
                  Insert: {
                    "booking_id"?: string | null,"channel": Database["public"]['Enums']["notification_channel"],"created_at"?: string,"error"?: string | null,"id"?: never,"payload"?: NonNullable<Json>,"provider_message_id"?: string | null,"recipient": string,"repair_job_id"?: string | null,"status"?: Database["public"]['Enums']["notification_status"],"template": string
                  }
                  Update: {
                    "booking_id"?: string | null,"channel"?: Database["public"]['Enums']["notification_channel"],"created_at"?: string,"error"?: string | null,"id"?: never,"payload"?: NonNullable<Json>,"provider_message_id"?: string | null,"recipient"?: string,"repair_job_id"?: string | null,"status"?: Database["public"]['Enums']["notification_status"],"template"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notification_logs_booking_id_fkey"
      columns: ["booking_id"]
isOneToOne: false
      referencedRelation: "bookings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notification_logs_repair_job_id_fkey"
      columns: ["repair_job_id"]
isOneToOne: false
      referencedRelation: "repair_jobs"
      referencedColumns: ["id"]
    }
                  ]
                },"payments": {
                  Row: {
                    "amount_paise": number,"booking_id": string | null,"captured_at": string | null,"created_at": string,"currency": string,"customer_id": string | null,"id": string,"invoice_id": string | null,"method": Database["public"]['Enums']["payment_method"],"provider": string | null,"provider_order_id": string | null,"provider_payload": Json | null,"provider_payment_id": string | null,"purpose": string,"quotation_id": string | null,"recorded_by": string | null,"repair_job_id": string | null,"status": Database["public"]['Enums']["payment_txn_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_paise": number,"booking_id"?: string | null,"captured_at"?: string | null,"created_at"?: string,"currency"?: string,"customer_id"?: string | null,"id"?: string,"invoice_id"?: string | null,"method": Database["public"]['Enums']["payment_method"],"provider"?: string | null,"provider_order_id"?: string | null,"provider_payload"?: Json | null,"provider_payment_id"?: string | null,"purpose"?: string,"quotation_id"?: string | null,"recorded_by"?: string | null,"repair_job_id"?: string | null,"status"?: Database["public"]['Enums']["payment_txn_status"],"updated_at"?: string
                  }
                  Update: {
                    "amount_paise"?: number,"booking_id"?: string | null,"captured_at"?: string | null,"created_at"?: string,"currency"?: string,"customer_id"?: string | null,"id"?: string,"invoice_id"?: string | null,"method"?: Database["public"]['Enums']["payment_method"],"provider"?: string | null,"provider_order_id"?: string | null,"provider_payload"?: Json | null,"provider_payment_id"?: string | null,"purpose"?: string,"quotation_id"?: string | null,"recorded_by"?: string | null,"repair_job_id"?: string | null,"status"?: Database["public"]['Enums']["payment_txn_status"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "payments_booking_id_fkey"
      columns: ["booking_id"]
isOneToOne: false
      referencedRelation: "bookings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_invoice_id_fkey"
      columns: ["invoice_id"]
isOneToOne: false
      referencedRelation: "invoices"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_quotation_id_fkey"
      columns: ["quotation_id"]
isOneToOne: false
      referencedRelation: "quotations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_recorded_by_fkey"
      columns: ["recorded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_repair_job_id_fkey"
      columns: ["repair_job_id"]
isOneToOne: false
      referencedRelation: "repair_jobs"
      referencedColumns: ["id"]
    }
                  ]
                },"phone_brands": {
                  Row: {
                    "created_at": string,"id": string,"is_active": boolean,"is_demo": boolean,"logo_url": string | null,"name": string,"slug": string,"sort_order": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"is_active"?: boolean,"is_demo"?: boolean,"logo_url"?: string | null,"name": string,"slug": string,"sort_order"?: number,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"is_active"?: boolean,"is_demo"?: boolean,"logo_url"?: string | null,"name"?: string,"slug"?: string,"sort_order"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"phone_models": {
                  Row: {
                    "brand_id": string,"created_at": string,"id": string,"image_url": string | null,"is_active": boolean,"is_demo": boolean,"name": string,"release_year": number | null,"series": string | null,"slug": string,"sort_order": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "brand_id": string,"created_at"?: string,"id"?: string,"image_url"?: string | null,"is_active"?: boolean,"is_demo"?: boolean,"name": string,"release_year"?: number | null,"series"?: string | null,"slug": string,"sort_order"?: number,"updated_at"?: string
                  }
                  Update: {
                    "brand_id"?: string,"created_at"?: string,"id"?: string,"image_url"?: string | null,"is_active"?: boolean,"is_demo"?: boolean,"name"?: string,"release_year"?: number | null,"series"?: string | null,"slug"?: string,"sort_order"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "phone_models_brand_id_fkey"
      columns: ["brand_id"]
isOneToOne: false
      referencedRelation: "catalog_prices"
      referencedColumns: ["brand_id"]
    },{
      foreignKeyName: "phone_models_brand_id_fkey"
      columns: ["brand_id"]
isOneToOne: false
      referencedRelation: "phone_brands"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "avatar_url": string | null,"created_at": string,"email": string | null,"full_name": string | null,"id": string,"phone": string | null,"phone_verified_at": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_url"?: string | null,"created_at"?: string,"email"?: string | null,"full_name"?: string | null,"id": string,"phone"?: string | null,"phone_verified_at"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "avatar_url"?: string | null,"created_at"?: string,"email"?: string | null,"full_name"?: string | null,"id"?: string,"phone"?: string | null,"phone_verified_at"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"quotation_items": {
                  Row: {
                    "description": string,"id": string,"inventory_id": string | null,"line_total_paise": number | null,"quantity": number,"quotation_id": string,"service_id": string | null,"sort_order": number,"unit_price_paise": number
                  }
                  ComputedFields: never
                  Insert: {
                    "description": string,"id"?: string,"inventory_id"?: string | null,"line_total_paise"?: never,"quantity"?: number,"quotation_id": string,"service_id"?: string | null,"sort_order"?: number,"unit_price_paise": number
                  }
                  Update: {
                    "description"?: string,"id"?: string,"inventory_id"?: string | null,"line_total_paise"?: never,"quantity"?: number,"quotation_id"?: string,"service_id"?: string | null,"sort_order"?: number,"unit_price_paise"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "quotation_items_inventory_id_fkey"
      columns: ["inventory_id"]
isOneToOne: false
      referencedRelation: "inventory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quotation_items_inventory_id_fkey"
      columns: ["inventory_id"]
isOneToOne: false
      referencedRelation: "inventory_low_stock"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quotation_items_quotation_id_fkey"
      columns: ["quotation_id"]
isOneToOne: false
      referencedRelation: "quotations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quotation_items_service_id_fkey"
      columns: ["service_id"]
isOneToOne: false
      referencedRelation: "catalog_prices"
      referencedColumns: ["service_id"]
    },{
      foreignKeyName: "quotation_items_service_id_fkey"
      columns: ["service_id"]
isOneToOne: false
      referencedRelation: "repair_services"
      referencedColumns: ["id"]
    }
                  ]
                },"quotations": {
                  Row: {
                    "approval_channel": string | null,"approved_by_staff": string | null,"created_at": string,"created_by": string | null,"discount_paise": number,"id": string,"notes": string | null,"number": string,"repair_job_id": string,"responded_at": string | null,"sent_at": string | null,"status": Database["public"]['Enums']["quotation_status"],"subtotal_paise": number,"tax_paise": number,"total_paise": number,"updated_at": string,"valid_until": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "approval_channel"?: string | null,"approved_by_staff"?: string | null,"created_at"?: string,"created_by"?: string | null,"discount_paise"?: number,"id"?: string,"notes"?: string | null,"number": string,"repair_job_id": string,"responded_at"?: string | null,"sent_at"?: string | null,"status"?: Database["public"]['Enums']["quotation_status"],"subtotal_paise"?: number,"tax_paise"?: number,"total_paise"?: number,"updated_at"?: string,"valid_until"?: string | null
                  }
                  Update: {
                    "approval_channel"?: string | null,"approved_by_staff"?: string | null,"created_at"?: string,"created_by"?: string | null,"discount_paise"?: number,"id"?: string,"notes"?: string | null,"number"?: string,"repair_job_id"?: string,"responded_at"?: string | null,"sent_at"?: string | null,"status"?: Database["public"]['Enums']["quotation_status"],"subtotal_paise"?: number,"tax_paise"?: number,"total_paise"?: number,"updated_at"?: string,"valid_until"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "quotations_approved_by_staff_fkey"
      columns: ["approved_by_staff"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quotations_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quotations_repair_job_id_fkey"
      columns: ["repair_job_id"]
isOneToOne: false
      referencedRelation: "repair_jobs"
      referencedColumns: ["id"]
    }
                  ]
                },"rate_limits": {
                  Row: {
                    "bucket": string,"hits": number,"window_start": string
                  }
                  ComputedFields: never
                  Insert: {
                    "bucket": string,"hits"?: number,"window_start": string
                  }
                  Update: {
                    "bucket"?: string,"hits"?: number,"window_start"?: string
                  }
                  Relationships: [
                    
                  ]
                },"repair_jobs": {
                  Row: {
                    "accessories_received": string | null,"booking_id": string | null,"completed_at": string | null,"created_at": string,"created_by": string | null,"customer_id": string,"delivered_at": string | null,"device_condition_on_receipt": string | null,"device_label": string | null,"expected_completion_date": string | null,"id": string,"imei_last4": string | null,"is_demo": boolean,"model_id": string | null,"payment_status": Database["public"]['Enums']["payment_status"],"received_at": string | null,"reference": string,"service_id": string | null,"status": Database["public"]['Enums']["repair_status"],"technician_id": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accessories_received"?: string | null,"booking_id"?: string | null,"completed_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"customer_id": string,"delivered_at"?: string | null,"device_condition_on_receipt"?: string | null,"device_label"?: string | null,"expected_completion_date"?: string | null,"id"?: string,"imei_last4"?: string | null,"is_demo"?: boolean,"model_id"?: string | null,"payment_status"?: Database["public"]['Enums']["payment_status"],"received_at"?: string | null,"reference": string,"service_id"?: string | null,"status"?: Database["public"]['Enums']["repair_status"],"technician_id"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "accessories_received"?: string | null,"booking_id"?: string | null,"completed_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"customer_id"?: string,"delivered_at"?: string | null,"device_condition_on_receipt"?: string | null,"device_label"?: string | null,"expected_completion_date"?: string | null,"id"?: string,"imei_last4"?: string | null,"is_demo"?: boolean,"model_id"?: string | null,"payment_status"?: Database["public"]['Enums']["payment_status"],"received_at"?: string | null,"reference"?: string,"service_id"?: string | null,"status"?: Database["public"]['Enums']["repair_status"],"technician_id"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "repair_jobs_booking_id_fkey"
      columns: ["booking_id"]
isOneToOne: true
      referencedRelation: "bookings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "repair_jobs_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "repair_jobs_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "repair_jobs_model_id_fkey"
      columns: ["model_id"]
isOneToOne: false
      referencedRelation: "catalog_prices"
      referencedColumns: ["model_id"]
    },{
      foreignKeyName: "repair_jobs_model_id_fkey"
      columns: ["model_id"]
isOneToOne: false
      referencedRelation: "phone_models"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "repair_jobs_service_id_fkey"
      columns: ["service_id"]
isOneToOne: false
      referencedRelation: "catalog_prices"
      referencedColumns: ["service_id"]
    },{
      foreignKeyName: "repair_jobs_service_id_fkey"
      columns: ["service_id"]
isOneToOne: false
      referencedRelation: "repair_services"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "repair_jobs_technician_id_fkey"
      columns: ["technician_id"]
isOneToOne: false
      referencedRelation: "technicians"
      referencedColumns: ["id"]
    }
                  ]
                },"repair_notes": {
                  Row: {
                    "author_id": string | null,"body": string,"created_at": string,"id": string,"is_customer_visible": boolean,"repair_job_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id"?: string | null,"body": string,"created_at"?: string,"id"?: string,"is_customer_visible"?: boolean,"repair_job_id": string
                  }
                  Update: {
                    "author_id"?: string | null,"body"?: string,"created_at"?: string,"id"?: string,"is_customer_visible"?: boolean,"repair_job_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "repair_notes_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "repair_notes_repair_job_id_fkey"
      columns: ["repair_job_id"]
isOneToOne: false
      referencedRelation: "repair_jobs"
      referencedColumns: ["id"]
    }
                  ]
                },"repair_options": {
                  Row: {
                    "created_at": string,"description": string | null,"id": string,"is_active": boolean,"is_demo": boolean,"name": string,"part_grade": Database["public"]['Enums']["part_grade"],"service_id": string,"slug": string,"sort_order": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"description"?: string | null,"id"?: string,"is_active"?: boolean,"is_demo"?: boolean,"name": string,"part_grade"?: Database["public"]['Enums']["part_grade"],"service_id": string,"slug": string,"sort_order"?: number,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"description"?: string | null,"id"?: string,"is_active"?: boolean,"is_demo"?: boolean,"name"?: string,"part_grade"?: Database["public"]['Enums']["part_grade"],"service_id"?: string,"slug"?: string,"sort_order"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "repair_options_service_id_fkey"
      columns: ["service_id"]
isOneToOne: false
      referencedRelation: "catalog_prices"
      referencedColumns: ["service_id"]
    },{
      foreignKeyName: "repair_options_service_id_fkey"
      columns: ["service_id"]
isOneToOne: false
      referencedRelation: "repair_services"
      referencedColumns: ["id"]
    }
                  ]
                },"repair_parts": {
                  Row: {
                    "added_by": string | null,"created_at": string,"id": string,"inventory_id": string,"quantity": number,"repair_job_id": string,"unit_price_paise": number
                  }
                  ComputedFields: never
                  Insert: {
                    "added_by"?: string | null,"created_at"?: string,"id"?: string,"inventory_id": string,"quantity"?: number,"repair_job_id": string,"unit_price_paise": number
                  }
                  Update: {
                    "added_by"?: string | null,"created_at"?: string,"id"?: string,"inventory_id"?: string,"quantity"?: number,"repair_job_id"?: string,"unit_price_paise"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "repair_parts_added_by_fkey"
      columns: ["added_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "repair_parts_inventory_id_fkey"
      columns: ["inventory_id"]
isOneToOne: false
      referencedRelation: "inventory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "repair_parts_inventory_id_fkey"
      columns: ["inventory_id"]
isOneToOne: false
      referencedRelation: "inventory_low_stock"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "repair_parts_repair_job_id_fkey"
      columns: ["repair_job_id"]
isOneToOne: false
      referencedRelation: "repair_jobs"
      referencedColumns: ["id"]
    }
                  ]
                },"repair_services": {
                  Row: {
                    "component": Database["public"]['Enums']["device_component"],"created_at": string,"default_duration_minutes": number | null,"default_warranty_days": number | null,"description": string,"icon": string | null,"id": string,"is_active": boolean,"is_demo": boolean,"name": string,"procedure_steps": (string)[],"requires_inspection": boolean,"short_description": string,"slug": string,"sort_order": number,"symptoms": (string)[],"updated_at": string,"warranty_terms": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "component"?: Database["public"]['Enums']["device_component"],"created_at"?: string,"default_duration_minutes"?: number | null,"default_warranty_days"?: number | null,"description"?: string,"icon"?: string | null,"id"?: string,"is_active"?: boolean,"is_demo"?: boolean,"name": string,"procedure_steps"?: (string)[],"requires_inspection"?: boolean,"short_description"?: string,"slug": string,"sort_order"?: number,"symptoms"?: (string)[],"updated_at"?: string,"warranty_terms"?: string | null
                  }
                  Update: {
                    "component"?: Database["public"]['Enums']["device_component"],"created_at"?: string,"default_duration_minutes"?: number | null,"default_warranty_days"?: number | null,"description"?: string,"icon"?: string | null,"id"?: string,"is_active"?: boolean,"is_demo"?: boolean,"name"?: string,"procedure_steps"?: (string)[],"requires_inspection"?: boolean,"short_description"?: string,"slug"?: string,"sort_order"?: number,"symptoms"?: (string)[],"updated_at"?: string,"warranty_terms"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"repair_status_history": {
                  Row: {
                    "changed_by": string | null,"created_at": string,"customer_note": string | null,"id": number,"repair_job_id": string,"status": Database["public"]['Enums']["repair_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "changed_by"?: string | null,"created_at"?: string,"customer_note"?: string | null,"id"?: never,"repair_job_id": string,"status": Database["public"]['Enums']["repair_status"]
                  }
                  Update: {
                    "changed_by"?: string | null,"created_at"?: string,"customer_note"?: string | null,"id"?: never,"repair_job_id"?: string,"status"?: Database["public"]['Enums']["repair_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "repair_status_history_changed_by_fkey"
      columns: ["changed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "repair_status_history_repair_job_id_fkey"
      columns: ["repair_job_id"]
isOneToOne: false
      referencedRelation: "repair_jobs"
      referencedColumns: ["id"]
    }
                  ]
                },"reviews": {
                  Row: {
                    "author_name": string,"body": string | null,"created_at": string,"created_by": string | null,"external_id": string | null,"id": string,"is_demo": boolean,"is_published": boolean,"rating": number,"review_date": string | null,"source": Database["public"]['Enums']["review_source"],"source_url": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_name": string,"body"?: string | null,"created_at"?: string,"created_by"?: string | null,"external_id"?: string | null,"id"?: string,"is_demo"?: boolean,"is_published"?: boolean,"rating": number,"review_date"?: string | null,"source"?: Database["public"]['Enums']["review_source"],"source_url"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "author_name"?: string,"body"?: string | null,"created_at"?: string,"created_by"?: string | null,"external_id"?: string | null,"id"?: string,"is_demo"?: boolean,"is_published"?: boolean,"rating"?: number,"review_date"?: string | null,"source"?: Database["public"]['Enums']["review_source"],"source_url"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reviews_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"service_prices": {
                  Row: {
                    "created_at": string,"duration_minutes": number | null,"id": string,"in_stock": boolean,"is_active": boolean,"is_demo": boolean,"model_repair_service_id": string,"price_max_paise": number | null,"price_paise": number,"repair_option_id": string | null,"updated_at": string,"warranty_days": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"duration_minutes"?: number | null,"id"?: string,"in_stock"?: boolean,"is_active"?: boolean,"is_demo"?: boolean,"model_repair_service_id": string,"price_max_paise"?: number | null,"price_paise": number,"repair_option_id"?: string | null,"updated_at"?: string,"warranty_days"?: number | null
                  }
                  Update: {
                    "created_at"?: string,"duration_minutes"?: number | null,"id"?: string,"in_stock"?: boolean,"is_active"?: boolean,"is_demo"?: boolean,"model_repair_service_id"?: string,"price_max_paise"?: number | null,"price_paise"?: number,"repair_option_id"?: string | null,"updated_at"?: string,"warranty_days"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "service_prices_model_repair_service_id_fkey"
      columns: ["model_repair_service_id"]
isOneToOne: false
      referencedRelation: "model_repair_services"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "service_prices_repair_option_id_fkey"
      columns: ["repair_option_id"]
isOneToOne: false
      referencedRelation: "catalog_prices"
      referencedColumns: ["option_id"]
    },{
      foreignKeyName: "service_prices_repair_option_id_fkey"
      columns: ["repair_option_id"]
isOneToOne: false
      referencedRelation: "repair_options"
      referencedColumns: ["id"]
    }
                  ]
                },"technicians": {
                  Row: {
                    "created_at": string,"display_name": string,"id": string,"is_active": boolean,"profile_id": string,"specialisations": (string)[],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"display_name": string,"id"?: string,"is_active"?: boolean,"profile_id": string,"specialisations"?: (string)[],"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"display_name"?: string,"id"?: string,"is_active"?: boolean,"profile_id"?: string,"specialisations"?: (string)[],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "technicians_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"warranties": {
                  Row: {
                    "coverage": string,"created_at": string,"created_by": string | null,"customer_id": string,"end_date": string,"id": string,"invoice_id": string | null,"reference": string,"repair_job_id": string,"start_date": string,"status": Database["public"]['Enums']["warranty_status"],"status_note": string | null,"terms": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "coverage": string,"created_at"?: string,"created_by"?: string | null,"customer_id": string,"end_date": string,"id"?: string,"invoice_id"?: string | null,"reference": string,"repair_job_id": string,"start_date": string,"status"?: Database["public"]['Enums']["warranty_status"],"status_note"?: string | null,"terms": string,"updated_at"?: string
                  }
                  Update: {
                    "coverage"?: string,"created_at"?: string,"created_by"?: string | null,"customer_id"?: string,"end_date"?: string,"id"?: string,"invoice_id"?: string | null,"reference"?: string,"repair_job_id"?: string,"start_date"?: string,"status"?: Database["public"]['Enums']["warranty_status"],"status_note"?: string | null,"terms"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "warranties_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "warranties_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "warranties_invoice_id_fkey"
      columns: ["invoice_id"]
isOneToOne: false
      referencedRelation: "invoices"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "warranties_repair_job_id_fkey"
      columns: ["repair_job_id"]
isOneToOne: false
      referencedRelation: "repair_jobs"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "catalog_prices": {
                  Row: {
                    "brand_id": string,"brand_name": string,"brand_slug": string,"duration_minutes": number | null,"in_stock": boolean,"is_available": boolean,"is_demo": boolean,"model_id": string,"model_name": string,"model_slug": string,"option_id": string | null,"option_name": string | null,"option_slug": string | null,"part_grade": Database["public"]['Enums']["part_grade"] | null,"price_id": string,"price_max_paise": number | null,"price_paise": number,"service_id": string,"service_name": string,"service_slug": string,"warranty_days": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"inventory_low_stock": {
                  Row: {
                    "category": string,"created_at": string,"id": string,"is_active": boolean,"is_demo": boolean,"min_stock": number,"name": string,"part_grade": Database["public"]['Enums']["part_grade"],"purchase_cost_paise": number,"quantity": number,"selling_price_paise": number,"sku": string,"supplier": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                           "category"?: string | null,"created_at"?: string | null,"id"?: string | null,"is_active"?: boolean | null,"is_demo"?: boolean | null,"min_stock"?: number | null,"name"?: string | null,"part_grade"?: Database["public"]['Enums']["part_grade"] | null,"purchase_cost_paise"?: number | null,"quantity"?: number | null,"selling_price_paise"?: number | null,"sku"?: string | null,"supplier"?: string | null,"updated_at"?: string | null
                         }
                        Update: {
                           "category"?: string | null,"created_at"?: string | null,"id"?: string | null,"is_active"?: boolean | null,"is_demo"?: boolean | null,"min_stock"?: number | null,"name"?: string | null,"part_grade"?: Database["public"]['Enums']["part_grade"] | null,"purchase_cost_paise"?: number | null,"quantity"?: number | null,"selling_price_paise"?: number | null,"sku"?: string | null,"supplier"?: string | null,"updated_at"?: string | null
                         }
                        Relationships: [
                    
                  ]
                }
          }
          Functions: {
            "check_rate_limit":
{ Args: { "p_bucket": string,"p_limit": number,"p_window_seconds": number }; Returns: boolean
                           },
"convert_booking_to_job":
{ Args: { "p_booking_id": string,"p_technician_id"?: string }; Returns: string
                           },
"create_booking":
{ Args: { "p": Json,"p_profile_id"?: string }; Returns: Json
                           },
"create_invoice_from_quotation":
{ Args: { "p_quotation_id": string }; Returns: string
                           },
"current_app_role":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"current_customer_id":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"current_technician_id":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"dashboard_stats":
{ Args: { "p_include_demo"?: boolean }; Returns: Json
                           },
"find_confirmed_user":
{ Args: { "p_email": string }; Returns: string
                           },
"generate_reference":
{ Args: { "p_prefix": string }; Returns: string
                           },
"is_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_api_caller":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_assigned_technician":
{ Args: { "p_job_id": string }; Returns: boolean
                           },
"is_owner":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_staff":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"issue_warranty":
{ Args: { "p_coverage": string,"p_days": number,"p_job_id": string,"p_terms": string }; Returns: string
                           },
"link_guest_booking":
{ Args: { "p_phone": string,"p_profile_id": string,"p_reference": string }; Returns: Json
                           },
"next_document_number":
{ Args: { "p_doc_type": string }; Returns: string
                           },
"normalize_phone":
{ Args: { "p_phone": string }; Returns: string
                           },
"owns_repair_job":
{ Args: { "p_job_id": string }; Returns: boolean
                           },
"purge_demo_data":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"report_data":
{ Args: { "p_days"?: number,"p_include_demo"?: boolean }; Returns: Json
                           },
"respond_to_quotation":
{ Args: { "p_approve": boolean,"p_quotation_id": string }; Returns: Database["public"]['Enums']["quotation_status"]
                           },
"setting":
{ Args: { "p_default"?: Json,"p_key": string }; Returns: Json
                           },
"track_repair":
{ Args: { "p_phone": string,"p_reference": string }; Returns: Json
                           },
"verify_warranty":
{ Args: { "p_reference": string }; Returns: Json
                           }
          }
          Enums: {
            "booking_status": "pending"|"confirmed"|"converted"|"cancelled"|"no_show","device_component": "screen"|"battery"|"camera"|"charging_port"|"speaker"|"back_panel"|"microphone"|"earpiece"|"buttons"|"motherboard"|"network"|"sensors"|"software"|"water_damage"|"data"|"other","enquiry_status": "new"|"in_progress"|"responded"|"closed","inventory_reason": "purchase"|"used_in_repair"|"returned_from_repair"|"adjustment"|"damaged"|"supplier_return","invoice_status": "draft"|"issued"|"paid"|"void","notification_channel": "whatsapp"|"email"|"sms"|"internal","notification_status": "queued"|"sent"|"failed"|"skipped","part_grade": "original"|"oem"|"premium"|"compatible"|"refurbished"|"not_applicable","payment_method": "cash"|"upi"|"card"|"bank_transfer"|"razorpay","payment_status": "unpaid"|"partially_paid"|"paid"|"refunded","payment_txn_status": "created"|"authorized"|"captured"|"failed"|"refunded","quotation_status": "draft"|"sent"|"approved"|"rejected"|"expired","repair_status": "booking_confirmed"|"device_received"|"diagnosis_in_progress"|"diagnosis_completed"|"quotation_sent"|"awaiting_approval"|"repair_in_progress"|"quality_testing"|"ready_for_pickup"|"delivered"|"cancelled","review_source": "google"|"manual","service_method": "in_store"|"pickup","warranty_status": "active"|"claimed"|"void"|"expired"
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
            "booking_status": ["pending", "confirmed", "converted", "cancelled", "no_show"],"device_component": ["screen", "battery", "camera", "charging_port", "speaker", "back_panel", "microphone", "earpiece", "buttons", "motherboard", "network", "sensors", "software", "water_damage", "data", "other"],"enquiry_status": ["new", "in_progress", "responded", "closed"],"inventory_reason": ["purchase", "used_in_repair", "returned_from_repair", "adjustment", "damaged", "supplier_return"],"invoice_status": ["draft", "issued", "paid", "void"],"notification_channel": ["whatsapp", "email", "sms", "internal"],"notification_status": ["queued", "sent", "failed", "skipped"],"part_grade": ["original", "oem", "premium", "compatible", "refurbished", "not_applicable"],"payment_method": ["cash", "upi", "card", "bank_transfer", "razorpay"],"payment_status": ["unpaid", "partially_paid", "paid", "refunded"],"payment_txn_status": ["created", "authorized", "captured", "failed", "refunded"],"quotation_status": ["draft", "sent", "approved", "rejected", "expired"],"repair_status": ["booking_confirmed", "device_received", "diagnosis_in_progress", "diagnosis_completed", "quotation_sent", "awaiting_approval", "repair_in_progress", "quality_testing", "ready_for_pickup", "delivered", "cancelled"],"review_source": ["google", "manual"],"service_method": ["in_store", "pickup"],"warranty_status": ["active", "claimed", "void", "expired"]
          }
        }
} as const
