import React from 'react';
import { Menu, LogOut } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

interface HeaderProps {
  onMenuClick: () => void;
  pageTitle: string;
}

export const Header: React.FC<HeaderProps> = ({ onMenuClick, pageTitle }) => {
  const { user, logout } = useAuth();

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between h-16 px-4 md:px-6 bg-[#FAF7F2]/95 backdrop-blur-md border-b border-[#E6DDD0]">
      <div className="flex items-center gap-3">
        <button
          onClick={onMenuClick}
          className="p-2 rounded-xl text-stone-700 hover:text-[#3E2723] hover:bg-[#F5EFE6] lg:hidden"
          aria-label="Open navigation menu"
        >
          <Menu size={20} />
        </button>
        <div>
          <h1 className="text-lg font-bold text-[#2C1A12] leading-tight">{pageTitle}</h1>
          <p className="text-[11px] text-stone-500 hidden sm:block">
            Scooz Internal Management System
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 md:gap-3">
        {/* Logged-in Account Badge */}
        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#E6DDD0] text-xs font-semibold text-stone-700">
          <span className="w-2 h-2 rounded-full bg-teal-600" />
          <span className="text-stone-500 hidden sm:inline">Signed in:</span>
          <span className="font-bold text-[#3E2723]">{user?.name || 'Admin'}</span>
        </div>

        <button
          onClick={logout}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#E6DDD0] bg-white text-xs font-semibold text-stone-700 hover:text-[#9A3412] hover:border-[#D6C7B2] hover:bg-[#F5EFE6] transition-colors"
        >
          <LogOut size={14} />
          <span className="hidden sm:inline">Sign Out</span>
        </button>
      </div>
    </header>
  );
};
