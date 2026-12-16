import { connection } from "next/server";
import { AdminPage } from "@/components/admin/admin-page";
import { SettingsScreen } from "@/components/admin/screens/settings-screen";
import { readSettings } from "@/lib/admin/queries";

export default function Page() {
  return (
    <AdminPage title="Settings" description="Global rules used when generating and validating rosters.">
      <Data />
    </AdminPage>
  );
}

async function Data() {
  await connection(); // fresh data on every request
  const s = await readSettings();
  return (
    <SettingsScreen
      initial={{
        weeklyOffsPerWeek: s.weeklyOffsPerWeek ?? "",
        maxConsecutiveWorkDays: s.maxConsecutiveWorkDays ?? "",
        compOffOnHolidayWork: s.compOffOnHolidayWork ?? false,
      }}
    />
  );
}
