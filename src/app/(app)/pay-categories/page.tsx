import { PayCategoriesClient } from "@/components/PayCategoriesClient";
import { requireManagerPage } from "@/lib/auth";
import { listPayCategories } from "@/lib/pay-categories-store";
import { listStaff } from "@/lib/store";

export const metadata = { title: "Pay Categories" };

export default async function PayCategoriesPage() {
  await requireManagerPage();
  const [payCategories, staff] = await Promise.all([listPayCategories(), listStaff()]);
  return <PayCategoriesClient initialCategories={payCategories} initialStaff={staff} />;
}
