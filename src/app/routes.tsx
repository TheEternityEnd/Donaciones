import { createBrowserRouter } from "react-router";
import { AppLayout } from "./components/AppLayout";
import { Dashboard } from "./pages/Dashboard";
import { Inventory } from "./pages/Inventory";
import { DonationRegistry } from "./pages/DonationRegistry";
import { OutflowRequests } from "./pages/OutflowRequests";
import { EquipmentLoans } from "./pages/EquipmentLoans";
import { MedicalReports } from "./pages/MedicalReports";
import { RegisterMedicine } from "./pages/RegisterMedicine";
import { RegisterOrthopedics } from "./pages/RegisterOrthopedics";

export const router = createBrowserRouter([
  {
    path: "/",
    Component: AppLayout,
    children: [
      { index: true, Component: Dashboard },
      { path: "inventory", Component: Inventory },
      { path: "register-medicine", Component: RegisterMedicine },
      { path: "register-orthopedics", Component: RegisterOrthopedics },
      { path: "registry", Component: DonationRegistry },
      { path: "outflow", Component: OutflowRequests },
      { path: "loans", Component: EquipmentLoans },
      { path: "reports", Component: MedicalReports },
    ],
  },
], {
  // 🌟 CONFIGURACIÓN CRUCIAL: Sincroniza el enrutador de React con la subruta de Nginx
  basename: "/donaciones"
});