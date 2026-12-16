import { connection } from "next/server";
import { AdminPage } from "@/components/admin/admin-page";
import { AssignmentsScreen } from "@/components/admin/screens/assignments-screen";
import { brandOptions, employeeOptions, listAssignments, processOptions } from "@/lib/admin/queries";

export default function Page() {
  return (
    <AdminPage title="Assignments" description="Who works on which brand process, in what role and for what share of their day.">
      <Data />
    </AdminPage>
  );
}

async function Data() {
  await connection(); // fresh data on every request
  const [rows, employees, brands, processes] = await Promise.all([listAssignments(), employeeOptions(), brandOptions(), processOptions()]);
  return <AssignmentsScreen rows={rows} employees={employees} brands={brands} processes={processes} />;
}
