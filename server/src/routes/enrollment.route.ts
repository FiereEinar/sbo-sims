import express from 'express';
import { MODULES } from '../constants/modules';
import { hasRole } from '../middlewares/authentication/role';
import {
  delete_enrollment_requirement,
  delete_enrollment_waiver,
  get_enrollment_eligibility,
  get_enrollment_options,
  get_enrollment_requirement,
  get_student_enrollment_eligibility,
  record_enrollment_waiver,
  upsert_enrollment_requirement,
} from '../controllers/enrollment.controller';

const router = express.Router();

router.get(
  '/options',
  hasRole([MODULES.ENROLLMENT_READ]),
  get_enrollment_options,
);

router.get(
  '/requirement',
  hasRole([MODULES.ENROLLMENT_READ]),
  get_enrollment_requirement,
);

router.put(
  '/requirement',
  hasRole([MODULES.ENROLLMENT_CREATE, MODULES.ENROLLMENT_UPDATE]),
  upsert_enrollment_requirement,
);

router.delete(
  '/requirement',
  hasRole([MODULES.ENROLLMENT_DELETE]),
  delete_enrollment_requirement,
);

router.get(
  '/eligibility',
  hasRole([MODULES.ENROLLMENT_READ]),
  get_enrollment_eligibility,
);

router.get(
  '/eligibility/:studentID',
  hasRole([MODULES.ENROLLMENT_READ]),
  get_student_enrollment_eligibility,
);

router.post(
  '/waiver',
  hasRole([MODULES.ENROLLMENT_UPDATE]),
  record_enrollment_waiver,
);

router.delete(
  '/waiver/:waiverId',
  hasRole([MODULES.ENROLLMENT_UPDATE, MODULES.ENROLLMENT_DELETE]),
  delete_enrollment_waiver,
);

export default router;
