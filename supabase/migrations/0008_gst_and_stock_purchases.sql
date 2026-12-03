-- 0008: End-to-End GST Billing, Sequential Invoices, Stock Imports (ITC) & Cancellations

-- 1. Shop GST & Invoice Settings (Single-row configuration)
CREATE TABLE IF NOT EXISTS public.shop_gst_settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  shop_name text NOT NULL DEFAULT 'Winder Enterprise',
  legal_name text NOT NULL DEFAULT 'Winder Enterprise',
  gstin text NOT NULL DEFAULT '',
  pan text NOT NULL DEFAULT '',
  state text NOT NULL DEFAULT 'West Bengal',
  state_code text NOT NULL DEFAULT '19',
  address text NOT NULL DEFAULT 'Raghunathganj, Jangipur',
  city text NOT NULL DEFAULT 'Jangipur',
  pin_code text NOT NULL DEFAULT '742225',
  phone text NOT NULL DEFAULT '',
  whatsapp_number text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT 'winderenterprise.admin@gmail.com',
  bank_name text NOT NULL DEFAULT '',
  account_number text NOT NULL DEFAULT '',
  ifsc_code text NOT NULL DEFAULT '',
  branch_name text NOT NULL DEFAULT '',
  upi_id text NOT NULL DEFAULT '',
  qr_code_url text NOT NULL DEFAULT '',
  invoice_prefix text NOT NULL DEFAULT 'WE-',
  tax_inclusive boolean NOT NULL DEFAULT true,
  opening_igst_itc numeric(12,2) NOT NULL DEFAULT 0,
  opening_cgst_itc numeric(12,2) NOT NULL DEFAULT 0,
  opening_sgst_itc numeric(12,2) NOT NULL DEFAULT 0,
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE public.shop_gst_settings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "shop_gst_settings_service_all" ON public.shop_gst_settings;
CREATE POLICY "shop_gst_settings_service_all" ON public.shop_gst_settings
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

INSERT INTO public.shop_gst_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- 2. Financial-Year Atomic Invoice & Credit Note Counters
CREATE TABLE IF NOT EXISTS public.invoice_counters (
  fy_code text PRIMARY KEY,
  last_seq integer NOT NULL DEFAULT 0,
  credit_note_seq integer NOT NULL DEFAULT 0
);

ALTER TABLE public.invoice_counters ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "invoice_counters_service_all" ON public.invoice_counters;
CREATE POLICY "invoice_counters_service_all" ON public.invoice_counters
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

-- 3. Extend Products with HSN, GST Rate, Unit & Cost Price
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS hsn_code text DEFAULT '9403',
  ADD COLUMN IF NOT EXISTS gst_rate numeric(5,2) NOT NULL DEFAULT 18,
  ADD COLUMN IF NOT EXISTS unit text NOT NULL DEFAULT 'PCS',
  ADD COLUMN IF NOT EXISTS cost_price numeric(10,2);

-- 4. Extend Orders with Invoice & GST Breakdown
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS invoice_no text UNIQUE,
  ADD COLUMN IF NOT EXISTS fy_code text,
  ADD COLUMN IF NOT EXISTS customer_gstin text,
  ADD COLUMN IF NOT EXISTS is_interstate boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS tax_inclusive boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS taxable_total numeric(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS cgst_total numeric(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS sgst_total numeric(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS igst_total numeric(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS round_off numeric(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS order_source text NOT NULL DEFAULT 'online',
  ADD COLUMN IF NOT EXISTS cancelled_at timestamptz,
  ADD COLUMN IF NOT EXISTS cancel_reason text,
  ADD COLUMN IF NOT EXISTS credit_note_no text;

CREATE INDEX IF NOT EXISTS orders_fy_code_idx ON public.orders(fy_code);

-- 5. Stock Purchases / Imports Register (Input GST / ITC)
CREATE TABLE IF NOT EXISTS public.stock_purchases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  supplier_name text NOT NULL,
  supplier_gstin text NOT NULL DEFAULT '',
  supplier_state text NOT NULL DEFAULT 'West Bengal',
  supplier_state_code text NOT NULL DEFAULT '19',
  purchase_invoice_no text NOT NULL,
  purchase_date date NOT NULL DEFAULT CURRENT_DATE,
  is_interstate boolean NOT NULL DEFAULT false,
  itc_eligible boolean NOT NULL DEFAULT true,
  bill_url text,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'void')),
  items jsonb NOT NULL,
  taxable_total numeric(12,2) NOT NULL DEFAULT 0,
  cgst_total numeric(12,2) NOT NULL DEFAULT 0,
  sgst_total numeric(12,2) NOT NULL DEFAULT 0,
  igst_total numeric(12,2) NOT NULL DEFAULT 0,
  grand_total numeric(12,2) NOT NULL DEFAULT 0,
  notes text,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS stock_purchases_date_idx ON public.stock_purchases(purchase_date DESC);
CREATE INDEX IF NOT EXISTS stock_purchases_status_idx ON public.stock_purchases(status);

ALTER TABLE public.stock_purchases ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "stock_purchases_service_all" ON public.stock_purchases;
CREATE POLICY "stock_purchases_service_all" ON public.stock_purchases
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

-- 6. Indian Financial Year Helper (IST April-March -> e.g. '2627')
CREATE OR REPLACE FUNCTION public.get_indian_fy_code(p_ts timestamptz DEFAULT now())
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_local timestamp;
  v_year int;
  v_month int;
  v_start_yr int;
BEGIN
  v_local := p_ts AT TIME ZONE 'Asia/Kolkata';
  v_year := EXTRACT(YEAR FROM v_local)::int;
  v_month := EXTRACT(MONTH FROM v_local)::int;
  IF v_month >= 4 THEN
    v_start_yr := v_year;
  ELSE
    v_start_yr := v_year - 1;
  END IF;
  RETURN LPAD((v_start_yr % 100)::text, 2, '0') || LPAD(((v_start_yr + 1) % 100)::text, 2, '0');
END;
$$;

-- 7. Upgraded Atomic Order Placement with Server-Side Price + GST + Invoice Seq
DROP FUNCTION IF EXISTS public.place_order_and_decrement_stock(text, text, text, text, text, text, jsonb, numeric, uuid);

CREATE OR REPLACE FUNCTION public.place_order_and_decrement_stock(
  p_customer_name text,
  p_phone text,
  p_address text,
  p_pin_code text,
  p_city text,
  p_state text,
  p_items jsonb,
  p_total numeric DEFAULT 0,
  p_user_id uuid DEFAULT NULL,
  p_customer_gstin text DEFAULT NULL,
  p_order_source text DEFAULT 'online'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_shop record;
  v_item jsonb;
  v_product record;
  v_product_id uuid;
  v_quantity int;
  v_unit_price numeric(12,2);
  v_gst_rate numeric(5,2);
  v_line_gross numeric(12,2);
  v_line_taxable numeric(12,2);
  v_line_tax numeric(12,2);
  v_line_cgst numeric(12,2);
  v_line_sgst numeric(12,2);
  v_line_igst numeric(12,2);
  v_line_total numeric(12,2);
  v_is_interstate boolean;
  v_computed_items jsonb := '[]'::jsonb;
  v_taxable_total numeric(12,2) := 0;
  v_cgst_total numeric(12,2) := 0;
  v_sgst_total numeric(12,2) := 0;
  v_igst_total numeric(12,2) := 0;
  v_raw_total numeric(12,2) := 0;
  v_grand_total numeric(12,2) := 0;
  v_round_off numeric(10,2) := 0;
  v_fy_code text;
  v_seq int;
  v_invoice_no text;
  v_inserted_order jsonb;
BEGIN
  SELECT * INTO v_shop FROM public.shop_gst_settings WHERE id = 1;
  IF NOT FOUND THEN
    INSERT INTO public.shop_gst_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;
    SELECT * INTO v_shop FROM public.shop_gst_settings WHERE id = 1;
  END IF;

  v_is_interstate := lower(trim(coalesce(p_state, ''))) <> lower(trim(coalesce(v_shop.state, 'West Bengal')));

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    v_product_id := (v_item->>'product_id')::uuid;
    v_quantity := (v_item->>'quantity')::int;

    IF v_quantity IS NULL OR v_quantity <= 0 THEN
      RAISE EXCEPTION 'Invalid quantity for product %', v_product_id;
    END IF;

    SELECT id, name, price, stock, is_published, images, hsn_code, gst_rate, unit
    INTO v_product
    FROM public.products
    WHERE id = v_product_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Product % not found', v_product_id;
    END IF;

    IF p_order_source = 'online' AND coalesce(v_product.is_published, false) = false THEN
      RAISE EXCEPTION 'Product "%" is currently unavailable', v_product.name;
    END IF;

    IF v_product.stock < v_quantity THEN
      RAISE EXCEPTION 'Insufficient stock for "%". Available: %, Requested: %', v_product.name, v_product.stock, v_quantity;
    END IF;

    UPDATE public.products
    SET stock = stock - v_quantity
    WHERE id = v_product_id;

    -- Server-authoritative unit price (counter orders may optionally override rate)
    IF p_order_source = 'counter' AND (v_item->>'price') IS NOT NULL AND (v_item->>'price')::numeric > 0 THEN
      v_unit_price := round((v_item->>'price')::numeric, 2);
    ELSE
      v_unit_price := round(v_product.price::numeric, 2);
    END IF;

    v_gst_rate := coalesce(v_product.gst_rate, 18);

    IF v_shop.tax_inclusive THEN
      v_line_total := round(v_unit_price * v_quantity, 2);
      v_line_taxable := round(v_line_total / (1 + (v_gst_rate / 100.0)), 2);
      v_line_tax := round(v_line_total - v_line_taxable, 2);
    ELSE
      v_line_taxable := round(v_unit_price * v_quantity, 2);
      v_line_tax := round(v_line_taxable * (v_gst_rate / 100.0), 2);
      v_line_total := round(v_line_taxable + v_line_tax, 2);
    END IF;

    IF v_is_interstate THEN
      v_line_cgst := 0;
      v_line_sgst := 0;
      v_line_igst := v_line_tax;
    ELSE
      v_line_cgst := round(v_line_tax / 2.0, 2);
      v_line_sgst := round(v_line_tax - v_line_cgst, 2);
      v_line_igst := 0;
    END IF;

    v_taxable_total := v_taxable_total + v_line_taxable;
    v_cgst_total := v_cgst_total + v_line_cgst;
    v_sgst_total := v_sgst_total + v_line_sgst;
    v_igst_total := v_igst_total + v_line_igst;
    v_raw_total := v_raw_total + v_line_total;

    v_computed_items := v_computed_items || jsonb_build_array(
      jsonb_build_object(
        'product_id', v_product.id,
        'name', v_product.name,
        'price', v_unit_price,
        'quantity', v_quantity,
        'image', coalesce(v_product.images[1], ''),
        'hsn_code', coalesce(v_product.hsn_code, '9403'),
        'gst_rate', v_gst_rate,
        'unit', coalesce(v_product.unit, 'PCS'),
        'taxable_value', v_line_taxable,
        'cgst_amount', v_line_cgst,
        'sgst_amount', v_line_sgst,
        'igst_amount', v_line_igst,
        'line_total', v_line_total
      )
    );
  END LOOP;

  v_grand_total := round(v_raw_total, 0);
  v_round_off := round(v_grand_total - v_raw_total, 2);

  -- Generate atomic FY sequential invoice number (e.g. WE-2627-0001)
  v_fy_code := public.get_indian_fy_code(now());
  INSERT INTO public.invoice_counters (fy_code, last_seq)
  VALUES (v_fy_code, 1)
  ON CONFLICT (fy_code)
  DO UPDATE SET last_seq = public.invoice_counters.last_seq + 1
  RETURNING last_seq INTO v_seq;

  v_invoice_no := coalesce(nullif(trim(v_shop.invoice_prefix), ''), 'WE-') || v_fy_code || '-' || LPAD(v_seq::text, 4, '0');

  INSERT INTO public.orders (
    customer_name,
    phone,
    address,
    pin_code,
    city,
    state,
    items,
    total,
    user_id,
    invoice_no,
    fy_code,
    customer_gstin,
    is_interstate,
    tax_inclusive,
    taxable_total,
    cgst_total,
    sgst_total,
    igst_total,
    round_off,
    order_source
  ) VALUES (
    p_customer_name,
    p_phone,
    p_address,
    p_pin_code,
    p_city,
    p_state,
    v_computed_items,
    v_grand_total,
    p_user_id,
    v_invoice_no,
    v_fy_code,
    nullif(upper(trim(coalesce(p_customer_gstin, ''))), ''),
    v_is_interstate,
    v_shop.tax_inclusive,
    v_taxable_total,
    v_cgst_total,
    v_sgst_total,
    v_igst_total,
    v_round_off,
    coalesce(nullif(trim(p_order_source), ''), 'online')
  )
  RETURNING row_to_json(public.orders.*)::jsonb INTO v_inserted_order;

  RETURN v_inserted_order;
END;
$$;

-- 8. Cancel Order, Restore Stock & Generate Credit Note
CREATE OR REPLACE FUNCTION public.cancel_order_and_restore_stock(
  p_order_id uuid,
  p_reason text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_order record;
  v_item jsonb;
  v_product_id uuid;
  v_qty int;
  v_fy_code text;
  v_cn_seq int;
  v_cn_no text;
  v_updated jsonb;
BEGIN
  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order % not found', p_order_id;
  END IF;

  IF v_order.status = 'cancelled' THEN
    RAISE EXCEPTION 'Order is already cancelled';
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(v_order.items) LOOP
    v_product_id := nullif(v_item->>'product_id', '')::uuid;
    v_qty := coalesce((v_item->>'quantity')::int, 0);
    IF v_product_id IS NOT NULL AND v_qty > 0 THEN
      UPDATE public.products
      SET stock = stock + v_qty
      WHERE id = v_product_id;
    END IF;
  END LOOP;

  v_fy_code := coalesce(v_order.fy_code, public.get_indian_fy_code(now()));
  INSERT INTO public.invoice_counters (fy_code, last_seq, credit_note_seq)
  VALUES (v_fy_code, 0, 1)
  ON CONFLICT (fy_code)
  DO UPDATE SET credit_note_seq = public.invoice_counters.credit_note_seq + 1
  RETURNING credit_note_seq INTO v_cn_seq;

  v_cn_no := 'CN-' || v_fy_code || '-' || LPAD(v_cn_seq::text, 4, '0');

  UPDATE public.orders
  SET
    status = 'cancelled',
    cancelled_at = now(),
    cancel_reason = nullif(trim(coalesce(p_reason, '')), ''),
    credit_note_no = v_cn_no
  WHERE id = p_order_id
  RETURNING row_to_json(public.orders.*)::jsonb INTO v_updated;

  RETURN v_updated;
END;
$$;

-- 9. Atomic Stock Purchase / Import + Input ITC Recording
CREATE OR REPLACE FUNCTION public.record_stock_purchase_and_increment_stock(
  p_supplier_name text,
  p_supplier_gstin text,
  p_supplier_state text,
  p_supplier_state_code text,
  p_purchase_invoice_no text,
  p_purchase_date date,
  p_items jsonb,
  p_bill_url text DEFAULT NULL,
  p_notes text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_shop record;
  v_clean_gstin text;
  v_itc_eligible boolean;
  v_is_interstate boolean;
  v_item jsonb;
  v_product_id uuid;
  v_product record;
  v_qty int;
  v_unit_cost numeric(12,2);
  v_gst_rate numeric(5,2);
  v_line_taxable numeric(12,2);
  v_line_tax numeric(12,2);
  v_line_cgst numeric(12,2);
  v_line_sgst numeric(12,2);
  v_line_igst numeric(12,2);
  v_line_total numeric(12,2);
  v_computed_items jsonb := '[]'::jsonb;
  v_taxable_total numeric(12,2) := 0;
  v_cgst_total numeric(12,2) := 0;
  v_sgst_total numeric(12,2) := 0;
  v_igst_total numeric(12,2) := 0;
  v_grand_total numeric(12,2) := 0;
  v_inserted jsonb;
BEGIN
  SELECT * INTO v_shop FROM public.shop_gst_settings WHERE id = 1;
  v_clean_gstin := upper(trim(coalesce(p_supplier_gstin, '')));
  -- ITC can only be claimed if supplier has a valid 15-char GSTIN
  v_itc_eligible := length(v_clean_gstin) = 15;
  v_is_interstate := lower(trim(coalesce(p_supplier_state, ''))) <> lower(trim(coalesce(v_shop.state, 'West Bengal')));

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    v_product_id := (v_item->>'product_id')::uuid;
    v_qty := (v_item->>'quantity')::int;
    v_unit_cost := round((v_item->>'unit_cost')::numeric, 2);
    v_gst_rate := coalesce((v_item->>'gst_rate')::numeric, 18);

    IF v_qty IS NULL OR v_qty <= 0 THEN
      RAISE EXCEPTION 'Invalid purchase quantity';
    END IF;

    SELECT id, name, hsn_code, unit INTO v_product
    FROM public.products
    WHERE id = v_product_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Product % not found', v_product_id;
    END IF;

    UPDATE public.products
    SET
      stock = stock + v_qty,
      cost_price = v_unit_cost,
      hsn_code = coalesce(nullif(trim(v_item->>'hsn_code'), ''), hsn_code, '9403'),
      gst_rate = v_gst_rate
    WHERE id = v_product_id;

    v_line_taxable := round(v_unit_cost * v_qty, 2);
    v_line_tax := round(v_line_taxable * (v_gst_rate / 100.0), 2);
    v_line_total := round(v_line_taxable + v_line_tax, 2);

    IF v_is_interstate THEN
      v_line_cgst := 0;
      v_line_sgst := 0;
      v_line_igst := v_line_tax;
    ELSE
      v_line_cgst := round(v_line_tax / 2.0, 2);
      v_line_sgst := round(v_line_tax - v_line_cgst, 2);
      v_line_igst := 0;
    END IF;

    v_taxable_total := v_taxable_total + v_line_taxable;
    v_cgst_total := v_cgst_total + v_line_cgst;
    v_sgst_total := v_sgst_total + v_line_sgst;
    v_igst_total := v_igst_total + v_line_igst;
    v_grand_total := v_grand_total + v_line_total;

    v_computed_items := v_computed_items || jsonb_build_array(
      jsonb_build_object(
        'product_id', v_product.id,
        'product_name', v_product.name,
        'hsn_code', coalesce(nullif(trim(v_item->>'hsn_code'), ''), v_product.hsn_code, '9403'),
        'unit', coalesce(v_product.unit, 'PCS'),
        'quantity', v_qty,
        'unit_cost', v_unit_cost,
        'gst_rate', v_gst_rate,
        'taxable_value', v_line_taxable,
        'cgst_amount', v_line_cgst,
        'sgst_amount', v_line_sgst,
        'igst_amount', v_line_igst,
        'line_total', v_line_total
      )
    );
  END LOOP;

  INSERT INTO public.stock_purchases (
    supplier_name,
    supplier_gstin,
    supplier_state,
    supplier_state_code,
    purchase_invoice_no,
    purchase_date,
    is_interstate,
    itc_eligible,
    bill_url,
    items,
    taxable_total,
    cgst_total,
    sgst_total,
    igst_total,
    grand_total,
    notes
  ) VALUES (
    trim(p_supplier_name),
    v_clean_gstin,
    trim(p_supplier_state),
    trim(coalesce(p_supplier_state_code, '19')),
    trim(p_purchase_invoice_no),
    coalesce(p_purchase_date, CURRENT_DATE),
    v_is_interstate,
    v_itc_eligible,
    nullif(trim(coalesce(p_bill_url, '')), ''),
    v_computed_items,
    v_taxable_total,
    v_cgst_total,
    v_sgst_total,
    v_igst_total,
    v_grand_total,
    nullif(trim(coalesce(p_notes, '')), '')
  )
  RETURNING row_to_json(public.stock_purchases.*)::jsonb INTO v_inserted;

  RETURN v_inserted;
END;
$$;

-- 10. Void Stock Purchase & Safely Revert Stock
CREATE OR REPLACE FUNCTION public.void_stock_purchase_and_revert_stock(p_purchase_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_purchase record;
  v_item jsonb;
  v_product_id uuid;
  v_qty int;
  v_updated jsonb;
BEGIN
  SELECT * INTO v_purchase FROM public.stock_purchases WHERE id = p_purchase_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Purchase % not found', p_purchase_id;
  END IF;
  IF v_purchase.status = 'void' THEN
    RAISE EXCEPTION 'Purchase is already voided';
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(v_purchase.items) LOOP
    v_product_id := (v_item->>'product_id')::uuid;
    v_qty := coalesce((v_item->>'quantity')::int, 0);
    UPDATE public.products
    SET stock = GREATEST(0, stock - v_qty)
    WHERE id = v_product_id;
  END LOOP;

  UPDATE public.stock_purchases
  SET status = 'void'
  WHERE id = p_purchase_id
  RETURNING row_to_json(public.stock_purchases.*)::jsonb INTO v_updated;

  RETURN v_updated;
END;
$$;

-- 11. Backfill any existing orders missing invoice_no / GST fields (18% tax-inclusive default)
WITH legacy AS (
  SELECT
    id,
    created_at,
    total,
    state,
    ROW_NUMBER() OVER (ORDER BY created_at ASC) AS rn
  FROM public.orders
  WHERE invoice_no IS NULL
)
UPDATE public.orders o
SET
  invoice_no = 'WE-LEG-' || LPAD(l.rn::text, 4, '0'),
  fy_code = public.get_indian_fy_code(coalesce(l.created_at, now())),
  is_interstate = lower(trim(coalesce(l.state, 'West Bengal'))) <> 'west bengal',
  tax_inclusive = true,
  taxable_total = round(l.total / 1.18, 2),
  cgst_total = CASE WHEN lower(trim(coalesce(l.state, 'West Bengal'))) = 'west bengal' THEN round((l.total - round(l.total / 1.18, 2)) / 2.0, 2) ELSE 0 END,
  sgst_total = CASE WHEN lower(trim(coalesce(l.state, 'West Bengal'))) = 'west bengal' THEN round((l.total - round(l.total / 1.18, 2)) - round((l.total - round(l.total / 1.18, 2)) / 2.0, 2), 2) ELSE 0 END,
  igst_total = CASE WHEN lower(trim(coalesce(l.state, 'West Bengal'))) <> 'west bengal' THEN round(l.total - round(l.total / 1.18, 2), 2) ELSE 0 END
FROM legacy l
WHERE o.id = l.id;
