-- Optional owner-managed simulation baselines, deviation alerts, and price history.
-- Safe to apply more than once.

SET search_path TO public, extensions;

CREATE TABLE IF NOT EXISTS public.simulation_scenarios (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  nama text NOT NULL CHECK (char_length(trim(nama)) BETWEEN 1 AND 100),
  cakupan text NOT NULL CHECK (cakupan IN ('single', 'store')),
  baseline jsonb NOT NULL,
  aktif boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_simulation_baseline_object CHECK (jsonb_typeof(baseline) = 'object')
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_simulation_scenarios_active_store
  ON public.simulation_scenarios(store_id)
  WHERE aktif;
CREATE INDEX IF NOT EXISTS idx_simulation_scenarios_store_created
  ON public.simulation_scenarios(store_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.simulation_alert_settings (
  store_id uuid PRIMARY KEY REFERENCES public.stores(id) ON DELETE CASCADE,
  alerts_enabled boolean NOT NULL DEFAULT false,
  deviation_threshold_pct numeric(5,2) NOT NULL DEFAULT 20
    CHECK (deviation_threshold_pct BETWEEN 5 AND 90),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.simulation_price_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  product_id uuid REFERENCES public.products(id) ON DELETE SET NULL,
  product_name text NOT NULL,
  scenario_id uuid REFERENCES public.simulation_scenarios(id) ON DELETE SET NULL,
  changed_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  old_price bigint NOT NULL CHECK (old_price >= 0),
  new_price bigint NOT NULL CHECK (new_price >= 0),
  old_hpp bigint NOT NULL CHECK (old_hpp >= 0),
  new_hpp bigint NOT NULL CHECK (new_hpp >= 0),
  estimated_daily_gross_before numeric,
  estimated_daily_gross_after numeric,
  estimated_daily_gross_delta numeric,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_simulation_price_history_store_created
  ON public.simulation_price_history(store_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.simulation_alert_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  scenario_id uuid NOT NULL REFERENCES public.simulation_scenarios(id) ON DELETE CASCADE,
  alert_date date NOT NULL DEFAULT current_date,
  period_start date NOT NULL,
  period_end date NOT NULL,
  expected_daily_gross numeric NOT NULL,
  actual_daily_gross numeric NOT NULL,
  deviation_pct numeric NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (scenario_id, alert_date)
);

CREATE INDEX IF NOT EXISTS idx_simulation_alert_events_store_created
  ON public.simulation_alert_events(store_id, created_at DESC);

ALTER TABLE public.simulation_scenarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.simulation_alert_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.simulation_price_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.simulation_alert_events ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.simulation_scenarios, public.simulation_alert_settings,
  public.simulation_price_history, public.simulation_alert_events FROM anon;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER
  ON public.simulation_scenarios, public.simulation_alert_settings,
  public.simulation_price_history, public.simulation_alert_events
  FROM authenticated;
GRANT SELECT ON public.simulation_scenarios, public.simulation_alert_settings,
  public.simulation_price_history, public.simulation_alert_events
  TO authenticated, service_role;

DROP POLICY IF EXISTS simulation_scenarios_owner_select ON public.simulation_scenarios;
CREATE POLICY simulation_scenarios_owner_select
  ON public.simulation_scenarios FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.stores s
    WHERE s.id = simulation_scenarios.store_id AND s.owner_id = auth.uid()
  ));

DROP POLICY IF EXISTS simulation_alert_settings_owner_select ON public.simulation_alert_settings;
CREATE POLICY simulation_alert_settings_owner_select
  ON public.simulation_alert_settings FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.stores s
    WHERE s.id = simulation_alert_settings.store_id AND s.owner_id = auth.uid()
  ));

DROP POLICY IF EXISTS simulation_price_history_owner_select ON public.simulation_price_history;
CREATE POLICY simulation_price_history_owner_select
  ON public.simulation_price_history FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.stores s
    WHERE s.id = simulation_price_history.store_id AND s.owner_id = auth.uid()
  ));

DROP POLICY IF EXISTS simulation_alert_events_owner_select ON public.simulation_alert_events;
CREATE POLICY simulation_alert_events_owner_select
  ON public.simulation_alert_events FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.stores s
    WHERE s.id = simulation_alert_events.store_id AND s.owner_id = auth.uid()
  ));

CREATE OR REPLACE FUNCTION public.save_simulation_scenario(
  p_store_id uuid,
  p_nama text,
  p_cakupan text,
  p_baseline jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_row public.simulation_scenarios%ROWTYPE;
  v_expected numeric;
BEGIN
  IF v_uid IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.stores WHERE id = p_store_id AND owner_id = v_uid
  ) THEN
    RAISE EXCEPTION 'Anda tidak memiliki akses ke toko ini';
  END IF;
  IF p_cakupan NOT IN ('single', 'store') OR jsonb_typeof(p_baseline) <> 'object' THEN
    RAISE EXCEPTION 'Skenario simulasi tidak valid';
  END IF;

  v_expected := NULLIF(p_baseline ->> 'expected_daily_gross_profit', '')::numeric;
  IF v_expected IS NULL OR v_expected <= 0 THEN
    RAISE EXCEPTION 'Laba kotor harian skenario harus lebih dari nol';
  END IF;

  UPDATE public.simulation_scenarios
  SET aktif = false
  WHERE store_id = p_store_id AND aktif;

  INSERT INTO public.simulation_scenarios(store_id, created_by, nama, cakupan, baseline)
  VALUES (p_store_id, v_uid, left(trim(p_nama), 100), p_cakupan, p_baseline)
  RETURNING * INTO v_row;

  RETURN to_jsonb(v_row);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.save_simulation_scenario(uuid, text, text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_simulation_scenario(uuid, text, text, jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION public.set_simulation_alert_settings(
  p_store_id uuid,
  p_enabled boolean,
  p_threshold_pct numeric
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_row public.simulation_alert_settings%ROWTYPE;
BEGIN
  IF v_uid IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.stores WHERE id = p_store_id AND owner_id = v_uid
  ) THEN
    RAISE EXCEPTION 'Anda tidak memiliki akses ke toko ini';
  END IF;
  IF p_enabled AND NOT EXISTS (
    SELECT 1 FROM public.simulation_scenarios
    WHERE store_id = p_store_id AND aktif
  ) THEN
    RAISE EXCEPTION 'Simpan skenario acuan sebelum mengaktifkan peringatan';
  END IF;
  IF p_threshold_pct < 5 OR p_threshold_pct > 90 THEN
    RAISE EXCEPTION 'Ambang peringatan harus antara 5%% dan 90%%';
  END IF;

  INSERT INTO public.simulation_alert_settings(store_id, alerts_enabled, deviation_threshold_pct)
  VALUES (p_store_id, p_enabled, p_threshold_pct)
  ON CONFLICT (store_id) DO UPDATE SET
    alerts_enabled = EXCLUDED.alerts_enabled,
    deviation_threshold_pct = EXCLUDED.deviation_threshold_pct,
    updated_at = now()
  RETURNING * INTO v_row;

  RETURN to_jsonb(v_row);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.set_simulation_alert_settings(uuid, boolean, numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_simulation_alert_settings(uuid, boolean, numeric) TO authenticated;

CREATE OR REPLACE FUNCTION public.apply_simulation_price_changes(
  p_store_id uuid,
  p_changes jsonb,
  p_scenario_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_change jsonb;
  v_product public.products%ROWTYPE;
  v_old_hpp bigint;
  v_volume numeric;
  v_new_price bigint;
  v_new_hpp bigint;
  v_saved jsonb := '[]'::jsonb;
  v_history_id uuid;
BEGIN
  IF v_uid IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.stores WHERE id = p_store_id AND owner_id = v_uid
  ) THEN
    RAISE EXCEPTION 'Anda tidak memiliki akses ke toko ini';
  END IF;
  IF p_changes IS NULL OR jsonb_typeof(p_changes) <> 'array' OR jsonb_array_length(p_changes) < 1
     OR jsonb_array_length(p_changes) > 50 THEN
    RAISE EXCEPTION 'Daftar perubahan harga tidak valid (1–50 menu)';
  END IF;
  IF p_scenario_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.simulation_scenarios
    WHERE id = p_scenario_id AND store_id = p_store_id
  ) THEN
    RAISE EXCEPTION 'Skenario acuan tidak ditemukan';
  END IF;

  FOR v_change IN SELECT value FROM jsonb_array_elements(p_changes)
  LOOP
    SELECT * INTO v_product
    FROM public.products
    WHERE id = NULLIF(v_change ->> 'product_id', '')::uuid
      AND store_id = p_store_id
      AND aktif
    FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Produk tidak ditemukan atau tidak aktif';
    END IF;

    v_new_price := NULLIF(v_change ->> 'new_price', '')::bigint;
    v_new_hpp := NULLIF(v_change ->> 'new_hpp', '')::bigint;
    IF v_new_price IS NULL OR v_new_price <= 0 OR v_new_hpp IS NULL OR v_new_hpp < 0 THEN
      RAISE EXCEPTION 'Harga jual atau HPP tidak valid untuk menu %', v_product.nama;
    END IF;

    SELECT hpp INTO v_old_hpp FROM public.product_costs
    WHERE product_id = v_product.id AND store_id = p_store_id;
    v_old_hpp := COALESCE(v_old_hpp, 0);

    v_volume := NULL;
    IF p_scenario_id IS NOT NULL THEN
      SELECT MAX(NULLIF(item ->> 'volume_per_day', '')::numeric)
      INTO v_volume
      FROM jsonb_array_elements(COALESCE(
        (SELECT baseline -> 'products' FROM public.simulation_scenarios WHERE id = p_scenario_id),
        '[]'::jsonb
      )) AS items(item)
      WHERE item ->> 'product_id' = v_product.id::text;
    END IF;

    UPDATE public.products SET harga = v_new_price, updated_at = now()
    WHERE id = v_product.id;
    INSERT INTO public.product_costs(product_id, store_id, hpp, updated_at)
    VALUES (v_product.id, p_store_id, v_new_hpp, now())
    ON CONFLICT (product_id) DO UPDATE SET
      hpp = EXCLUDED.hpp,
      updated_at = now();

    IF v_product.harga <> v_new_price OR v_old_hpp <> v_new_hpp THEN
      INSERT INTO public.simulation_price_history(
        store_id, product_id, product_name, scenario_id, changed_by,
        old_price, new_price, old_hpp, new_hpp,
        estimated_daily_gross_before, estimated_daily_gross_after, estimated_daily_gross_delta
      ) VALUES (
        p_store_id, v_product.id, v_product.nama, p_scenario_id, v_uid,
        v_product.harga, v_new_price, v_old_hpp, v_new_hpp,
        (v_product.harga - v_old_hpp) * v_volume,
        (v_new_price - v_new_hpp) * v_volume,
        ((v_new_price - v_new_hpp) - (v_product.harga - v_old_hpp)) * v_volume
      ) RETURNING id INTO v_history_id;

      v_saved := v_saved || jsonb_build_array(jsonb_build_object(
        'product_id', v_product.id,
        'history_id', v_history_id,
        'old_price', v_product.harga,
        'new_price', v_new_price,
        'old_hpp', v_old_hpp,
        'new_hpp', v_new_hpp,
        'estimated_daily_gross_delta', ((v_new_price - v_new_hpp) - (v_product.harga - v_old_hpp)) * v_volume
      ));
    END IF;
  END LOOP;

  RETURN v_saved;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.apply_simulation_price_changes(uuid, jsonb, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.apply_simulation_price_changes(uuid, jsonb, uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.evaluate_business_simulation_alerts(p_store_id uuid DEFAULT NULL)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_setting record;
  v_scenario record;
  v_period_start date := (current_date - 7);
  v_period_end date := (current_date - 1);
  v_actual numeric;
  v_expected numeric;
  v_deviation numeric;
  v_inserted integer := 0;
  v_total integer := 0;
BEGIN
  IF current_user NOT IN ('postgres', 'service_role', 'supabase_admin') THEN
    RAISE EXCEPTION 'Hanya service role yang boleh mengevaluasi peringatan simulasi';
  END IF;

  FOR v_setting IN
    SELECT settings.store_id, settings.deviation_threshold_pct, stores.owner_id
    FROM public.simulation_alert_settings settings
    JOIN public.stores ON stores.id = settings.store_id
    WHERE settings.alerts_enabled
      AND (p_store_id IS NULL OR settings.store_id = p_store_id)
  LOOP
    SELECT id, baseline, created_at INTO v_scenario
    FROM public.simulation_scenarios
    WHERE store_id = v_setting.store_id AND aktif
    ORDER BY created_at DESC
    LIMIT 1;
    IF NOT FOUND OR v_scenario.created_at > v_period_start::timestamptz THEN
      CONTINUE;
    END IF;

    v_expected := NULLIF(v_scenario.baseline ->> 'expected_daily_gross_profit', '')::numeric;
    IF v_expected IS NULL OR v_expected <= 0 THEN
      CONTINUE;
    END IF;

    SELECT COALESCE(SUM((oi.harga_snapshot - COALESCE(oic.hpp_snapshot, 0)) * oi.qty), 0)::numeric / 7
    INTO v_actual
    FROM public.orders o
    JOIN public.order_items oi ON oi.order_id = o.id
    LEFT JOIN public.order_item_costs oic ON oic.order_item_id = oi.id
    WHERE o.store_id = v_setting.store_id
      AND o.status_pesanan = 'completed'
      AND o.status_bayar = 'paid'
      AND o.created_at >= v_period_start::timestamptz
      AND o.created_at < v_period_end::timestamptz + interval '1 day';

    IF v_actual >= v_expected * (1 - v_setting.deviation_threshold_pct / 100) THEN
      CONTINUE;
    END IF;

    v_deviation := ROUND(((v_expected - v_actual) / v_expected) * 100, 1);
    INSERT INTO public.simulation_alert_events(
      store_id, scenario_id, alert_date, period_start, period_end,
      expected_daily_gross, actual_daily_gross, deviation_pct
    ) VALUES (
      v_setting.store_id, v_scenario.id, current_date, v_period_start, v_period_end,
      v_expected, v_actual, v_deviation
    )
    ON CONFLICT (scenario_id, alert_date) DO NOTHING;

    GET DIAGNOSTICS v_inserted = ROW_COUNT;
    IF v_inserted > 0 THEN
      PERFORM public.notify_user(
        v_setting.owner_id,
        NULL,
        'Hasil usaha di bawah skenario',
        'Rata-rata laba kotor harian 7 hari terakhir Rp' || to_char(v_actual, 'FM999G999G999G990')
        || ', sekitar ' || v_deviation || '% di bawah target skenario Rp'
        || to_char(v_expected, 'FM999G999G999G990') || '.'
      );
      v_total := v_total + 1;
    END IF;
  END LOOP;

  RETURN v_total;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.evaluate_business_simulation_alerts(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.evaluate_business_simulation_alerts(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.evaluate_business_simulation_alerts_after_order()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  IF NEW.status_pesanan = 'completed' AND NEW.status_bayar = 'paid'
     AND (
       TG_OP = 'INSERT'
       OR OLD.status_pesanan IS DISTINCT FROM NEW.status_pesanan
       OR OLD.status_bayar IS DISTINCT FROM NEW.status_bayar
     ) THEN
    PERFORM public.evaluate_business_simulation_alerts(NEW.store_id);
  END IF;
  RETURN NULL;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.evaluate_business_simulation_alerts_after_order()
  FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_evaluate_simulation_alerts ON public.orders;
CREATE TRIGGER trg_evaluate_simulation_alerts
  AFTER INSERT OR UPDATE OF status_pesanan, status_bayar ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.evaluate_business_simulation_alerts_after_order();
