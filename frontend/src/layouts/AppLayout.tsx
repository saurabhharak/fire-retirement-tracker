import { type ReactNode, useState } from "react";
import { useLocation } from "react-router-dom";
import { Menu } from "lucide-react";
import { Sidebar } from "./Sidebar";
import { navItemsFor } from "../lib/constants";
import { useAuth } from "../contexts/AuthContext";

export function AppLayout({ children }: { children: ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const { user } = useAuth();
  const currentTitle =
    navItemsFor(user?.email).find((item) => item.path === location.pathname)?.label ??
    "FIRE Tracker";

  return (
    <div className="flex flex-col md:flex-row min-h-dvh bg-[#0D1B2A]">
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      {/* Sticky mobile header */}
      <header className="md:hidden sticky top-0 z-30 flex items-center gap-3 px-4 min-h-[3.5rem] pt-[env(safe-area-inset-top)] bg-[#0D1B2A]/95 backdrop-blur border-b border-[#1A3A5C]/30">
        <button
          className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] -ml-2 p-2 rounded-lg text-[#E8ECF1] hover:bg-[#132E3D]"
          onClick={() => setSidebarOpen(true)}
          aria-label="Open navigation menu"
        >
          <Menu size={22} />
        </button>
        <span className="text-base font-semibold text-[#E8ECF1] truncate">{currentTitle}</span>
      </header>
      <main className="flex-1 min-w-0 md:ml-64 p-4 md:p-6">
        {children}
      </main>
    </div>
  );
}
