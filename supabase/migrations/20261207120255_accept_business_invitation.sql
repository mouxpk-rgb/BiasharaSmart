-- Secure, one-time acceptance of employee invitations.

CREATE OR REPLACE FUNCTION public.accept_business_invitation(
  p_token text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid;
  v_user_email text;
  v_email_confirmed_at timestamptz;
  v_invitation public.business_invitations%ROWTYPE;
  v_business_name text;
BEGIN
  -- Require an authenticated user.
  v_user_id := auth.uid();

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.'
      USING ERRCODE = '28000';
  END IF;

  -- Validate the token format before hashing.
  IF p_token IS NULL OR p_token !~ '^[a-f0-9]{64}$' THEN
    RAISE EXCEPTION 'Invalid invitation token.'
      USING ERRCODE = '22023';
  END IF;

  -- Obtain the authenticated user's email from Supabase Auth.
  SELECT u.email, u.email_confirmed_at
  INTO v_user_email, v_email_confirmed_at
  FROM auth.users AS u
  WHERE u.id = v_user_id;

  IF NOT FOUND
     OR v_user_email IS NULL
     OR v_email_confirmed_at IS NULL THEN
    RAISE EXCEPTION 'A confirmed email address is required.'
      USING ERRCODE = '28000';
  END IF;

  -- Serialize membership checks for this user.
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_user_id::text, 0)
  );

  -- Hash the supplied token and lock its invitation row.
  SELECT *
  INTO v_invitation
  FROM public.business_invitations AS i
  WHERE i.token_hash = pg_catalog.encode(
    extensions.digest(
      pg_catalog.convert_to(p_token, 'UTF8'),
      'sha256'
    ),
    'hex'
  )
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invitation is invalid or unavailable.'
      USING ERRCODE = 'P0002';
  END IF;

  -- Reject invitations that are no longer usable.
  IF v_invitation.accepted_at IS NOT NULL THEN
    RAISE EXCEPTION 'This invitation has already been accepted.'
      USING ERRCODE = '22023';
  END IF;

  IF v_invitation.revoked_at IS NOT NULL THEN
    RAISE EXCEPTION 'This invitation has been revoked.'
      USING ERRCODE = '22023';
  END IF;

  IF v_invitation.expires_at <= pg_catalog.now() THEN
    RAISE EXCEPTION 'This invitation has expired.'
      USING ERRCODE = '22023';
  END IF;

  -- The signed-in account must match the invited email.
  IF pg_catalog.lower(pg_catalog.btrim(v_user_email))
     <> v_invitation.email THEN
    RAISE EXCEPTION 'Sign in using the email address that received the invitation.'
      USING ERRCODE = '42501';
  END IF;

  -- This release supports one business membership per account.
  -- Also check business ownership in case an owner membership is missing.
  IF EXISTS (
    SELECT 1
    FROM public.business_members AS bm
    WHERE bm.user_id = v_user_id
  ) OR EXISTS (
    SELECT 1
    FROM public.businesses AS b
    WHERE b.owner_id = v_user_id
  ) THEN
    RAISE EXCEPTION 'This account already belongs to a business.'
      USING ERRCODE = '23505';
  END IF;

  -- Create the employee's membership using the trusted invitation role.
  INSERT INTO public.business_members (
    business_id,
    user_id,
    role
  )
  VALUES (
    v_invitation.business_id,
    v_user_id,
    v_invitation.role
  );

  -- Mark the invitation as accepted.
  UPDATE public.business_invitations
  SET accepted_at = pg_catalog.now()
  WHERE id = v_invitation.id;

  SELECT b.name
  INTO v_business_name
  FROM public.businesses AS b
  WHERE b.id = v_invitation.business_id;

  RETURN pg_catalog.jsonb_build_object(
    'success', true,
    'business_id', v_invitation.business_id,
    'business_name', v_business_name,
    'role', v_invitation.role
  );
END;
$$;

-- Only authenticated users may call the acceptance function.
REVOKE ALL ON FUNCTION public.accept_business_invitation(text)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.accept_business_invitation(text)
TO authenticated;

COMMENT ON FUNCTION public.accept_business_invitation(text)
IS 'Validates and atomically accepts a one-time employee invitation.';
