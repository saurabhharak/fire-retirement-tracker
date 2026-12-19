import { type ReactNode, useState } from "react";
import { Menu } from "lucide-react";
import { Sidebar } from "./Sidebar";

export function AppLayout({ children }: { children: ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-[#0D1B2A]">
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <main className="flex-1 min-w-0 md:ml-64 p-4 md:p-6 pb-24 md:pb-6">
        {/* Mobile hamburger button */}
        <button
          className="md:hidden mb-3 inline-flex items-center justify-center min-h-[44px] min-w-[44px] p-2 rounded-lg bg-[#132E3D] text-[#E8ECF1] border border-[#1A3A5C]/40"
          onClick={() => setSidebarOpen(true)}
          aria-label="Open navigation menu"
        >
          <Menu size={22} />
        </button>
        {children}
      </main>
    </div>
  );
}
