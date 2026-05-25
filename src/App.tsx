import { useState, useEffect } from "react";
import AuthScreen from "./components/AuthScreen";
import Navbar from "./components/Navbar";
import Dashboard from "./components/Dashboard";
import ProjectList from "./components/ProjectList";
import ProjectDetails from "./components/ProjectDetails";

export default function App() {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<"dashboard" | "projects">("dashboard");
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [triggerReload, setTriggerReload] = useState(0);
  const [appInitializing, setAppInitializing] = useState(true);

  // Authenticate user automatically on browser refresh
  useEffect(() => {
    const savedToken = localStorage.getItem("workspace_token");
    if (!savedToken) {
      setAppInitializing(false);
      return;
    }

    const verifySession = async () => {
      try {
        const resp = await fetch("/api/auth/me", {
          headers: { Authorization: `Bearer ${savedToken}` }
        });
        const data = await resp.json();
        if (resp.ok && data.user) {
          setToken(savedToken);
          setUser(data.user);
        } else {
          // Token expired or invalid
          localStorage.removeItem("workspace_token");
        }
      } catch (err) {
        console.error("Session verification failed", err);
      } finally {
        setAppInitializing(false);
      }
    };

    verifySession();
  }, []);

  const handleAuthSuccess = (newToken: string, loggedUser: any) => {
    localStorage.setItem("workspace_token", newToken);
    setToken(newToken);
    setUser(loggedUser);
    setActiveTab("dashboard");
  };

  const handleLogout = () => {
    localStorage.removeItem("workspace_token");
    setToken(null);
    setUser(null);
    setSelectedProjectId(null);
  };

  const handleSelectProjectFromDashboard = (projectId: string) => {
    setSelectedProjectId(projectId);
    setActiveTab("projects");
  };

  const handleRefreshDashboard = () => {
    setTriggerReload((prev) => prev + 1);
  };

  if (appInitializing) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center" id="session_initializing_screen">
        <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
        <p className="text-slate-500 font-medium text-sm mt-4 font-mono">Initializing Workspace Sessions...</p>
      </div>
    );
  }

  if (!token || !user) {
    return <AuthScreen onAuthSuccess={handleAuthSuccess} />;
  }

  return (
    <div className="min-h-screen bg-slate-50/60 flex flex-col font-sans" id="workspace_root_view">
      {/* Dynamic Header */}
      <Navbar
        user={user}
        activeTab={activeTab}
        onChangeTab={(tab) => {
          setActiveTab(tab);
          setSelectedProjectId(null); // Clear selected project when changing tabs
        }}
        onLogout={handleLogout}
      />

      {/* Main Core viewport */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-6" id="workspace_viewport">
        {selectedProjectId ? (
          <ProjectDetails
            token={token}
            projectId={selectedProjectId}
            currentUser={user}
            onBack={() => setSelectedProjectId(null)}
            onRefreshDashboard={handleRefreshDashboard}
          />
        ) : activeTab === "dashboard" ? (
          <Dashboard
            token={token}
            onSelectProject={handleSelectProjectFromDashboard}
            triggerReload={triggerReload}
          />
        ) : (
          <ProjectList
            token={token}
            userRole={user.role}
            onSelectProject={setSelectedProjectId}
            triggerReload={triggerReload}
          />
        )}
      </main>
    </div>
  );
}
