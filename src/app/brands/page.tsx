import { connection } from "next/server";
import { AdminPage } from "@/components/admin/admin-page";
import { BrandsScreen } from "@/components/admin/screens/brands-screen";
import { listBrands } from "@/lib/admin/queries";

export default function Page() {
  return (
    <AdminPage title="Brands" description="Client brands. Inactive brands are left out of new rosters.">
      <Data />
    </AdminPage>
  );
}

async function Data() {
  await connection(); // fresh data on every request
  return <BrandsScreen rows={await listBrands()} />;
}
