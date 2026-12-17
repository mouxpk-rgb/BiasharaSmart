import "@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "@supabase/server";

const json = (body: Record<string, unknown>, status = 200) =>
  Response.json(body, { status });

const isUuid = (value: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);

const toHex = (bytes: Uint8Array) =>
  Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character] ?? character);

export default {
  fetch: withSupabase({ auth: "user" }, async (req, ctx) => {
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

    const businessId =
      typeof body.businessId === "string" ? body.businessId : "";

    const email =
      typeof body.email === "string" ? body.email.trim().toLowerCase() : "";

    const role = body.role;

    if (!isUuid(businessId)) {
      return json({ error: "A valid business ID is required." }, 400);
    }

    if (
      email.length < 5 ||
      email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
      return json({ error: "Enter a valid employee email address." }, 400);
    }

    if (role !== "admin" && role !== "cashier") {
      return json({ error: "Only Admin and Cashier invitations are allowed." }, 400);
    }

    const resendApiKey = Deno.env.get("RESEND_API_KEY");
    const fromEmail = Deno.env.get("INVITATION_FROM_EMAIL");
    const appUrlValue = Deno.env.get("APP_URL");

    if (!resendApiKey || !fromEmail || !appUrlValue) {
      return json({
        error: "Invitation email service is not configured yet.",
      }, 503);
    }

    let appUrl: URL;

    try {
      appUrl = new URL(appUrlValue);

      const isLocalhost =
        appUrl.hostname === "localhost" ||
        appUrl.hostname === "127.0.0.1";

      if (
        (appUrl.protocol !== "https:" && !isLocalhost) ||
        appUrl.username ||
        appUrl.password ||
        appUrl.search ||
        appUrl.hash
      ) {
        return json({ error: "Invalid application URL configuration." }, 500);
      }
    } catch {
      return json({ error: "Invalid application URL configuration." }, 500);
    }

    // Look up the business using the trusted server-side client.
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

    // Determine the inviter's actual role from the database.
    let inviterRole: "owner" | "admin" | "cashier" | null = null;

    if (business.owner_id === userId) {
      inviterRole = "owner";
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
        inviterRole = membership.role;
      }
    }

    if (!inviterRole) {
      return json({ error: "You are not a member of this business." }, 403);
    }

    if (inviterRole === "cashier") {
      return json({ error: "Cashiers cannot invite employees." }, 403);
    }

    if (inviterRole === "admin" && role !== "cashier") {
      return json({
        error: "Admins can invite Cashiers only. Contact the business owner to invite an Admin.",
      }, 403);
    }

    // Check whether the invited email already belongs to this business.
    let invitedUserId: string | null = null;
    let page = 1;

    while (!invitedUserId) {
      const { data: usersPage, error: usersError } =
        await ctx.supabaseAdmin.auth.admin.listUsers({
          page,
          perPage: 1000,
        });

      if (usersError) {
        return json({ error: "Could not verify the employee account." }, 500);
      }

      const matchingUser = usersPage.users.find(
        (user) => user.email?.trim().toLowerCase() === email,
      );

      if (matchingUser) {
        invitedUserId = matchingUser.id;
        break;
      }

      if (usersPage.users.length < 1000) break;
      page += 1;
    }

    if (invitedUserId) {
      const { data: existingMembership, error: existingMembershipError } =
        await ctx.supabaseAdmin
          .from("business_members")
          .select("id")
          .eq("business_id", businessId)
          .eq("user_id", invitedUserId)
          .maybeSingle();

      if (existingMembershipError) {
        return json({ error: "Could not verify existing membership." }, 500);
      }

      if (existingMembership || business.owner_id === invitedUserId) {
        return json({
          error: "This person already belongs to this business.",
        }, 409);
      }
    }

    // Revoke expired invitations so they do not block a replacement.
    const now = new Date();
    const nowIso = now.toISOString();

    const { error: expiredError } = await ctx.supabaseAdmin
      .from("business_invitations")
      .update({ revoked_at: nowIso })
      .eq("business_id", businessId)
      .eq("email", email)
      .is("accepted_at", null)
      .is("revoked_at", null)
      .lte("expires_at", nowIso);

    if (expiredError) {
      return json({ error: "Could not prepare the invitation." }, 500);
    }

    // Generate a cryptographically random token; store only its SHA-256 hash.
    const tokenBytes = crypto.getRandomValues(new Uint8Array(32));
    const token = toHex(tokenBytes);

    const hashBuffer = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(token),
    );

    const tokenHash = toHex(new Uint8Array(hashBuffer));
    const expiresAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

    const { data: invitation, error: insertError } =
      await ctx.supabaseAdmin
        .from("business_invitations")
        .insert({
          business_id: businessId,
          email,
          role,
          token_hash: tokenHash,
          invited_by: userId,
          expires_at: expiresAt.toISOString(),
        })
        .select("id")
        .single();

    if (insertError) {
      if (insertError.code === "23505") {
        return json({
          error: "An active invitation already exists for this email. Revoke it or wait for it to expire.",
        }, 409);
      }

      return json({ error: "Could not create the invitation." }, 500);
    }

    const invitationUrl = new URL("/accept-invitation", appUrl);
    invitationUrl.searchParams.set("token", token);

    const safeBusinessName = escapeHtml(business.name);
    const safeInvitationUrl = escapeHtml(invitationUrl.toString());

    const emailHtml = `
      <h2>You're invited to BiasharaSmart</h2>
      <p>You have been invited to join <strong>${safeBusinessName}</strong>
      as a ${role === "admin" ? "Business Admin" : "Cashier"}.</p>
      <p><a href="${safeInvitationUrl}">Accept your invitation</a></p>
      <p>This invitation expires in seven days.</p>
      <p>If you were not expecting this invitation, you can ignore this email.</p>
    `;

    const emailText = [
      "You're invited to BiasharaSmart.",
      `Business: ${business.name}`,
      `Role: ${role === "admin" ? "Business Admin" : "Cashier"}`,
      `Accept your invitation: ${invitationUrl.toString()}`,
      "This invitation expires in seven days.",
    ].join("\n");

    try {
      const resendResponse = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${resendApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [email],
          subject: `You're invited to join ${business.name} on BiasharaSmart`,
          html: emailHtml,
          text: emailText,
        }),
      });

      if (!resendResponse.ok) {
        let resendErrorMessage = "Unknown email delivery error";

        try {
          const resendError = await resendResponse.json();
          resendErrorMessage =
            typeof resendError?.message === "string"
              ? resendError.message
              : typeof resendError?.error === "string"
                ? resendError.error
                : JSON.stringify(resendError);
        } catch {
          resendErrorMessage = "Resend returned an unreadable error response";
        }

        console.error("Resend email delivery failed:", {
          status: resendResponse.status,
          message: resendErrorMessage,
        });

        return json({
          message: "Invitation created, but email delivery failed. Share the invitation link manually.",
          invitationId: invitation.id,
          invitationUrl: invitationUrl.toString(),
          expiresAt: expiresAt.toISOString(),
          emailSent: false,
        }, 201);
      }
    } catch (emailError) {
      console.error("Invitation email request failed:", emailError);

      return json({
        message: "Invitation created, but the email service could not be reached. Share the invitation link manually.",
        invitationId: invitation.id,
        invitationUrl: invitationUrl.toString(),
        expiresAt: expiresAt.toISOString(),
        emailSent: false,
      }, 201);
    }

    return json({
      message: "Employee invitation sent successfully.",
      invitationId: invitation.id,
      expiresAt: expiresAt.toISOString(),
    }, 201);
  }),
};
