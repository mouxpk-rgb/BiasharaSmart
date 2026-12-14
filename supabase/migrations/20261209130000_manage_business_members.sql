-- Secure employee removal and role changes.
-- Calls are restricted to trusted server-side code.

CREATE OR REPLACE FUNCTION public.manage_business_member(
  p_business_id uuid,
  p_actor_user_id uuid,
  p_target_user_id uuid,
  p_action text,
  p_new_role text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_owner_id uuid;
  v_actor_role text;
  v_target_role text;
BEGIN
  IF p_business_id IS NULL
     OR p_actor_user_id IS NULL
     OR p_target_user_id IS NULL THEN
    RAISE EXCEPTION 'Required user or business information is missing.';
  END IF;

  IF p_actor_user_id = p_target_user_id THEN
    RAISE EXCEPTION 'You cannot manage your own membership.';
  END IF;

  -- Lock the business while its membership is being managed.
  SELECT b.owner_id
  INTO v_owner_id
  FROM public.businesses AS b
  WHERE b.id = p_business_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Business not found.';
  END IF;

  -- Determine the actor's actual role.
  IF v_owner_id = p_actor_user_id THEN
    v_actor_role := 'owner';
  ELSE
    SELECT bm.role
    INTO v_actor_role
    FROM public.business_members AS bm
    WHERE bm.business_id = p_business_id
      AND bm.user_id = p_actor_user_id;
  END IF;

  IF v_actor_role IS NULL
     OR v_actor_role NOT IN ('owner', 'admin') THEN
    RAISE EXCEPTION 'You are not authorized to manage this team.';
  END IF;

  -- Never allow the business owner to be removed or demoted.
  IF p_target_user_id = v_owner_id THEN
    RAISE EXCEPTION 'The business owner cannot be removed or demoted.';
  END IF;

  -- Lock the target membership.
  SELECT bm.role
  INTO v_target_role
  FROM public.business_members AS bm
  WHERE bm.business_id = p_business_id
    AND bm.user_id = p_target_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Employee membership not found.';
  END IF;

  IF v_target_role NOT IN ('admin', 'cashier') THEN
    RAISE EXCEPTION 'This membership cannot be managed.';
  END IF;

  IF p_action = 'remove' THEN
    -- Admins may remove cashiers only.
    IF v_actor_role = 'admin' AND v_target_role <> 'cashier' THEN
      RAISE EXCEPTION 'Admins can remove cashiers only.';
    END IF;

    DELETE FROM public.business_members
    WHERE business_id = p_business_id
      AND user_id = p_target_user_id;

    RETURN pg_catalog.jsonb_build_object(
      'success', true,
      'action', 'remove',
      'message', 'Employee access has been removed.'
    );

  ELSIF p_action = 'change_role' THEN
    -- Only the owner may change employee roles.
    IF v_actor_role <> 'owner' THEN
      RAISE EXCEPTION 'Only the business owner can change employee roles.';
    END IF;

    IF p_new_role NOT IN ('admin', 'cashier') THEN
      RAISE EXCEPTION 'The new role must be admin or cashier.';
    END IF;

    IF p_new_role = v_target_role THEN
      RAISE EXCEPTION 'The employee already has this role.';
    END IF;

    UPDATE public.business_members
    SET role = p_new_role
    WHERE business_id = p_business_id
      AND user_id = p_target_user_id;

    RETURN pg_catalog.jsonb_build_object(
      'success', true,
      'action', 'change_role',
      'old_role', v_target_role,
      'new_role', p_new_role,
      'message', 'Employee role updated successfully.'
    );

  ELSE
    RAISE EXCEPTION 'Unsupported employee management action.';
  END IF;
END;
$$;

-- Only trusted server-side code may execute this function.
REVOKE ALL ON FUNCTION public.manage_business_member(
  uuid, uuid, uuid, text, text
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.manage_business_member(
  uuid, uuid, uuid, text, text
) TO service_role;

COMMENT ON FUNCTION public.manage_business_member(
  uuid, uuid, uuid, text, text
) IS 'Securely removes business employee memberships or changes employee roles.';
