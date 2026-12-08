-- Secure employee invitations for BiasharaSmart.

CREATE TABLE public.business_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

  business_id uuid NOT NULL
    REFERENCES public.businesses(id) ON DELETE CASCADE,

  email text NOT NULL
    CHECK (
      email = lower(trim(email))
      AND length(email) BETWEEN 5 AND 254
    ),

  role text NOT NULL
    CHECK (role IN ('admin', 'cashier')),

  token_hash text NOT NULL UNIQUE
    CHECK (token_hash ~ '^[a-f0-9]{64}$'),

  invited_by uuid
    REFERENCES auth.users(id) ON DELETE SET NULL,

  expires_at timestamptz NOT NULL,
  accepted_at timestamptz,
  revoked_at timestamptz,

  created_at timestamptz NOT NULL DEFAULT now(),

  CHECK (accepted_at IS NULL OR revoked_at IS NULL)
);

-- Prevent multiple outstanding invitations for the same email
-- within the same business.
CREATE UNIQUE INDEX business_invitations_one_pending_per_email
ON public.business_invitations (business_id, lower(email))
WHERE accepted_at IS NULL AND revoked_at IS NULL;

-- Make business invitation lookups efficient.
CREATE INDEX business_invitations_business_id_idx
ON public.business_invitations (business_id);

-- Invitations are private server-managed records.
-- No direct access is granted to ordinary client roles.
ALTER TABLE public.business_invitations ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES
ON TABLE public.business_invitations
FROM anon, authenticated;

-- Only trusted server-side code may manage invitations.
-- Never expose the service_role key in the frontend.
REVOKE ALL PRIVILEGES
ON TABLE public.business_invitations
FROM PUBLIC, anon, authenticated;

GRANT ALL PRIVILEGES
ON TABLE public.business_invitations
TO service_role;
