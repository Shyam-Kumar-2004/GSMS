import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  createSessionCookie,
  getDefaultRouteForRole,
  logAudit,
  type UserRole,
  verifyTwoFactorChallengeToken,
} from "@/lib/auth";
import { verifyTotpCode } from "@/lib/totp";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const challengeToken = String(body?.challengeToken || "").trim();
    const code = String(body?.code || "").trim();

    if (!challengeToken || !code) {
      return NextResponse.json(
        { error: "Authenticator code is required." },
        { status: 400 }
      );
    }

    const payload = verifyTwoFactorChallengeToken(challengeToken);
    if (!payload) {
      return NextResponse.json(
        { error: "Verification session expired. Please sign in again." },
        { status: 401 }
      );
    }

    const user = await prisma.user.findFirst({
      where: {
        id: payload.uid,
        organizationId: payload.org,
        isActive: true,
      },
      include: { organization: { select: { isActive: true, name: true } } },
    });

    if (!user || !user.organization.isActive || !user.twoFactorEnabled || !user.twoFactorSecret) {
      return NextResponse.json({ error: "Invalid verification request." }, { status: 401 });
    }

    if (!verifyTotpCode(user.twoFactorSecret, code)) {
      return NextResponse.json(
        { error: "Invalid 6-digit authenticator code. Please try again." },
        { status: 401 }
      );
    }

    await createSessionCookie(user.id, user.organizationId);
    await logAudit({
      organizationId: user.organizationId,
      actorId: user.id,
      action: "USER_LOGIN_2FA",
      entityType: "User",
      entityId: user.id,
      changes: { email: user.email, role: user.role },
      ipAddress: request.headers.get("x-forwarded-for") || "local",
    });

    return NextResponse.json({
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        organizationName: user.organization.name,
        mustResetPassword: user.mustResetPassword,
      },
      redirectTo: user.mustResetPassword
        ? "/first-login-setup"
        : getDefaultRouteForRole(user.role as UserRole),
    });
  } catch (err) {
    console.error("2FA verify error:", err);
    return NextResponse.json({ error: "Unable to verify authenticator code." }, { status: 500 });
  }
}
