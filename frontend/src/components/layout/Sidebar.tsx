import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  IndianRupee,
  Wallet,
  Package,
  FileSpreadsheet,
  Briefcase,
  ChevronLeft,
  ChevronRight,
  LogOut,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

interface SidebarProps {
  isCollapsed: boolean;
  setIsCollapsed: (collapsed: boolean) => void;
  isMobileOpen: boolean;
  setIsMobileOpen: (open: boolean) => void;
}

const NAV_ITEMS = [
  { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
  { name: 'Leads', path: '/leads', icon: Users },
  { name: 'Accounts', path: '/accounts', icon: IndianRupee },
  { name: 'Raw Materials', path: '/materials', icon: Package },
  { name: 'Labour & Team', path: '/team', icon: Wallet },
  { name: 'Data Export', path: '/export', icon: FileSpreadsheet },
];

export const Sidebar: React.FC<SidebarProps> = ({
  isCollapsed,
  setIsCollapsed,
  isMobileOpen,
  setIsMobileOpen,
}) => {
  const { user, activeAdmin, logout } = useAuth();

  return (
    <>
      {isMobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-stone-950/50 backdrop-blur-sm lg:hidden"
          onClick={() => setIsMobileOpen(false)}
        />
      )}

      <aside
        className={`fixed top-0 bottom-0 left-0 z-40 flex flex-col bg-[#2C1A12] text-[#FAF7F2] transition-all duration-300 border-r border-[#4A2F23] ${
          isCollapsed ? 'w-20' : 'w-64'
        } ${isMobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        {/* Brand Header */}
        <div className="flex items-center justify-between h-16 px-4 border-b border-[#4A2F23]">
          <div className="flex items-center gap-3 overflow-hidden">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#8D5B4C] to-[#D97706] flex items-center justify-center shrink-0 shadow-lg shadow-[#1A0E09]/50">
              <Briefcase className="text-white" size={20} />
            </div>
            {!isCollapsed && (
              <div className="truncate">
                <span className="font-extrabold text-lg tracking-tight bg-gradient-to-r from-[#FAF7F2] via-[#F5E6D3] to-[#FCD34D] bg-clip-text text-transparent">
                  Scooz
                </span>
                <span className="block text-[10px] uppercase font-bold tracking-widest text-[#D6B89C]">
                  Operations Suite
                </span>
              </div>
            )}
          </div>

          <button
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="hidden lg:flex p-1.5 rounded-lg text-[#D6B89C]/80 hover:text-white hover:bg-[#3E2723] transition-colors"
            title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {isCollapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
          </button>
        </div>

        {/* Active Admin Card */}
        {!isCollapsed && (
          <div className="mx-3 my-3 p-3 rounded-xl bg-[#3E2723] border border-[#5D4037]">
            <p className="text-xs font-semibold text-[#F5EFE6] truncate">
              Scooz Internal Ops
            </p>
            <div className="flex items-center justify-between gap-1.5 mt-1">
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                <span className="text-[11px] font-bold text-[#E6D5C3] uppercase tracking-wider">
                  ADMIN: {activeAdmin}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Navigation Items */}
        <nav className="flex-1 px-3 py-2 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={() => setIsMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-gradient-to-r from-[#795548] to-[#8D5B4C] text-white shadow-md shadow-[#1A0E09]/40'
                      : 'text-[#E6D5C3]/80 hover:text-white hover:bg-[#3E2723]'
                  } ${isCollapsed ? 'justify-center px-2' : ''}`
                }
                title={isCollapsed ? item.name : undefined}
              >
                <Icon size={19} className="shrink-0" />
                {!isCollapsed && <span className="truncate">{item.name}</span>}
              </NavLink>
            );
          })}
        </nav>

        {/* User Footer */}
        <div className="p-3 border-t border-[#4A2F23] bg-[#22130D]">
          <div className={`flex items-center gap-3 ${isCollapsed ? 'justify-center' : ''}`}>
            <div className="w-9 h-9 rounded-full bg-[#5D4037] text-[#F5EFE6] font-bold flex items-center justify-center shrink-0 border border-[#8D5B4C] text-sm">
              {user?.name ? user.name[0].toUpperCase() : 'A'}
            </div>
            {!isCollapsed && (
              <div className="flex-1 truncate">
                <p className="text-xs font-semibold text-white truncate">{user?.name}</p>
                <p className="text-[11px] text-[#D6B89C]/75 truncate">{user?.email}</p>
              </div>
            )}
            <button
              onClick={logout}
              className="p-1.5 rounded-lg text-[#D6B89C]/75 hover:text-amber-300 hover:bg-[#3E2723] transition-colors"
              title="Sign out"
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
};
