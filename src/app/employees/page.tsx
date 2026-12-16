import { connection } from "next/server";
import { AdminPage } from "@/components/admin/admin-page";
import { EmployeesScreen } from "@/components/admin/screens/employees-screen";
import { listEmployees, podOptions, readSettings } from "@/lib/admin/queries";

export default function Page() {
  return (
    <AdminPage title="Employees" description="Everyone who can be rostered, with their pod and work-pattern limits.">
      <Data />
    </AdminPage>
  );
}

async function Data() {
  await connection(); // fresh data on every request
  const [rows, pods, settings] = await Promise.all([listEmployees(), podOptions(), readSettings()]);
  return <EmployeesScreen rows={rows} pods={pods} defaults={settings} />;
}
