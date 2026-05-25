import { useEffect, useState } from "react";
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend
} from "recharts";
import {
  AlertTriangle,
  CheckCircle,
  Clock,
  ListTodo,
  TrendingUp,
  Search,
  ArrowRight,
  FolderOpen
} from "lucide-react";
import { motion } from "motion/react";
import { DashboardStats, Task } from "../types";

interface DashboardProps {
  token: string;
  onSelectProject: (projectId: string) => void;
  // Trigger a reload of active status from App
  triggerReload: number;
}

interface TaskWithProject extends Task {
  projectName: string;
}

export default function Dashboard({ token, onSelectProject, triggerReload }: DashboardProps) {
  const [stats, setStats] = useState<any>(null);
  const [tasks, setTasks] = useState<TaskWithProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  const fetchData = async () => {
    try {
      const authHeader = { Authorization: `Bearer ${token}` };

      // Fetch stats
      const statsResp = await fetch("/api/dashboard/stats", { headers: authHeader });
      const statsData = await statsResp.json();

      // Fetch all tasks
      const tasksResp = await fetch("/api/tasks", { headers: authHeader });
      const tasksData = await tasksResp.json();

      if (!statsResp.ok || !tasksResp.ok) {
        throw new Error(statsData.error || tasksData.error || "Failed to sync dashboard.");
      }

      setStats(statsData);
      setTasks(tasksData);
      setError(null);
    } catch (err: any) {
      setError(err.message || "Something went wrong loading dashboard details.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [token, triggerReload]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20" id="dashboard_loading">
        <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
        <p className="text-slate-500 font-medium text-sm mt-4 font-mono">Syncing dashboard data...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 text-red-600 rounded-xl p-5 my-6 text-center" id="dashboard_error_state">
        <AlertTriangle className="w-8 h-8 mx-auto mb-2" />
        <h3 className="font-bold">Sync Error</h3>
        <p className="text-sm mt-1">{error}</p>
        <button
          onClick={fetchData}
          className="mt-3 px-4 py-1.5 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded-lg transition-all"
        >
          Retry Sync
        </button>
      </div>
    );
  }

  // Calculate overdue list explicitly
  const todayStr = new Date().toISOString().split("T")[0];
  const overdueTasksList = tasks.filter(
    (t) => t.status !== "Completed" && t.dueDate && t.dueDate < todayStr
  );

  // Search tasks filtered
  const filteredTasksList = tasks.filter(
    (t) =>
      t.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.projectName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (t.assigneeName && t.assigneeName.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  // Prepare chart data for Recharts Pie
  const statusColors = {
    Todo: "#94a3b8", // Slate
    "In Progress": "#3b82f6", // Blue
    Review: "#f59e0b", // Orange/Amber
    Completed: "#10b981" // Emerald
  };

  const pieChartData = [
    { name: "Todo", value: stats?.todoTasks || 0, color: statusColors.Todo },
    { name: "In Progress", value: stats?.inProgressTasks || 0, color: statusColors["In Progress"] },
    { name: "Review", value: stats?.reviewTasks || 0, color: statusColors.Review },
    { name: "Completed", value: stats?.completedTasks || 0, color: statusColors.Completed }
  ].filter((item) => item.value > 0);

  // Bar Chart Data (Projects workload comparison)
  const projectStatsMap = new Map<string, { name: string; todo: number; inProgress: number; completed: number }>();
  tasks.forEach((task) => {
    if (!projectStatsMap.has(task.projectId)) {
      projectStatsMap.set(task.projectId, { name: task.projectName, todo: 0, inProgress: 0, completed: 0 });
    }
    const pStat = projectStatsMap.get(task.projectId)!;
    if (task.status === "Todo") pStat.todo += 1;
    else if (task.status === "In Progress" || task.status === "Review") pStat.inProgress += 1;
    else if (task.status === "Completed") pStat.completed += 1;
  });

  const barChartData = Array.from(projectStatsMap.values()).slice(0, 5);

  return (
    <div className="space-y-8 py-6" id="dashboard_view">
      {/* Overview Head & Stats */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">Workspace Insights</h2>
          <p className="text-slate-500 font-sans text-sm mt-1">
            Real-time tracking across <strong className="text-slate-700">{stats?.projectsCount || 0} active projects</strong>
          </p>
        </div>
        <div className="flex items-center gap-2 bg-white px-4 py-2 border border-slate-200 rounded-xl shadow-xs">
          <TrendingUp className="w-4 h-4 text-emerald-600" />
          <span className="text-slate-800 text-sm font-semibold">
            Overall Completion rate: <strong className="text-emerald-700">{stats?.progressPercent || 0}%</strong>
          </span>
        </div>
      </div>

      {/* KPI Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6" id="stats_cards_grid">
        {/* Total Tasks */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <div className="w-10 h-10 bg-slate-50 border border-slate-100 flex items-center justify-center rounded-lg text-slate-500">
              <ListTodo className="w-5 h-5" />
            </div>
            <span className="text-[10px] font-bold text-slate-500 bg-slate-50 border border-slate-100 px-2 py-0.5 rounded-full">Total</span>
          </div>
          <div>
            <div className="text-2xl font-bold text-slate-900">{stats?.totalTasks || 0}</div>
            <div className="text-sm text-slate-500 font-medium mt-0.5">Enrolled Tasks</div>
          </div>
        </div>

        {/* Completion Progress */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <div className="w-10 h-10 bg-emerald-50 border border-emerald-100 flex items-center justify-center rounded-lg text-emerald-600">
              <CheckCircle className="w-5 h-5" />
            </div>
            <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">{stats?.progressPercent || 0}% Done</span>
          </div>
          <div>
            <div className="text-2xl font-bold text-slate-900">{stats?.completedTasks || 0}</div>
            <div className="text-sm text-slate-500 font-medium mt-0.5">Completed</div>
          </div>
        </div>

        {/* In Progress */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <div className="w-10 h-10 bg-blue-50 border border-blue-100 flex items-center justify-center rounded-lg text-blue-600">
              <Clock className="w-5 h-5" />
            </div>
            <span className="text-[10px] font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full">Active</span>
          </div>
          <div>
            <div className="text-2xl font-bold text-slate-900">{(stats?.inProgressTasks || 0) + (stats?.reviewTasks || 0)}</div>
            <div className="text-sm text-slate-500 font-medium mt-0.5">In Progress</div>
          </div>
        </div>

        {/* Overdue Limit status */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <div className={`w-10 h-10 rounded-lg flex items-center justify-center border ${
              (stats?.overdueTasks || 0) > 0 
                ? "bg-red-50 border-red-150 text-red-600 animate-pulse" 
                : "bg-slate-50 border-slate-100 text-slate-500"
            }`}>
              <AlertTriangle className="w-5 h-5" />
            </div>
            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
              (stats?.overdueTasks || 0) > 0 ? "text-red-600 bg-red-50" : "text-slate-500 bg-slate-100"
            }`}>
              {(stats?.overdueTasks || 0) > 0 ? "Critical" : "Stable"}
            </span>
          </div>
          <div>
            <div className={`text-2xl font-bold ${
              (stats?.overdueTasks || 0) > 0 ? "text-red-700 font-extrabold" : "text-slate-900"
            }`}>{stats?.overdueTasks || 0}</div>
            <div className="text-sm text-slate-500 font-medium mt-0.5">Overdue Tasks</div>
          </div>
        </div>
      </div>

      {/* Overdue Task Actions Banner */}
      {overdueTasksList.length > 0 && (
        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-red-50/50 border border-red-200 rounded-xl p-6"
          id="overdue_alert_banner"
        >
          <div className="flex items-center gap-2 text-red-700 font-bold mb-3">
            <AlertTriangle className="w-5 h-5 flex-shrink-0" />
            <h3 className="text-sm font-bold">Overdue Warnings ({overdueTasksList.length} Tasks Require Attention)</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-red-100 text-[10px] font-bold text-red-700 uppercase tracking-wider">
                  <th className="pb-2">Task</th>
                  <th className="pb-2">Project</th>
                  <th className="pb-2">Assignee</th>
                  <th className="pb-2">Deadline</th>
                  <th className="pb-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-red-100/50 text-sm text-red-950 font-medium">
                {overdueTasksList.slice(0, 5).map((t) => (
                  <tr key={t.id} className="group">
                    <td className="py-2.5 font-bold">{t.title}</td>
                    <td className="py-2.5">{t.projectName}</td>
                    <td className="py-2.5 text-xs text-red-800 font-sans">
                      {t.assigneeName ? t.assigneeName : "Unassigned"}
                    </td>
                    <td className="py-2.5 text-xs font-mono text-red-600">{t.dueDate}</td>
                    <td className="py-2.5 text-right">
                      <button
                        onClick={() => onSelectProject(t.projectId)}
                        className="inline-flex items-center gap-1 py-1 px-2.5 bg-red-100 hover:bg-red-600 hover:text-white text-red-700 rounded-md text-xs font-bold transition-all cursor-pointer"
                      >
                        <span>Fix</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </motion.div>
      )}

      {/* Visual Charts Layout - Recharts Rendering */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-8" id="visual_charts_row">
        {/* Pies Breakdown Card */}
        <div className="lg:col-span-2 bg-white border border-slate-200 p-6 rounded-xl shadow-sm flex flex-col justify-between" id="pie_chart_card">
          <div>
            <h3 className="text-sm font-bold text-slate-800">Task Workflows</h3>
            <p className="text-slate-400 text-xs font-medium font-sans mt-0.5">Status proportions across your workspace</p>
          </div>

          <div className="h-48 md:h-56 my-4 flex items-center justify-center">
            {pieChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieChartData}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={75}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {pieChartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value) => [`${value} tasks`, 'Count']} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-slate-400 text-xs text-center font-sans font-medium">No tasks found. Begin by creating a project and tasks!</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs font-sans">
            <div className="flex items-center gap-1.5 p-1 px-1.5 bg-slate-50 border border-slate-200 rounded-lg">
              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: statusColors.Todo }} />
              <span className="text-slate-500 font-semibold">Todo: {stats?.todoTasks || 0}</span>
            </div>
            <div className="flex items-center gap-1.5 p-1 px-1.5 bg-slate-50 border border-slate-200 rounded-lg">
              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: statusColors["In Progress"] }} />
              <span className="text-slate-500 font-semibold">Working: {stats?.inProgressTasks || 0}</span>
            </div>
            <div className="flex items-center gap-1.5 p-1 px-1.5 bg-slate-50 border border-slate-200 rounded-lg">
              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: statusColors.Review }} />
              <span className="text-slate-500 font-semibold">Review: {stats?.reviewTasks || 0}</span>
            </div>
            <div className="flex items-center gap-1.5 p-1 px-1.5 bg-slate-50 border border-slate-200 rounded-lg">
              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: statusColors.Completed }} />
              <span className="text-slate-500 font-semibold font-mono">Done: {stats?.completedTasks || 0}</span>
            </div>
          </div>
        </div>

        {/* Project Comparison Bar Chart */}
        <div className="lg:col-span-3 bg-white border border-slate-200 p-6 rounded-xl shadow-sm flex flex-col justify-between" id="bar_chart_card">
          <div>
            <h3 className="text-sm font-bold text-slate-800">Project Performance</h3>
            <p className="text-slate-400 text-xs font-medium font-sans mt-0.5">Top project volume vs stage breakdown</p>
          </div>

          <div className="h-56 md:h-64 my-4">
            {barChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={barChartData} margin={{ left: -20, bottom: 5 }}>
                  <XAxis dataKey="name" tick={{ fill: "#64748b", fontSize: 10, fontWeight: 500 }} />
                  <YAxis tick={{ fill: "#64748b", fontSize: 10 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11, fontWeight: 500 }} />
                  <Bar dataKey="todo" name="Todo" stackId="a" fill="#cbd5e1" />
                  <Bar dataKey="inProgress" name="Active" stackId="a" fill="#3b82f6" />
                  <Bar dataKey="completed" name="Done" stackId="a" fill="#10b981" />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center">
                <p className="text-slate-400 text-xs font-sans font-medium text-center">No active project workloads to display.</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Global Task Search and Progress Table */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden" id="global_listing_card">
        <div className="px-6 py-4 border-b border-slate-100 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-slate-50/50">
          <div>
            <h3 className="text-sm font-bold text-slate-800">Task Hub</h3>
            <p className="text-slate-400 text-xs font-medium font-sans mt-0.5">Search or look up tasks and deadlines across team directories</p>
          </div>

          <div className="relative w-full sm:w-72">
            <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
              <Search className="w-4 h-4" />
            </span>
            <input
              type="text"
              placeholder="Filter by title, member, or project..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-md text-slate-900 placeholder-slate-400 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
            />
          </div>
        </div>

        {filteredTasksList.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left font-sans text-sm border-collapse">
              <thead>
                <tr className="text-[10px] font-bold text-slate-400 uppercase tracking-widest bg-white border-b border-slate-100">
                  <th className="px-6 py-4 font-bold">Task Name</th>
                  <th className="px-6 py-4 font-bold">Project</th>
                  <th className="px-6 py-4 font-bold">Assignee</th>
                  <th className="px-6 py-4 font-bold">Workflow Stage</th>
                  <th className="px-6 py-4 font-bold">Target Date</th>
                  <th className="px-6 py-4 font-bold text-right">View Workspace</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {filteredTasksList.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="text-sm font-semibold text-slate-800">{t.title}</div>
                      <div className="text-xs text-slate-400 truncate max-w-xs">{t.description || "No description provided"}</div>
                    </td>
                    <td className="px-6 py-4 text-xs font-semibold text-slate-500">
                      <span className="inline-flex items-center gap-1.5">
                        <FolderOpen className="w-3.5 h-3.5 text-blue-450" />
                        {t.projectName}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-xs font-medium w-48">
                      {t.assigneeName ? (
                        <div className="flex items-center gap-2">
                          <span className="w-6 h-6 bg-slate-100 text-slate-700 rounded-full flex items-center justify-center font-bold text-[10px] border border-slate-200">
                            {t.assigneeName.charAt(0).toUpperCase()}
                          </span>
                          <span className="font-semibold text-slate-700">{t.assigneeName}</span>
                        </div>
                      ) : (
                        <span className="text-slate-400 italic">Unassigned</span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-xs">
                      <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                        t.status === "Completed"
                          ? "bg-emerald-50 text-emerald-600 border border-emerald-100"
                          : t.status === "In Progress"
                          ? "bg-blue-50 text-blue-600 border border-blue-100"
                          : t.status === "Review"
                          ? "bg-amber-50 text-amber-600 border border-amber-100"
                          : "bg-slate-100 text-slate-500 border border-slate-200"
                      }`}>
                        {t.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-xs font-mono text-slate-500">
                      {t.dueDate ? (
                        <span className={t.status !== "Completed" && t.dueDate < todayStr ? "text-red-500 font-bold" : ""}>
                          {t.dueDate}
                        </span>
                      ) : (
                        <span className="text-slate-300">-</span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button
                        onClick={() => onSelectProject(t.projectId)}
                        className="py-1 px-3 bg-blue-55 hover:bg-blue-600 hover:text-white text-blue-600 text-xs font-bold rounded-md transition-all inline-flex items-center gap-1 cursor-pointer"
                      >
                        <span>Open</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="py-8 text-center text-slate-400 text-xs font-medium font-sans">
            No tasks match your filter.
          </div>
        )}
      </div>
    </div>
  );
}
