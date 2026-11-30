/**
 * Lo que las pantallas pueden usar del catálogo, siempre a través de `src/data/catalog.js`
 * (nunca el JSON). Para datos del alumno, usa los servicios de `useSesion()`.
 */
export {
  course,
  findLesson,
  findModuleOfLesson,
  findSegment,
  findShort,
  getShorts,
  secondsToMMSS,
} from '../../src/data/catalog.js';

import { course } from '../../src/data/catalog.js';

/** El único curso: `java-desde-0`. */
export const COURSE_ID = course.id;
