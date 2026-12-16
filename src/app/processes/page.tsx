import { connection } from "next/server";
import { AdminPage } from "@/components/admin/admin-page";
import { ProcessesScreen } from "@/components/admin/screens/processes-screen";
import { brandOptions, listProcesses } from "@/lib/admin/queries";

export default function Page() {
  return (
    <AdminPage title="Processes" description="The work each brand needs (CS, ACC, Retention, NDR…), when it runs, and how many people it needs.">
      <Data />
    </AdminPage>
  );
}

async function Data() {
  await connection(); // fresh data on every request
  const [rows, brands] = await Promise.all([listProcesses(), brandOptions()]);
  return <ProcessesScreen rows={rows} brands={brands} />;
}
