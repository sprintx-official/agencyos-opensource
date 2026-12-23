export const EDUCATION_DEGREE_CATEGORIES = [
  'Software & IT',
  'Business & Finance',
  'Engineering',
  'Sciences & Mathematics',
  'Medicine & Health',
  'Arts, Social Sciences, Law, Education & Media',
  'Other',
] as const

export type EducationDegreeCategory = (typeof EDUCATION_DEGREE_CATEGORIES)[number]

const SOFTWARE_IT_DEGREES = [
  'Associate Degree in Computing',
  'BS Computer Science',
  'BS Software Engineering',
  'BS Information Technology',
  'BS Artificial Intelligence',
  'BS Data Science',
  'BS Cyber Security',
  'BS Bioinformatics',
  'BS Information Systems',
  'BS Multimedia and Gaming',
  'BS Computer Engineering',
  'MS Computer Science',
  'MS Software Engineering',
  'MS Information Technology',
  'MS Artificial Intelligence',
  'MS Data Science',
  'MS Cyber Security',
  'MS Bioinformatics',
  'MS Information Systems',
  'MS Computer Engineering',
  'MPhil Computer Science',
  'MPhil Information Technology',
  'MPhil Bioinformatics',
  'PhD Computer Science',
  'PhD Software Engineering',
  'PhD Information Technology',
  'PhD Artificial Intelligence',
  'PhD Data Science',
  'PhD Cyber Security',
] as const

const BUSINESS_FINANCE_DEGREES = [
  'Associate Degree in Business Administration',
  'BBA',
  'BS Accounting & Finance',
  'BS Agribusiness',
  'BS Aviation Management',
  'BS Business Analytics',
  'BS Entrepreneurship',
  'BS Project Management',
  'BS Supply Chain Management',
  'BS Tourism & Hospitality Management',
  'BS Islamic Banking & Finance',
  'BS Economics',
  'BS Commerce',
  'CA',
  'ACCA',
  'ACMA',
  'MBA',
  'Executive MBA',
  'MS Management Sciences',
  'MS Accounting & Finance',
  'MS Business Analytics',
  'MS Economics',
  'MS Project Management',
  'MS Supply Chain Management',
  'MS Islamic Banking & Finance',
  'MPhil Management Sciences',
  'MPhil Economics',
  'PhD Management Sciences',
  'PhD Economics',
] as const

const ENGINEERING_DEGREES = [
  'BS Mechanical Engineering',
  'BS Electrical Engineering',
  'BS Civil Engineering',
  'BS Chemical Engineering',
  'BS Mechatronics Engineering',
  'BS Industrial Engineering',
  'BS Telecommunication Engineering',
  'BS Electronics Engineering',
  'BS Petroleum Engineering',
  'BS Materials Engineering',
  'BS Metallurgical Engineering',
  'BS Textile Engineering',
  'BS Environmental Engineering',
  'BS Biomedical Engineering',
  'BS Aerospace Engineering',
  'BS Agricultural Engineering',
  'Bachelor of Architecture',
  'BS City & Regional Planning',
  'MS Mechanical Engineering',
  'MS Electrical Engineering',
  'MS Civil Engineering',
  'MS Chemical Engineering',
  'MS Mechatronics Engineering',
  'MS Industrial Engineering',
  'MS Telecommunication Engineering',
  'MS Biomedical Engineering',
  'PhD Mechanical Engineering',
  'PhD Electrical Engineering',
  'PhD Civil Engineering',
  'PhD Chemical Engineering',
] as const

const SCIENCE_MATHEMATICS_DEGREES = [
  'BS Mathematics',
  'BS Statistics',
  'BS Physics',
  'BS Chemistry',
  'BS Biotechnology',
  'BS Microbiology',
  'BS Biochemistry',
  'BS Botany',
  'BS Zoology',
  'BS Environmental Science',
  'BS Geology',
  'BS Geography',
  'BS Geographic Information Systems',
  'BS Food Science & Technology',
  'BS Agriculture',
  'MS Mathematics',
  'MS Statistics',
  'MS Physics',
  'MS Chemistry',
  'MS Biotechnology',
  'MS Environmental Science',
  'MS Agriculture',
  'MPhil Mathematics',
  'MPhil Physics',
  'MPhil Chemistry',
  'MPhil Biotechnology',
  'MPhil Environmental Science',
  'PhD Mathematics',
  'PhD Physics',
  'PhD Chemistry',
  'PhD Biotechnology',
] as const

const MEDICINE_HEALTH_DEGREES = [
  'MBBS',
  'BDS',
  'Pharm-D',
  'Doctor of Physical Therapy',
  'Doctor of Veterinary Medicine',
  'BS Nursing',
  'BS Public Health',
  'BS Human Nutrition & Dietetics',
  'BS Medical Laboratory Technology',
  'BS Medical Imaging Technology',
  'BS Optometry & Orthoptics',
  'BS Anesthesia Technology',
  'BS Dental Technology',
  'Master of Public Health',
  'MS Clinical Psychology',
  'FCPS',
  'MCPS',
  'MPhil Public Health',
  'PhD Public Health',
] as const

const ARTS_SOCIAL_DEGREES = [
  'BS English',
  'BS Urdu',
  'BS Psychology',
  'BS Sociology',
  'BS International Relations',
  'BS Political Science',
  'BS Pakistan Studies',
  'BS Islamic Studies',
  'BS Media & Communication Studies',
  'BS Mass Communication',
  'Bachelor of Fine Arts',
  'Bachelor of Design',
  'BS Education',
  'Bachelor of Education',
  'BS Social Work',
  'LLB',
  'MA English',
  'MA Urdu',
  'Master of Education',
  'LLM',
  'MS Psychology',
  'MS International Relations',
  'MS Media & Communication Studies',
  'MPhil English',
  'MPhil Psychology',
  'MPhil International Relations',
  'MPhil Education',
  'PhD English',
  'PhD Psychology',
  'PhD International Relations',
  'PhD Education',
] as const

const OTHER_DEGREES = [
  "Bachelor's (Unspecified)",
  "Master's (Unspecified)",
  'PhD (Unspecified)',
  'Other / Not Listed',
] as const

export const EDUCATION_DEGREES = [
  ...SOFTWARE_IT_DEGREES,
  ...BUSINESS_FINANCE_DEGREES,
  ...ENGINEERING_DEGREES,
  ...SCIENCE_MATHEMATICS_DEGREES,
  ...MEDICINE_HEALTH_DEGREES,
  ...ARTS_SOCIAL_DEGREES,
  ...OTHER_DEGREES,
] as const

export type EducationDegree = (typeof EDUCATION_DEGREES)[number]

function optionsFor<T extends readonly EducationDegree[]>(
  values: T,
  group: EducationDegreeCategory,
) {
  return values.map((value) => ({ value, label: value, group }))
}

export const EDUCATION_DEGREE_OPTIONS = [
  ...optionsFor(SOFTWARE_IT_DEGREES, 'Software & IT'),
  ...optionsFor(BUSINESS_FINANCE_DEGREES, 'Business & Finance'),
  ...optionsFor(ENGINEERING_DEGREES, 'Engineering'),
  ...optionsFor(SCIENCE_MATHEMATICS_DEGREES, 'Sciences & Mathematics'),
  ...optionsFor(MEDICINE_HEALTH_DEGREES, 'Medicine & Health'),
  ...optionsFor(ARTS_SOCIAL_DEGREES, 'Arts, Social Sciences, Law, Education & Media'),
  ...optionsFor(OTHER_DEGREES, 'Other'),
] satisfies readonly {
  value: EducationDegree
  label: string
  group: EducationDegreeCategory
}[]

export function normalizeEducationDegree(value: string): EducationDegree | string {
  if (value === 'BACHELOR') return "Bachelor's (Unspecified)"
  if (value === 'MASTER') return "Master's (Unspecified)"
  if (value === 'PHD') return 'PhD (Unspecified)'
  if (value === 'OTHER') return 'Other / Not Listed'
  return value
}
