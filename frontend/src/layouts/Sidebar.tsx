import { useEffect, useRef } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Coins,
  Gem,
  Settings,
  Briefcase,
  TrendingUp,
  Shield,
  ClipboardList,
  Lock,
  LogOut,
  X,
  Hammer,
  LineChart,
  Wallet,
  Store,
} from "lucide-react";
import { navItemsFor, isPrimaryUser } from "../lib/constants";
import { prefetchRoute, prefetchTopRoutesIdle } from "../lib/routePrefetch";
import { useAuth } from "../contexts/AuthContext";

const iconMap: Record<string, React.ComponentType<{ size?: number }>> = {
  LayoutDashboard,
  Coins,
  Gem,
  Settings,
  Briefcase,
  TrendingUp,
  Shield,
  ClipboardList,
  Lock,
  Hammer,
  LineChart,
  Wallet,
  Store,
};

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

export function Sidebar({ isOpen, onClose }: SidebarProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const items = navItemsFor(user?.email);
  const asideRef = useRef<HTMLElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const aside = asideRef.current;
    if (aside) {
      const isMobile = typeof window !== "undefined" && window.innerWidth < 768;
      aside.inert = isMobile && !isOpen;
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    closeBtnRef.current?.focus();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    if (isPrimaryUser(user?.email)) {
      prefetchTopRoutesIdle();
    }
  }, [user?.email]);

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  return (
    <>
      {/* Mobile overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 md:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        ref={asideRef}
        role={isOpen ? "dialog" : undefined}
        aria-modal={isOpen ? true : undefined}
        aria-label={isOpen ? "Navigation" : undefined}
        className={`
          fixed top-0 left-0 z-50 h-dvh pt-[env(safe-area-inset-top)] w-64 bg-[#0c1324] flex flex-col
          transition-transform duration-300 ease-in-out
          md:translate-x-0
          ${isOpen ? "translate-x-0" : "-translate-x-full"}
        `}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-5 border-b border-[#1A3A5C]/30">
          <h2 className="text-lg font-bold text-[#E8ECF1]">FIRE Tracker</h2>
          <button
            ref={closeBtnRef}
            className="md:hidden inline-flex items-center justify-center min-h-[44px] min-w-[44px] p-1 rounded text-[#E8ECF1]/60 hover:text-[#E8ECF1]"
            onClick={onClose}
            aria-label="Close navigation menu"
          >
            <X size={20} />
          </button>
        </div>

        {/* Nav items */}
        <nav className="flex-1 overflow-y-auto py-4 px-3">
          {items.map((item) => {
            const Icon = iconMap[item.icon];
            const isActive = location.pathname === item.path;

            return (
              <Link
                key={item.path}
                to={item.path}
                onClick={onClose}
                onPointerEnter={() => prefetchRoute(item.path)}
                onFocus={() => prefetchRoute(item.path)}
                onTouchStart={() => prefetchRoute(item.path)}
                className={`
                  w-full flex items-center gap-3 px-3 py-2.5 min-h-[44px] mb-1 rounded-lg text-sm
                  transition-colors duration-150
                  ${
                    isActive
                      ? "bg-[#00895E] text-white font-medium"
                      : "text-[#E8ECF1]/70 hover:bg-[#1A3A5C]/30 hover:text-[#E8ECF1]"
                  }
                `}
              >
                {Icon && <Icon size={18} />}
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* User section */}
        <div className="border-t border-[#1A3A5C]/30 px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <p className="text-xs text-[#E8ECF1]/50 truncate mb-3">
            {user?.email ?? ""}
          </p>
          <button
            onClick={handleLogout}
            className="w-full min-h-[44px] flex items-center gap-2 text-sm text-[#E8ECF1]/60 hover:text-[#E8ECF1] transition-colors"
          >
            <LogOut size={16} />
            Logout
          </button>
        </div>
      </aside>
    </>
  );
}
