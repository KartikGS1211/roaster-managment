import { connection } from "next/server";
import { AdminPage } from "@/components/admin/admin-page";
import { PodsScreen } from "@/components/admin/screens/pods-screen";
import { listPods } from "@/lib/admin/queries";

export default function Page() {
  return (
    <AdminPage title="Pods" description="Teams of employees, each with a pod lead.">
      <Data />
    </AdminPage>
  );
}

async function Data() {
  await connection(); // fresh data on every request
  return <PodsScreen rows={await listPods()} />;
}
