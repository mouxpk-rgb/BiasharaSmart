import "@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "@supabase/server";

const json = (body: Record<string, unknown>, status = 200) =>
  Response.json(body, { status });

const isUuid = (value: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);

export default {
  fetch: withSupabase({ auth: "user" }, async (req, ctx) => {
    try {
      if (req.method !== "POST") {
        return json({ error: "Method not allowed." }, 405);
      }

      const userId = ctx.userClaims?.id;

      if (!userId) {
        return json({ error: "Authentication required." }, 401);
      }

      if (!req.headers.get("content-type")?.includes("application/json")) {
        return json({ error: "Content-Type must be application/json." }, 415);
      }

      let parsedBody: unknown;

      try {
        parsedBody = await req.json();
      } catch {
        return json({ error: "Invalid JSON request." }, 400);
      }

      if (
        !parsedBody ||
        typeof parsedBody !== "object" ||
        Array.isArray(parsedBody)
      ) {
        return json({ error: "The request body must be a JSON object." }, 400);
      }

      const body = parsedBody as Record<string, unknown>;
      const action = body.action;
      const businessId =
        typeof body.businessId === "string" ? body.businessId : "";

      if (action !== "list" && action !== "revoke") {
        return json({ error: "Unsupported team management action." }, 400);
      }

      if (!isUuid(businessId)) {
        return json({ error: "A valid business ID is required." }, 400);
      }

      // Verify the business using the trusted server-side client.
      const { data: business, error: businessError } =
        await ctx.supabaseAdmin
          .from("businesses")
          .select("id, name, owner_id")
          .eq("id", businessId)
          .maybeSingle();

      if (businessError) {
        return json({ error: "Could not verify the business." }, 500);
      }

      if (!business) {
        return json({ error: "Business not found." }, 404);
      }

      // Determine the caller's actual role from the database.
      let callerRole: "owner" | "admin" | "cashier" | null = null;

      if (business.owner_id === userId) {
        callerRole = "owner";
      } else {
        const { data: membership, error: membershipError } =
          await ctx.supabaseAdmin
            .from("business_members")
            .select("role")
            .eq("business_id", businessId)
            .eq("user_id", userId)
            .maybeSingle();

        if (membershipError) {
          return json({ error: "Could not verify your business role." }, 500);
        }

        if (
          membership?.role === "admin" ||
          membership?.role === "cashier"
        ) {
          callerRole = membership.role;
        }
      }

      if (!callerRole) {
        return json({ error: "You are not a member of this business." }, 403);
      }

      if (callerRole === "cashier") {
        return json({ error: "You are not allowed to manage the team." }, 403);
      }

      // List current team members and pending invitations.
      if (action === "list") {
        const [membersResult, invitationsResult] = await Promise.all([
          ctx.supabaseAdmin
            .from("business_members")
            .select("id, user_id, role, created_at")
            .eq("business_id", businessId)
            .order("created_at", { ascending: true }),

          ctx.supabaseAdmin
            .from("business_invitations")
            .select("id, email, role, expires_at, created_at, invited_by")
            .eq("business_id", businessId)
            .is("accepted_at", null)
            .is("revoked_at", null)
            .gt("expires_at", new Date().toISOString())
            .order("created_at", { ascending: false }),
        ]);

        if (membersResult.error || invitationsResult.error) {
          return json({ error: "Could not load team information." }, 500);
        }

        const members = await Promise.all(
          (membersResult.data || []).map(async (member) => {
            const { data, error } =
              await ctx.supabaseAdmin.auth.admin.getUserById(member.user_id);

            const authUser = error ? null : data.user;

            return {
              id: member.id,
              userId: member.user_id,
              email: authUser?.email ?? null,
              fullName:
                typeof authUser?.user_metadata?.full_name === "string"
                  ? authUser.user_metadata.full_name
                  : null,
              role: member.role,
              joinedAt: member.created_at,
              isOwner: member.user_id === business.owner_id,
            };
          }),
        );

        // Include the owner even if an older account lacks a membership row.
        if (!members.some((member) => member.userId === business.owner_id)) {
          const { data, error } =
            await ctx.supabaseAdmin.auth.admin.getUserById(business.owner_id);

          members.unshift({
            id: null,
            userId: business.owner_id,
            email: error ? null : data.user?.email ?? null,
            fullName:
              typeof data?.user?.user_metadata?.full_name === "string"
                ? data.user.user_metadata.full_name
                : null,
            role: "owner",
            joinedAt: null,
            isOwner: true,
          });
        }

        return json({
          business: {
            id: business.id,
            name: business.name,
          },
          members,
          invitations: invitationsResult.data || [],
        });
      }

      // Revoke an invitation without exposing direct table permissions.
      const invitationId =
        typeof body.invitationId === "string" ? body.invitationId : "";

      if (!isUuid(invitationId)) {
        return json({ error: "A valid invitation ID is required." }, 400);
      }

      const { data: revokedInvitation, error: revokeError } =
        await ctx.supabaseAdmin
          .from("business_invitations")
          .update({ revoked_at: new Date().toISOString() })
          .eq("id", invitationId)
          .eq("business_id", businessId)
          .is("accepted_at", null)
          .is("revoked_at", null)
          .gt("expires_at", new Date().toISOString())
          .select("id")
          .maybeSingle();

      if (revokeError) {
        return json({ error: "Could not revoke the invitation." }, 500);
      }

      if (!revokedInvitation) {
        return json({
          error: "Invitation not found or it is no longer pending.",
        }, 404);
      }

      return json({
        message: "Invitation revoked successfully.",
        invitationId: revokedInvitation.id,
      });
    } catch (error) {
      console.error(
        "Employee management function failed:",
        error instanceof Error ? error.message : error,
      );

      return json({ error: "An unexpected server error occurred." }, 500);
    }
  }),
};
