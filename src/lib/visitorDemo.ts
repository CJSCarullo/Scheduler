import { DEFAULT_SETTINGS } from './firestoreService';
import { addDaysToDateKey, toLocalDateKey } from './timeFormat';
import type {
  ActiveTimer,
  Person,
  Project,
  Task,
  TimeEntry,
  UserSettings,
} from '../types/workspace';

export interface VisitorWorkspaceData {
  projects: Project[];
  people: Person[];
  tasks: Task[];
  timeEntries: TimeEntry[];
  activeTimer: ActiveTimer | null;
  settings: UserSettings;
}

export function createVisitorSeedState(): VisitorWorkspaceData {
  const today = toLocalDateKey(new Date());
  const tomorrow = addDaysToDateKey(today, 1);
  const now = Date.now();

  const projects: Project[] = [
    {
      id: 'vis_proj_1',
      ownerId: 'visitor',
      name: 'Product Launch',
      color: '#2563EB',
      client: 'Internal',
      billable: false,
      hourlyRate: 0,
      archived: false,
    },
    {
      id: 'vis_proj_2',
      ownerId: 'visitor',
      name: 'Client Advisory',
      color: '#0D9488',
      client: 'Northwind Co.',
      billable: true,
      hourlyRate: 120,
      archived: false,
    },
  ];

  const people: Person[] = [
    {
      id: 'vis_person_1',
      ownerId: 'visitor',
      name: 'Alex Rivera',
      email: 'alex.rivera@example.com',
      role: 'Product Lead',
      color: '#2563EB',
    },
    {
      id: 'vis_person_2',
      ownerId: 'visitor',
      name: 'Kenji Takahashi',
      email: 'kenji@example.com',
      role: 'Design Systems',
      color: '#0D9488',
    },
  ];

  const tasks: Task[] = [
    {
      id: 'vis_task_1',
      ownerId: 'visitor',
      title: 'Finalize Q4 sprint roadmap and deliverables',
      notes: 'Review priority milestones with engineering before afternoon sync.',
      status: 'in_progress',
      priority: 'high',
      projectId: 'vis_proj_1',
      assigneeId: 'vis_person_1',
      dueDate: today,
      estimatedMinutes: 90,
      totalTrackedSeconds: 2700,
    },
    {
      id: 'vis_task_2',
      ownerId: 'visitor',
      title: 'Prepare Northwind architecture review deck',
      notes: 'Include capacity benchmarks and cost projection slides.',
      status: 'todo',
      priority: 'urgent',
      projectId: 'vis_proj_2',
      assigneeId: 'vis_person_2',
      dueDate: today,
      estimatedMinutes: 60,
      totalTrackedSeconds: 0,
    },
    {
      id: 'vis_task_3',
      ownerId: 'visitor',
      title: 'Audit weekly analytics and customer feedback',
      notes: 'Export CSV breakdown for Friday standup.',
      status: 'todo',
      priority: 'medium',
      projectId: 'vis_proj_1',
      assigneeId: 'vis_person_1',
      dueDate: tomorrow,
      estimatedMinutes: 45,
      totalTrackedSeconds: 0,
    },
  ];

  const entry1End = new Date(now - 20 * 60 * 1000);
  const entry1Start = new Date(entry1End.getTime() - 45 * 60 * 1000);

  const timeEntries: TimeEntry[] = [
    {
      id: 'vis_entry_1',
      ownerId: 'visitor',
      description: 'Drafted initial sprint roadmap milestones',
      projectId: 'vis_proj_1',
      taskId: 'vis_task_1',
      assigneeId: 'vis_person_1',
      startTime: entry1Start.toISOString(),
      endTime: entry1End.toISOString(),
      durationSeconds: 2700,
      billable: false,
    },
  ];

  return {
    projects,
    people,
    tasks,
    timeEntries,
    activeTimer: null,
    settings: {
      ...DEFAULT_SETTINGS('visitor'),
      workspaceName: 'Cadence Studio',
    },
  };
}
