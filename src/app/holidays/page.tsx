import { connection } from "next/server";
import { AdminPage } from "@/components/admin/admin-page";
import { HolidaysScreen } from "@/components/admin/screens/holidays-screen";
import { listHolidays } from "@/lib/admin/queries";

export default function Page() {
  return (
    <AdminPage title="Holidays" description="Public holidays. Processes that close on holidays need no cover on these dates.">
      <Data />
    </AdminPage>
  );
}

async function Data() {
  await connection(); // fresh data on every request
  return <HolidaysScreen rows={await listHolidays()} />;
}
