import { Header, Footer } from "@/components/store";
import { CustomerDashboard } from "@/components/customer-dashboard";

export default function AccountPage() {
  return <><Header/><main className="container account-page"><CustomerDashboard /></main><Footer/></>;
}