import { Shield, User, LogOut, LayoutDashboard, FolderKanban } from "lucide-react";

interface NavbarProps {
  user: { id: string; email: string; displayName: string; role: "Admin" | "Member" };
  activeTab: "dashboard" | "projects";
  onChangeTab: (tab: "dashboard" | "projects") => void;
  onLogout: () => void;
}

export default function Navbar({ user, activeTab, onChangeTab, onLogout }: NavbarProps) {
  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-50 px-6 py-4" id="app_header">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        {/* Brand Logo & Slogan */}
        <div className="flex items-center gap-4">
          <div className="relative w-8 h-8 bg-blue-600 rounded-sm rotate-45 flex items-center justify-center shadow-sm">
            <div className="w-2.5 h-2.5 bg-white -rotate-45"></div>
          </div>
          <div>
            <h1 className="text-md font-extrabold text-slate-900 tracking-tight leading-none">TeamTask</h1>
            <span className="text-slate-400 text-[9px] font-bold uppercase tracking-wider mt-1 block">Full-Stack Workspace</span>
          </div>
        </div>

        {/* Tab Selection Navigation */}
        <nav className="flex items-center gap-1 bg-slate-100 p-1.5 rounded-xl border border-slate-200/50 self-start md:self-center">
          <button
            onClick={() => onChangeTab("dashboard")}
            className={`flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg transition-all ${
              activeTab === "dashboard"
                ? "bg-white text-blue-600 shadow-sm"
                : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
            }`}
            id="nav_dashboard_tab"
          >
            <LayoutDashboard className="w-4 h-4" />
            <span>Dashboard</span>
          </button>
          <button
            onClick={() => onChangeTab("projects")}
            className={`flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg transition-all ${
              activeTab === "projects"
                ? "bg-white text-blue-600 shadow-sm"
                : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
            }`}
            id="nav_projects_tab"
          >
            <FolderKanban className="w-4 h-4" />
            <span>Projects</span>
          </button>
        </nav>

        {/* Profile Card & Session Termination */}
        <div className="flex items-center justify-between md:justify-end gap-4 border-t md:border-t-0 pt-3 md:pt-0 border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 bg-slate-100 rounded-full flex items-center justify-center text-slate-700 font-bold border border-slate-200">
              {user.displayName.charAt(0).toUpperCase()}
            </div>
            <div className="text-left">
              <div className="flex items-center gap-1.5 leading-none">
                <span className="text-sm font-bold text-slate-900">{user.displayName}</span>
                <span
                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-bold rounded-md uppercase tracking-wider ${
                    user.role === "Admin"
                      ? "bg-purple-100 text-purple-700 border border-purple-200"
                      : "bg-blue-100 text-blue-700 border border-blue-200"
                  }`}
                  id="user_role_tag"
                >
                  {user.role === "Admin" ? <Shield className="w-2.5 h-2.5" /> : <User className="w-2.5 h-2.5" />}
                  {user.role}
                </span>
              </div>
              <span className="text-slate-500 text-xs font-sans tracking-wide">{user.email}</span>
            </div>
          </div>

          <button
            onClick={onLogout}
            className="flex items-center justify-center gap-1.5 px-3 py-2 text-slate-600 hover:text-red-700 hover:bg-red-50 hover:border-red-100 text-sm font-semibold rounded-lg border border-slate-200 transition-all cursor-pointer"
            id="logout_btn"
            title="Sign Out"
          >
            <LogOut className="w-4 h-4" />
            <span className="hidden sm:inline">Sign Out</span>
          </button>
        </div>
      </div>
    </header>
  );
}
