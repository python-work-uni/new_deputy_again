import { AppShell } from "@/components/AppShell";
import { requirePageUser } from "@/lib/auth";
import { getBusinessSettings, getStaffById } from "@/lib/store";

export default async function AuthenticatedLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePageUser();
  const profile = await getStaffById(user.id);
  const settings = await getBusinessSettings();

  return (
    <AppShell
      user={{
        id: user.id,
        email: user.email,
        role: user.role,
        firstName: profile?.firstName ?? "",
        lastName: profile?.lastName ?? "",
        preferredName: profile?.preferredName ?? "",
      }}
      businessName={settings.businessName}
      timezone={settings.timezone || "Australia/Sydney"}
    >
      {children}
    </AppShell>
  );
}
