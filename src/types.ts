/**
 * Core type definitions for Team Task Manager
 */

export type UserRole = 'Admin' | 'Member';
export type TaskStatus = 'Todo' | 'In Progress' | 'Review' | 'Completed';

export interface User {
  id: string;
  email: string;
  displayName: string;
  role: UserRole; // Default global role (Admin allows project creation)
  photoURL?: string;
  createdAt: string;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  ownerId: string;
  ownerEmail: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectMember {
  id: string; // matches User.id
  projectId: string;
  email: string;
  displayName: string;
  role: UserRole; // Project-level role (Admin can add members & manage tasks, Member can only track)
  addedAt: string;
}

export interface Task {
  id: string;
  projectId: string;
  title: string;
  description: string;
  status: TaskStatus;
  assigneeId: string | null;
  assigneeEmail: string | null;
  assigneeName: string | null;
  dueDate: string | null; // YYYY-MM-DD
  creatorId: string;
  createdAt: string;
  updatedAt: string;
}

export interface DashboardStats {
  totalTasks: number;
  completedTasks: number;
  inProgressTasks: number;
  todoTasks: number;
  reviewTasks: number;
  overdueTasks: number;
  progressPercent: number;
}
