import { requirePageUser } from "@/lib/auth";
import { FirstLoginSetupClient } from "@/components/first-login-setup-client";

export default async function FirstLoginSetupPage() {
  const user = await requirePageUser(undefined, { allowPendingSetup: true });

  return (
    <FirstLoginSetupClient
      fullName={user.fullName}
      email={user.email}
      mustResetPassword={user.mustResetPassword}
      initialTwoFactorEnabled={user.twoFactorEnabled}
    />
  );
}
