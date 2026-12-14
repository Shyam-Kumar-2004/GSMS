import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  getDefaultRouteForRole,
  hashPassword,
  logAudit,
  requireApiUser,
  verifyPassword,
} from "@/lib/auth";
import {
  buildOtpAuthUri,
  generateBase32Secret,
  generateQrDataUrl,
  verifyTotpCode,
} from "@/lib/totp";

export async function GET() {
  const auth = await requireApiUser();
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const dbUser = await prisma.user.findUnique({
    where: { id: user.id },
    select: {
      email: true,
      fullName: true,
      mustResetPassword: true,
      twoFactorEnabled: true,
      twoFactorSecret: true,
    },
  });
  if (!dbUser) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }

  const secret = dbUser.twoFactorSecret || generateBase32Secret();
  const otpAuthUri = buildOtpAuthUri(dbUser.email, secret);
  const qrDataUrl = await generateQrDataUrl(otpAuthUri);

  return NextResponse.json({
    email: dbUser.email,
    fullName: dbUser.fullName,
    mustResetPassword: dbUser.mustResetPassword,
    twoFactorEnabled: dbUser.twoFactorEnabled,
    secret,
    qrDataUrl,
  });
}

export async function POST(request: Request) {
  const auth = await requireApiUser();
  if ("error" in auth) return auth.error;
  const { user } = auth;

  try {
    const body = await request.json();
    const newPassword = String(body?.newPassword || "");
    const confirmPassword = String(body?.confirmPassword || "");
    const setupAuthenticator = Boolean(body?.setupAuthenticator);
    const secret = String(body?.secret || "").trim();
    const totpCode = String(body?.totpCode || "").trim();
    const disableAuthenticator = Boolean(body?.disableAuthenticator);

    const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
      select: {
        id: true,
        passwordHash: true,
        mustResetPassword: true,
        twoFactorEnabled: true,
      },
    });
    if (!dbUser) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    const updateData: Record<string, unknown> = {};

    if (dbUser.mustResetPassword || newPassword) {
      if (newPassword.length < 8) {
        return NextResponse.json(
          { error: "New password must be at least 8 characters." },
          { status: 400 }
        );
      }
      if (newPassword !== confirmPassword) {
        return NextResponse.json(
          { error: "New password and confirmation do not match." },
          { status: 400 }
        );
      }
      const sameAsOld = await verifyPassword(newPassword, dbUser.passwordHash);
      if (dbUser.mustResetPassword && sameAsOld) {
        return NextResponse.json(
          { error: "Please choose a new password different from your temporary password." },
          { status: 400 }
        );
      }
      updateData.passwordHash = await hashPassword(newPassword);
      updateData.mustResetPassword = false;
    }

    if (disableAuthenticator) {
      updateData.twoFactorEnabled = false;
      updateData.twoFactorSecret = "";
    } else if (setupAuthenticator) {
      if (!secret || !totpCode) {
        return NextResponse.json(
          { error: "Enter the 6-digit code from your authenticator app to verify setup." },
          { status: 400 }
        );
      }
      if (!verifyTotpCode(secret, totpCode)) {
        return NextResponse.json(
          { error: "Invalid 6-digit authenticator code. Please check your app and try again." },
          { status: 400 }
        );
      }
      updateData.twoFactorEnabled = true;
      updateData.twoFactorSecret = secret;
    }

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json(
        { error: "No security changes provided." },
        { status: 400 }
      );
    }

    await prisma.user.update({
      where: { id: user.id },
      data: updateData,
    });

    await logAudit({
      organizationId: user.organizationId,
      actorId: user.id,
      action: "FIRST_LOGIN_SECURITY_SETUP",
      entityType: "User",
      entityId: user.id,
      changes: {
        passwordReset: Boolean(updateData.passwordHash),
        twoFactorEnabled: updateData.twoFactorEnabled ?? dbUser.twoFactorEnabled,
      },
      ipAddress: request.headers.get("x-forwarded-for") || "local",
    });

    return NextResponse.json({
      ok: true,
      redirectTo: getDefaultRouteForRole(user.role),
    });
  } catch (err) {
    console.error("First-login setup error:", err);
    return NextResponse.json(
      { error: "Unable to complete security setup." },
      { status: 500 }
    );
  }
}
