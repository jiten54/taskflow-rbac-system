import React, { useState } from "react";
import { Lock, Mail, User, Shield, ArrowRight } from "lucide-react";
import { motion } from "motion/react";

interface AuthScreenProps {
  onAuthSuccess: (token: string, user: { id: string; email: string; displayName: string; role: "Admin" | "Member" }) => void;
}

export default function AuthScreen({ onAuthSuccess }: AuthScreenProps) {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [role, setRole] = useState<"Admin" | "Member">("Member");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Form submit handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const url = isLogin ? "/api/auth/login" : "/api/auth/register";
    const body = isLogin ? { email, password } : { email, password, displayName, role };

    try {
      const resp = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const data = await resp.json();

      if (!resp.ok) {
        throw new Error(data.error || "Authentication failed. Clear and retry.");
      }

      onAuthSuccess(data.token, data.user);
    } catch (err: any) {
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4 py-12" id="auth_container">
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="w-full max-w-md bg-white rounded-xl shadow-sm border border-slate-200 p-8"
        id="auth_card"
      >
        <div className="text-center mb-8">
          <div className="relative w-10 h-10 bg-blue-600 rounded-sm rotate-45 flex items-center justify-center mx-auto mb-6 shadow-sm">
            <div className="w-3.5 h-3.5 bg-white -rotate-45"></div>
          </div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">
            {isLogin ? "Welcome back" : "Create team workspace"}
          </h2>
          <p className="text-slate-500 text-xs mt-1.5 font-sans">
            {isLogin ? "Sign in to track projects and tasks" : "Get started with role-based team management"}
          </p>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-600 rounded-md p-3 text-xs mb-6 font-medium animate-pulse" id="auth_error">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5" id="auth_form">
          {!isLogin && (
            <div>
              <label className="block text-[10px] font-bold text-slate-500 tracking-wider uppercase mb-1.5">Full Name</label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                  <User className="w-4 h-4" />
                </span>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Alex Mercer"
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-md text-slate-900 placeholder-slate-450 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white transition-all"
                  id="reg_name_input"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-[10px] font-bold text-slate-500 tracking-wider uppercase mb-1.5">Email Address</label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                <Mail className="w-4 h-4" />
              </span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="alex@company.com"
                className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-md text-slate-900 placeholder-slate-450 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white transition-all"
                id="auth_email_input"
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-500 tracking-wider uppercase mb-1.5">Password</label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                <Lock className="w-4 h-4" />
              </span>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-md text-slate-900 placeholder-slate-450 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white transition-all"
                id="auth_password_input"
              />
            </div>
          </div>

          {!isLogin && (
            <div>
              <label className="block text-[10px] font-bold text-slate-500 tracking-wider uppercase mb-1.5">Select Your Global Role</label>
              <div className="grid grid-cols-2 gap-3" id="role_selection_container">
                <button
                  type="button"
                  onClick={() => setRole("Member")}
                  className={`flex items-center justify-center gap-2 p-2.5 rounded-md border text-xs font-semibold transition-all cursor-pointer ${
                    role === "Member"
                      ? "border-blue-600 bg-blue-50/70 text-blue-700"
                      : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100/50"
                  }`}
                  id="role_member_btn"
                >
                  <User className="w-4 h-4" />
                  <span>Member</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRole("Admin")}
                  className={`flex items-center justify-center gap-2 p-2.5 rounded-md border text-xs font-semibold transition-all cursor-pointer ${
                    role === "Admin"
                      ? "border-blue-600 bg-blue-50/70 text-blue-700"
                      : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100/50"
                  }`}
                  id="role_admin_btn"
                >
                  <Shield className="w-4 h-4" />
                  <span>Admin</span>
                </button>
              </div>
              <p className="text-slate-400 text-[10px] mt-2 leading-relaxed italic">
                * <strong>Admin</strong> provides creation access. <strong>Member</strong> provides standard team workspace access.
              </p>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-md font-bold text-xs flex items-center justify-center gap-2 shadow-sm focus:outline-none disabled:opacity-50 transition-all cursor-pointer"
            id="auth_submit_btn"
          >
            <span>{loading ? "Establishing connection..." : isLogin ? "Sign In" : "Register Workspace"}</span>
            {!loading && <ArrowRight className="w-4 h-4" />}
          </button>
        </form>

        <div className="mt-6 pt-6 border-t border-slate-150 text-center">
          <button
            onClick={() => {
              setIsLogin(!isLogin);
              setError(null);
            }}
            className="text-blue-600 hover:text-blue-700 text-xs font-semibold hover:underline"
            id="auth_toggle_btn"
          >
            {isLogin ? "New to Workspace? Register here" : "Already have an account? Sign In"}
          </button>
        </div>
      </motion.div>
    </div>
  );
}
