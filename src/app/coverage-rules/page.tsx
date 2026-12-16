import { connection } from "next/server";
import { AdminPage } from "@/components/admin/admin-page";
import { CoverageRulesScreen } from "@/components/admin/screens/coverage-rules-screen";
import { listCoverageRules, processOptions } from "@/lib/admin/queries";

export default function Page() {
  return (
    <AdminPage title="Coverage Rules" description="Exceptions to a process's minimum staff: for a weekday (e.g. 2 on Mondays) or a specific date.">
      <Data />
    </AdminPage>
  );
}

async function Data() {
  await connection(); // fresh data on every request
  const [rows, processes] = await Promise.all([listCoverageRules(), processOptions()]);
  return <CoverageRulesScreen rows={rows} processes={processes} />;
}
