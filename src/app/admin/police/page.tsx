import { getDb } from "@/lib/db/client";
import { policeDepartments } from "@/lib/db/schema";
import { requireAdmin } from "@/lib/auth/authorization";
import { PoliceAdminForms } from "@/components/auth/police-admin-forms";
export const dynamic = "force-dynamic";
export default async function PoliceAdminPage() {
  await requireAdmin();
  const departments = await getDb().select({ id: policeDepartments.id, name: policeDepartments.name }).from(policeDepartments);
  return <main id="main" className="mx-auto max-w-5xl px-5 py-12">
    <h1 className="text-3xl font-bold">Police account provisioning</h1>
    <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">Only admins can invite officers. No public police sign-up or shared access codes exist. Verify departmental affiliation before sending an invite.</p>
    <PoliceAdminForms departments={departments} />
  </main>;
}
