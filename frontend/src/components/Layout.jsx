import { Link, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ShieldCheck, LayoutDashboard, Vote, FileText, Activity, LogOut } from "lucide-react";

export default function Layout({ children, user, onLogout, active }) {
  const location = useLocation();

  const navItems = [
    { name: "Dashboard", path: "/", icon: LayoutDashboard, key: "dashboard" },
    { name: "Elections", path: "/elections", icon: Vote, key: "elections" },
    { name: "Issues", path: "/issues", icon: FileText, key: "issues" },
    { name: "Audit Log", path: "/audit", icon: Activity, key: "audit" },
  ];

  return (
    <div className="min-h-screen" style={{background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)'}}>
      {/* Header */}
      <header className="bg-slate-800/50 backdrop-blur-md border-b border-slate-700 sticky top-0 z-50">
        <div className="container mx-auto px-4 py-4">
          <div className="flex justify-between items-center">
            <Link to="/" className="flex items-center gap-3">
              <div className="w-10 h-10 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-xl flex items-center justify-center">
                <ShieldCheck className="w-6 h-6 text-white" />
              </div>
              <span className="text-2xl font-bold text-white" style={{fontFamily: 'Space Grotesk'}}>CivicTrust</span>
            </Link>

            <nav className="hidden md:flex items-center gap-2">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = active === item.key;
                return (
                  <Link key={item.path} to={item.path}>
                    <Button
                      variant={isActive ? "default" : "ghost"}
                      className={isActive 
                        ? "bg-emerald-600 hover:bg-emerald-700 text-white" 
                        : "text-slate-300 hover:text-white hover:bg-slate-700/50"
                      }
                      data-testid={`nav-${item.key}`}
                    >
                      <Icon className="w-4 h-4 mr-2" />
                      {item.name}
                    </Button>
                  </Link>
                );
              })}
            </nav>

            <div className="flex items-center gap-3">
              <div className="text-right hidden sm:block">
                <p className="text-sm text-white font-medium">{user.username}</p>
                <p className="text-xs text-slate-400 capitalize">{user.role}</p>
              </div>
              <Button
                variant="outline"
                onClick={onLogout}
                className="bg-slate-700/50 border-slate-600 text-slate-300 hover:bg-red-900/30 hover:text-red-400 hover:border-red-800"
                data-testid="logout-btn"
              >
                <LogOut className="w-4 h-4 sm:mr-2" />
                <span className="hidden sm:inline">Logout</span>
              </Button>
            </div>
          </div>

          {/* Mobile Navigation */}
          <nav className="md:hidden flex gap-2 mt-4 overflow-x-auto">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = active === item.key;
              return (
                <Link key={item.path} to={item.path}>
                  <Button
                    variant={isActive ? "default" : "ghost"}
                    size="sm"
                    className={isActive 
                      ? "bg-emerald-600 hover:bg-emerald-700 text-white" 
                      : "text-slate-300 hover:text-white hover:bg-slate-700/50"
                    }
                  >
                    <Icon className="w-4 h-4 mr-2" />
                    {item.name}
                  </Button>
                </Link>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8">
        {children}
      </main>

      {/* Footer */}
      <footer className="bg-slate-800/30 border-t border-slate-700 mt-12">
        <div className="container mx-auto px-4 py-6">
          <div className="text-center text-slate-400 text-sm">
            <p>© 2025 CivicTrust. Transparent governance platform.</p>
            <p className="mt-1">Building trust through transparency and accountability.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}