import { requireAdmin } from "@/lib/server-auth";
import { AdminConsole } from "@/components/admin-console";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const session = await requireAdmin();
  return <AdminConsole adminName={session.user.name} />;
}