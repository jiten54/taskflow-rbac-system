import React, { useState, useEffect } from "react";
import { FolderKanban, Plus, Clock, Users, ArrowRight, BookOpen, AlertCircle, ShieldAlert } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { Project } from "../types";

interface ProjectListProps {
  token: string;
  userRole: "Admin" | "Member";
  onSelectProject: (projectId: string) => void;
  triggerReload: number;
}

export default function ProjectList({ token, userRole, onSelectProject, triggerReload }: ProjectListProps) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Project Creation Inputs
  const [isCreating, setIsCreating] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [createError, setCreateError] = useState<string | null>(null);
  const [createLoading, setCreateLoading] = useState(false);

  const fetchProjects = async () => {
    try {
      const resp = await fetch("/api/projects", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || "Failed to load project directories.");
      }
      setProjects(data);
      setError(null);
    } catch (err: any) {
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProjects();
  }, [token, triggerReload]);

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    setCreateLoading(true);

    if (userRole !== "Admin") {
      setCreateError("Role restriction enforced. Only Workspace Administrators can initialize projects.");
      setCreateLoading(false);
      return;
    }

    try {
      const resp = await fetch("/api/projects", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ name, description }),
      });

      const data = await resp.json();

      if (!resp.ok) {
        throw new Error(data.error || "Failed to create project");
      }

      // Success
      setName("");
      setDescription("");
      setIsCreating(false);
      fetchProjects();
    } catch (err: any) {
      setCreateError(err.message || "An error occurred.");
    } finally {
      setCreateLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20" id="projects_loading">
        <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
        <p className="text-slate-500 font-medium text-sm mt-4 font-mono">Syncing team projects...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 py-6" id="project_list_view">
      {/* View Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-100 pb-5">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">Team Portfolios</h2>
          <p className="text-slate-500 text-sm font-sans mt-0.5">Manage group objectives, track workflows, and coordinate assignees</p>
        </div>

        {userRole === "Admin" ? (
          <button
            onClick={() => setIsCreating(!isCreating)}
            className="flex items-center gap-2 p-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm rounded-xl shadow-md hover:shadow-lg transition-all cursor-pointer"
            id="toggle_create_project_btn"
          >
            <Plus className="w-4 h-4" />
            <span>New Project</span>
          </button>
        ) : (
          <div className="flex items-center gap-2 bg-slate-100 border border-slate-200 text-slate-500 text-xs px-3.5 py-2 rounded-xl">
            <ShieldAlert className="w-4 h-4 text-slate-400" />
            <span>Workspace Member: Project creation disabled</span>
          </div>
        )}
      </div>

      {/* Creation Modal / Form */}
      <AnimatePresence>
        {isCreating && userRole === "Admin" && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm overflow-hidden"
            id="create_project_form_container"
          >
            <h3 className="text-md font-bold text-slate-900 mb-4 flex items-center gap-2">
              <FolderKanban className="w-5 h-5 text-blue-500" />
              <span>Initialize Project Context</span>
            </h3>

            {createError && (
              <div className="bg-red-50 border border-red-200 text-red-600 rounded-xl p-3 text-xs mb-4 font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{createError}</span>
              </div>
            )}

            <form onSubmit={handleCreateProject} className="space-y-4" id="create_project_form">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-1">
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wide mb-1.5">Project Acronym / Name</label>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Phoenix Launch"
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white transition-all font-bold"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wide mb-1.5">Objective Goals & Description</label>
                  <input
                    type="text"
                    required
                    maxLength={500}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="e.g. Phase 2 launch pipeline, syncing with front-office dependencies, marketing calendars, and deployment logs."
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white transition-all"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsCreating(false);
                    setCreateError(null);
                  }}
                  className="px-4 py-2 text-slate-500 hover:text-slate-800 text-xs font-bold transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createLoading}
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg shadow-sm hover:shadow transition-all disabled:opacity-50 cursor-pointer"
                >
                  {createLoading ? "Creating Context..." : "Deploy Portfolio"}
                </button>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Projects Grid Display */}
      {projects.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6" id="projects_grid">
          {projects.map((p) => (
            <motion.div
              whileHover={{ y: -4 }}
              key={p.id}
              className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm flex flex-col justify-between hover:border-blue-500 transition-all cursor-pointer"
              onClick={() => onSelectProject(p.id)}
            >
              <div>
                <div className="flex items-center justify-between mb-4">
                  <span className="w-10 h-10 bg-blue-50 border border-blue-100/50 text-blue-600 rounded-lg flex items-center justify-center font-bold">
                    <FolderKanban className="w-5 h-5" />
                  </span>
                  <span className="text-[10px] font-mono text-slate-450 font-bold bg-slate-50 px-2 py-0.5 border border-slate-100 rounded">
                    ID: {p.id.substring(0, 8)}
                  </span>
                </div>

                <h3 className="text-sm font-bold text-slate-850 tracking-tight mb-2 hover:text-blue-600 transition-colors">
                  {p.name}
                </h3>
                <p className="text-slate-500 text-xs leading-relaxed font-sans line-clamp-3 mb-6">
                  {p.description || "No specific guidelines provided for this project directory."}
                </p>
              </div>

              <div className="border-t border-slate-100 pt-4 flex items-center justify-between text-xs text-slate-400">
                <div className="flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-slate-350" />
                  <span className="font-semibold text-slate-500">{p.memberIds.length} members</span>
                </div>
                <div className="flex items-center gap-1 font-mono text-[10px]">
                  <Clock className="w-3.5 h-3.5 text-slate-350" />
                  <span>{new Date(p.createdAt).toLocaleDateString()}</span>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      ) : (
        <div className="bg-white border border-slate-250 rounded-xl p-12 text-center" id="empty_projects_screen">
          <FolderKanban className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="font-bold text-slate-900 text-sm">No project workspace active</h3>
          <p className="text-slate-400 text-xs mt-1 max-w-sm mx-auto">
            {userRole === "Admin"
              ? "Get started by generating your first team project using the button in the upper right."
              : "Ask an administrator to register a project and invite your email address."}
          </p>
          {userRole === "Admin" && (
            <button
              onClick={() => setIsCreating(true)}
              className="mt-4 inline-flex items-center gap-1.5 py-2 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-md text-xs font-bold shadow-sm cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Initialize First Project</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
