import {
  Calendar,
  CalendarCheck,
  ClipboardList,
  FileBarChart2,
  FileText,
  GraduationCap,
  Headset,
  LayoutDashboard,
  LucideProps,
  Receipt,
  ReceiptTextIcon,
  Tags,
  FolderKanban,
} from 'lucide-react';
import { ForwardRefExoticComponent, RefAttributes } from 'react';

export const QUERY_KEYS = {
  STUDENT: 'students',
  TRANSACTION: 'transactions',
  PRELISTING: 'prelisting',
  ORGANIZATION: 'organizations',
  ORGANIZATION_CATEGORIES: 'organization_categories',
  CATEGORY: 'categories',
  CATEGORY_WITH_TRANSACTIONS: 'categories_with_transactions',
  STUDENT_COURSES: 'student_courses',
  STUDENT_SECTIONS: 'student_sections',
  STUDENT_TRANSACTIONS: 'student_transactions',
  DASHBOARD_DATA: 'dashboard_data',
  USERS: 'users',
  ROLES: 'roles',
  REPORT_SUMMARY: 'report_summary',
  REPORT_MONTHLY: 'report_monthly',
  EVENT: 'events',
  EVENT_SESSION: 'event_sessions',
  ATTENDANCE_RECORD: 'attendance_records',
  ATTENDANCE_REPORT_SUMMARY: 'attendance_report_summary',
  SUPPORT_TICKETS: 'support_tickets',
  GPOA: 'gpoa',
  ORG_EMAIL_CONFIG: 'org_email_config',
  ENROLLMENT_OPTIONS: 'enrollment_options',
  ENROLLMENT_REQUIREMENT: 'enrollment_requirement',
  ENROLLMENT_ELIGIBILITY: 'enrollment_eligibility',
  STUDENT_ENROLLMENT: 'student_enrollment',
};


export const MODULES = {
  USER_CREATE: 'user:create',
  USER_READ: 'user:read',
  USER_UPDATE: 'user:update',
  USER_DELETE: 'user:delete',

  STUDENT_CREATE: 'student:create',
  STUDENT_READ: 'student:read',
  STUDENT_UPDATE: 'student:update',
  STUDENT_DELETE: 'student:delete',
  STUDENT_IMPORT: 'student:import',

  TRANSACTION_CREATE: 'transaction:create',
  TRANSACTION_READ: 'transaction:read',
  TRANSACTION_UPDATE: 'transaction:update',
  TRANSACTION_DELETE: 'transaction:delete',
  TRANSACTION_IMPORT: 'transaction:import',
  TRANSACTION_DOWNLOAD: 'transaction:download',

  PAYMENT_REQUEST_READ: 'payment_request:read',
  PAYMENT_REQUEST_UPDATE: 'payment_request:update',

  PRELISTING_CREATE: 'prelisting:create',
  PRELISTING_READ: 'prelisting:read',
  PRELISTING_UPDATE: 'prelisting:update',
  PRELISTING_DELETE: 'prelisting:delete',

  ORGANIZATION_CREATE: 'organization:create',
  ORGANIZATION_READ: 'organization:read',
  ORGANIZATION_UPDATE: 'organization:update',
  ORGANIZATION_DELETE: 'organization:delete',

  CATEGORY_CREATE: 'category:create',
  CATEGORY_READ: 'category:read',
  CATEGORY_UPDATE: 'category:update',
  CATEGORY_DELETE: 'category:delete',

  ROLE_CREATE: 'role:create',
  ROLE_READ: 'role:read',
  ROLE_UPDATE: 'role:update',
  ROLE_DELETE: 'role:delete',
  ROLE_ASSIGN: 'role:assign',

  SETTING_READ: 'setting:read',
  SETTING_UPDATE: 'setting:update',

  REPORT_READ: 'report:read',
  REPORT_DOWNLOAD: 'report:download',

  EVENT_CREATE: 'event:create',
  EVENT_READ: 'event:read',
  EVENT_UPDATE: 'event:update',
  EVENT_DELETE: 'event:delete',

  EVENT_SESSION_CREATE: 'event_session:create',
  EVENT_SESSION_READ: 'event_session:read',
  EVENT_SESSION_UPDATE: 'event_session:update',
  EVENT_SESSION_DELETE: 'event_session:delete',

  ATTENDANCE_RECORD_CREATE: 'attendance_record:create',
  ATTENDANCE_RECORD_READ: 'attendance_record:read',
  ATTENDANCE_RECORD_UPDATE: 'attendance_record:update',
  ATTENDANCE_RECORD_DELETE: 'attendance_record:delete',
  ATTENDANCE_RECORD_DOWNLOAD: 'attendance_record:download',

  GPOA_CREATE: 'gpoa:create',
  GPOA_READ: 'gpoa:read',
  GPOA_UPDATE: 'gpoa:update',
  GPOA_DELETE: 'gpoa:delete',

  ENROLLMENT_CREATE: 'enrollment:create',
  ENROLLMENT_READ: 'enrollment:read',
  ENROLLMENT_UPDATE: 'enrollment:update',
  ENROLLMENT_DELETE: 'enrollment:delete',
};

export type Modules = (typeof MODULES)[keyof typeof MODULES];

export type SidebarNavLinkType = {
  name: string;
  path: string;
  icon: ForwardRefExoticComponent<
    Omit<LucideProps, 'ref'> & RefAttributes<SVGSVGElement>
  >;
  permissions?: Modules[];
  isSeparator?: boolean;
  title?: string;
  children?: SidebarNavLinkType[];
};

export const navbarLinks: SidebarNavLinkType[] = [
  {
    path: '/',
    name: 'Dashboard',
    icon: LayoutDashboard,
  },
  {
    path: '/student',
    name: 'Students',
    icon: GraduationCap,
    permissions: [MODULES.STUDENT_READ],
  },
  {
    path: '',
    name: 'Finances',
    icon: Receipt,
    permissions: [MODULES.TRANSACTION_READ, MODULES.PAYMENT_REQUEST_READ],
    children: [
      {
        path: '/category',
        name: 'Categories',
        icon: Tags,
        permissions: [MODULES.CATEGORY_READ],
      },
      {
        path: '/transaction',
        name: 'Transactions',
        icon: Receipt,
        permissions: [MODULES.TRANSACTION_READ],
      },
      {
        path: '/payment-requests',
        name: 'Requests',
        icon: ReceiptTextIcon,
        permissions: [MODULES.PAYMENT_REQUEST_READ],
      },
      {
        path: '/prelisting',
        name: 'Prelistings',
        icon: ClipboardList,
        permissions: [MODULES.PRELISTING_READ],
      },
    ],
  },
  {
    path: '',
    name: 'Attendance',
    icon: Calendar,
    permissions: [MODULES.EVENT_READ],
    children: [
      {
        path: '/events',
        name: 'Events',
        icon: Calendar,
        permissions: [MODULES.EVENT_READ],
      },
    ],
  },
  {
    path: '/reports',
    name: 'Reports',
    icon: FileBarChart2,
    permissions: [MODULES.REPORT_READ],
  },
  {
    path: '/gpoa',
    name: 'GPOA',
    icon: CalendarCheck,
    permissions: [MODULES.GPOA_READ],
  },
  {
    path: '/enrollment',
    name: 'Enrollment',
    icon: GraduationCap,
    permissions: [MODULES.ENROLLMENT_READ],
  },
  {
    path: '/support',
    name: 'Support',
    icon: Headset,
    permissions: [],
  },
];

export const studentNavbarLinks: SidebarNavLinkType[] = [
  {
    path: '/student/dashboard',
    name: 'Dashboard',
    icon: LayoutDashboard,
  },
  {
    path: '/student/payment-requests',
    name: 'Payment Requests',
    icon: FileText,
  },
  {
    path: '/student/collections',
    name: 'My Collections',
    icon: FolderKanban,
  },
  {
    path: '/student/transactions',
    name: 'My Transactions',
    icon: Receipt,
  },
  {
    path: '/student/attendance',
    name: 'My Attendance',
    icon: CalendarCheck,
  },
  {
    path: '/student/gpoa',
    name: 'GPOA',
    icon: ClipboardList,
  },
  {
    path: '/student/enrollment',
    name: 'Enrollment',
    icon: GraduationCap,
  },
];

export const AVAILABLE_SCHOOL_YEARS = [
  2020, 2021, 2022, 2023, 2024, 2025, 2026, 2027, 2028, 2029, 2030,
];
