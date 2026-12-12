import {
  Building2,
  LayoutDashboard,
  ScanSearch,
  Settings,
  UsersRound,
} from "lucide-react";

export const navigation = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/properties", label: "Properties", icon: Building2 },
  { href: "/customers", label: "Customers", icon: UsersRound },
  { href: "/matching", label: "Property Matching", icon: ScanSearch },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;
