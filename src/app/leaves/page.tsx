import { connection } from "next/server";
import { AdminPage } from "@/components/admin/admin-page";
import { LeavesScreen } from "@/components/admin/screens/leaves-screen";
import { employeeOptions, listLeaves } from "@/lib/admin/queries";

export default function Page() {
  return (
    <AdminPage title="Leaves" description="Planned, sick and comp-off leave. Approved leave is locked into generated rosters.">
      <Data />
    </AdminPage>
  );
}

async function Data() {
  await connection(); // fresh data on every request
  const [rows, employees] = await Promise.all([listLeaves(), employeeOptions()]);
  return <LeavesScreen rows={rows} employees={employees} />;
}
