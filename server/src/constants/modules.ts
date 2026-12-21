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
