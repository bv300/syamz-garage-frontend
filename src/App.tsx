import PublicHome from "./pages/PublicHome";
import CustomerPortal from "./pages/CustomerPortal";
import StaffDashboard from "./pages/StaffDashboard";

export default function App() {
  const path = window.location.pathname.replace(/\/+$/, "") || "/";
  if (path === "/dashboard") return <StaffDashboard />;
  if (path === "/customer") return <CustomerPortal />;
  return <PublicHome />;
}
