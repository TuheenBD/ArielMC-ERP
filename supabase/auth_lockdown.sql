-- ==============================================================================
-- ArielMC Enterprise Hub — Unified Auth, Super Admin Approval & Strict RLS
-- ==============================================================================
-- Target Supabase Project: ArielMC Enterprise Hub
-- Run this migration in Supabase SQL Editor (Dashboard -> SQL Editor -> New Query)
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ------------------------------------------------------------------------------
-- 1. ENTERPRISE PROFILES & APPROVAL WORKFLOW TABLE
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.enterprise_profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT UNIQUE NOT NULL,
    full_name TEXT NOT NULL,
    phone TEXT DEFAULT '',
    designation TEXT DEFAULT '',
    department TEXT NOT NULL DEFAULT 'GENERAL',
    role TEXT NOT NULL DEFAULT 'VIEWER' CHECK (
        role IN (
            'SUPER_ADMIN',
            'DIRECTOR',
            'EXECUTIVE_SALES_MARKETING',
            'SOURCING_DIRECTOR',
            'FINANCE_CONTROLLER',
            'COMPLIANCE_AUDITOR',
            'LOGISTICS_MANAGER',
            'MEMBER',
            'VIEWER'
        )
    ),
    approval_status TEXT NOT NULL DEFAULT 'PENDING' CHECK (
        approval_status IN ('PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED')
    ),
    allowed_apps TEXT[] NOT NULL DEFAULT '{}',
    entity_access TEXT[] NOT NULL DEFAULT '{ARIEL_BD}',
    requested_app TEXT DEFAULT 'erp',
    approved_by TEXT,
    approved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_enterprise_profiles_email ON public.enterprise_profiles(lower(email));
CREATE INDEX IF NOT EXISTS idx_enterprise_profiles_status ON public.enterprise_profiles(approval_status);

-- Keep updated_at current
CREATE OR REPLACE FUNCTION public.set_enterprise_profile_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_enterprise_profiles_updated_at ON public.enterprise_profiles;
CREATE TRIGGER trg_enterprise_profiles_updated_at
    BEFORE UPDATE ON public.enterprise_profiles
    FOR EACH ROW
    EXECUTE FUNCTION public.set_enterprise_profile_updated_at();

-- Helper function for RLS: true only when caller is an APPROVED enterprise user
CREATE OR REPLACE FUNCTION public.is_approved_enterprise_user()
RETURNS BOOLEAN AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.enterprise_profiles p
        WHERE p.id = auth.uid()
          AND p.approval_status = 'APPROVED'
    );
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

-- Helper function for RLS: true only when caller is an APPROVED SUPER_ADMIN
CREATE OR REPLACE FUNCTION public.is_enterprise_super_admin()
RETURNS BOOLEAN AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.enterprise_profiles p
        WHERE p.id = auth.uid()
          AND p.approval_status = 'APPROVED'
          AND p.role = 'SUPER_ADMIN'
    );
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

-- Strict RLS on enterprise_profiles:
--   * Authenticated users may read ONLY their own profile
--   * Approved SUPER_ADMIN may read all profiles
--   * Zero client-side INSERT / UPDATE / DELETE of role or approval_status
--     (all provisioning, approvals, and role assignments happen server-side via service_role)
ALTER TABLE public.enterprise_profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own profile" ON public.enterprise_profiles;
CREATE POLICY "Users read own profile"
    ON public.enterprise_profiles
    FOR SELECT
    USING (auth.uid() = id OR public.is_enterprise_super_admin());

-- ------------------------------------------------------------------------------
-- 2. LOCK DOWN ALL ERP / CRM OPERATIONAL TABLES (STRICT RLS)
-- ------------------------------------------------------------------------------
-- Removes any permissive "USING (true)" public access and restricts tables to
-- authenticated + APPROVED enterprise users (plus service_role server routes).
DO $$
DECLARE
    tbl TEXT;
    target_tables TEXT[] := ARRAY[
        'products',
        'factories',
        'sample_development_orders',
        'sales_orders',
        'crm_leads',
        'inventory_items',
        'warehouses',
        'stock_transfers',
        'vouchers',
        'account_heads',
        'compliance_records',
        'pos_register_shifts',
        'pos_transactions',
        'official_documents',
        'buyer_dossier_requests',
        'leads',
        'email_queue',
        'email_audit_ledger'
    ];
BEGIN
    FOREACH tbl IN ARRAY target_tables LOOP
        IF to_regclass('public.' || tbl) IS NOT NULL THEN
            EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', tbl);
            EXECUTE format('DROP POLICY IF EXISTS "Allow public read/write to %s" ON public.%I;', tbl, tbl);
            EXECUTE format('DROP POLICY IF EXISTS "Approved enterprise access on %s" ON public.%I;', tbl, tbl);
            EXECUTE format(
                'CREATE POLICY "Approved enterprise access on %s" ON public.%I FOR ALL USING (public.is_approved_enterprise_user()) WITH CHECK (public.is_approved_enterprise_user());',
                tbl, tbl
            );
        END IF;
    END LOOP;
END $$;

-- ------------------------------------------------------------------------------
-- 3. PROVISION / VERIFY SUPER ADMIN (Syed Akramul Hassan)
-- ------------------------------------------------------------------------------
-- After creating Syed Akramul Hassan's account in Supabase Authentication -> Users
-- (email: tuheen@arielmc.com), run the following statement to promote ONLY that
-- account to APPROVED SUPER_ADMIN:
--
-- INSERT INTO public.enterprise_profiles (
--     id, email, full_name, designation, department, role, approval_status, allowed_apps, entity_access, approved_by, approved_at
-- )
-- SELECT
--     u.id,
--     u.email,
--     'Syed Akramul Hassan',
--     'Managing Director & Founder',
--     'EXECUTIVE',
--     'SUPER_ADMIN',
--     'APPROVED',
--     ARRAY['erp', 'crm', 'portal', 'saas'],
--     ARRAY['ARIEL_BD', 'ARIEL_UK', 'ARIEL_US', 'ARIEL_EU', 'ARIEL_AU'],
--     'SYSTEM_BOOTSTRAP',
--     NOW()
-- FROM auth.users u
-- WHERE lower(u.email) IN ('tuheen@arielmc.com', 'tuheenbd@gmail.com')
-- ON CONFLICT (id) DO UPDATE SET
--     role = 'SUPER_ADMIN',
--     approval_status = 'APPROVED',
--     allowed_apps = ARRAY['erp', 'crm', 'portal', 'saas'],
--     entity_access = ARRAY['ARIEL_BD', 'ARIEL_UK', 'ARIEL_US', 'ARIEL_EU', 'ARIEL_AU'];
