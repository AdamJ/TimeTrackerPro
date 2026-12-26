export interface TaskCategory {
  id: string;
  name: string;
  color: string;
  description?: string;
  isBillable?: boolean;
}

// Colors from ENTITY_COLORS in src/utils/entityColors.ts.
export const DEFAULT_CATEGORIES: TaskCategory[] = [
  {
    id: 'project-management',
    name: 'Project Management',
    color: '#02659c',
    description: 'Planning, coordination, and administrative tasks',
    isBillable: true
  },
  {
    id: 'design',
    name: 'Design',
    color: '#5a4fa3',
    description: 'UI/UX design, wireframing, and visual work',
    isBillable: true
  },
  {
    id: 'development',
    name: 'Development',
    color: '#505f46',
    description: 'Coding, programming, and technical implementation',
    isBillable: true
  },
  {
    id: 'testing',
    name: 'Testing',
    color: '#a86a00',
    description: 'Quality assurance, debugging, and testing',
    isBillable: true
  },
  {
    id: 'documentation',
    name: 'Documentation',
    color: '#5b6670',
    description: 'Writing docs, comments, and technical writing',
    isBillable: true
  },
  {
    id: 'meetings',
    name: 'Meetings',
    color: '#a3315f',
    description: 'Client calls, team meetings, and discussions',
    isBillable: true
  },
  {
    id: 'research',
    name: 'Research',
    color: '#0b7d8a',
    description: 'Investigation, learning, and analysis',
    isBillable: false
  },
  {
    id: 'break-time',
    name: 'Break Time',
    color: '#6f7f1c',
    description: 'Lunch, coffee breaks, and personal time',
    isBillable: false
  },
  {
    id: 'admin',
    name: 'Administrative',
    color: '#a73f22',
    description: 'Invoicing, emails, and business administration',
    isBillable: false
  }
];
