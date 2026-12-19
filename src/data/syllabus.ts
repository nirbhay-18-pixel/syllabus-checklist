import {
  ChapterDefinition,
  CommonChapterDefinition,
  ExamCoverageEntry,
  ExamId,
  ExamMeta,
  PcmSubjectId,
  PriorityLevel,
  SubjectId,
} from '../types/orbit';

export const ALL_EXAM_IDS: ExamId[] = [
  'JEE_MAIN',
  'KIITEE',
  'LPUNEST',
  'GECET',
  'AEEE',
  'CUCET',
  'MET',
];

export const EXAM_DISPLAY_NAMES: Record<ExamId, string> = {
  JEE_MAIN: 'JEE Main',
  KIITEE: 'KIITEE',
  LPUNEST: 'LPUNEST',
  GECET: 'GECET',
  AEEE: 'AEEE',
  CUCET: 'CUCET',
  MET: 'MET',
};

export const EXAMS: ExamMeta[] = [
  {
    id: 'JEE_MAIN',
    name: 'JEE Main',
    fullName: 'Joint Entrance Examination (Main) — Paper 1 (B.E./B.Tech)',
    shortDescription:
      'National NTA benchmark covering all 54 official Physics, Chemistry, and Mathematics units — including Experimental Skills and Practical Chemistry.',
    patternSummary: '75 Compulsory Qs · 300 Marks · P 25 · C 25 · M 25 (+4 / -1)',
    accentHex: '#38bdf8',
    syllabusSource: 'jeemain.nta.nic.in (NTA Paper 1: 20P · 20C · 14M units)',
    syllabusStatus: 'verified',
    subjects: ['Physics', 'Chemistry', 'Mathematics'],
    orbitalIndex: 'Orbital 01',
  },
  {
    id: 'KIITEE',
    name: 'KIITEE',
    fullName: 'Kalinga Institute of Industrial Technology Entrance Examination',
    shortDescription:
      'Pure PCM computer-based test covering complete Class 11 and 12 foundations including Nuclear Chemistry, Solid State, and Induction.',
    patternSummary: '120 MCQs · 40 Physics · 40 Chemistry · 40 Mathematics',
    accentHex: '#7dd3fc',
    syllabusSource: 'kiit.ac.in (Appendix I & II · Full 11–12 PCM blueprint)',
    syllabusStatus: 'verified',
    subjects: ['Physics', 'Chemistry', 'Mathematics'],
    orbitalIndex: 'Orbital 02',
  },
  {
    id: 'LPUNEST',
    name: 'LPUNEST',
    fullName: 'Lovely Professional University National Entrance and Scholarship Test',
    shortDescription:
      'Scholarship and admission test with MCQs, MSQs, and Fill-in-the-Blanks across Physics, Chemistry, English, and Mathematics.',
    patternSummary: '100 Qs · 400 Marks · P 25 · C 25 · M/Bio 25 · English 25 (No\u00A0-ve)',
    accentHex: '#93c5fd',
    syllabusSource: 'lpu.in (NCERT 11–12 B.Tech PCM + English & Aptitude track)',
    syllabusStatus: 'verified',
    subjects: ['Physics', 'Chemistry', 'Mathematics', 'English', 'Aptitude'],
    orbitalIndex: 'Orbital 03',
  },
  {
    id: 'GECET',
    name: 'GECET',
    fullName: 'State Engineering Common Entrance Blueprint (GCET / GECET)',
    shortDescription:
      'Tracked as a complete 11–12 PCM CET blueprint. DTE Goa discontinued standalone GCET B.E. in favor of JEE Main; Graphic Era runs GECET separately.',
    patternSummary: 'Full 11–12 PCM CET layout · Confirm exact 2027 brochure',
    accentHex: '#cbd5e1',
    syllabusSource: 'Unverified unified 2027 notice (Goa GCET → JEE Main; GEU GECET separate)',
    syllabusStatus: 'unverified',
    subjects: ['Physics', 'Chemistry', 'Mathematics'],
    orbitalIndex: 'Orbital 04',
  },
  {
    id: 'AEEE',
    name: 'AEEE',
    fullName: 'Amrita Engineering Entrance Examination',
    shortDescription:
      'Mathematics-heavy engineering exam with full 11–12 PCM, Quantitative Aptitude, and English sections.',
    patternSummary: '100 MCQs · 300 Marks · M 40 · P 25 · C 20 · Quant 10 · English 5',
    accentHex: '#a5b4fc',
    syllabusSource: 'amrita.edu (AEEE B.Tech PCM + Quant & English)',
    syllabusStatus: 'verified',
    subjects: ['Physics', 'Chemistry', 'Mathematics', 'English', 'Aptitude'],
    orbitalIndex: 'Orbital 05',
  },
  {
    id: 'CUCET',
    name: 'CUCET',
    fullName: 'Chandigarh University Common Entrance Test',
    shortDescription:
      'Balanced 100-question Non-Medical paper combining PCM with English and Aptitude — with no negative marking.',
    patternSummary: '100 MCQs · P 25 · C/CS 25 · M 25 · English 10 · Aptitude 15 (No\u00A0-ve)',
    accentHex: '#c4b5fd',
    syllabusSource: 'cuchd.in (10+2 Non-Medical Engineering track)',
    syllabusStatus: 'verified',
    subjects: ['Physics', 'Chemistry', 'Mathematics', 'English', 'Aptitude'],
    orbitalIndex: 'Orbital 06',
  },
  {
    id: 'MET',
    name: 'MET',
    fullName: 'Manipal Entrance Test',
    shortDescription:
      'High-speed MAHE admission test covering complete Class 11–12 Physics, Chemistry, Mathematics, and English.',
    patternSummary: '60 Questions · 240 Marks · 120 Minutes · NCERT + English',
    accentHex: '#818cf8',
    syllabusSource: 'manipal.edu (MAHE B.Tech full 11–12 PCM + English)',
    syllabusStatus: 'verified',
    subjects: ['Physics', 'Chemistry', 'Mathematics', 'English'],
    orbitalIndex: 'Orbital 07',
  },
];

type ChapterSeed = [string, 'Class 11' | 'Class 12' | 'General', PriorityLevel, string?];

const buildExamChapters = (
  examId: ExamId,
  subject: SubjectId,
  prefix: string,
  seeds: ChapterSeed[],
  startOrder = 1
): ChapterDefinition[] =>
  seeds.map(([title, classLevel, priority, note], idx) => ({
    id: `${examId.toLowerCase()}-${prefix}-${String(idx + 1).padStart(2, '0')}`,
    examId,
    code: `${String(idx + 1).padStart(2, '0')}`,
    title,
    subject,
    classLevel,
    priority,
    order: startOrder + idx,
    note,
  }));

// ─────────────────────────────────────────────────────────────────────────────
// 1. JEE MAIN (Official NTA Paper 1 — 20P · 20C · 14M units expanded with ZERO omissions)
// ─────────────────────────────────────────────────────────────────────────────
const JEE_MAIN_PHYSICS: ChapterSeed[] = [
  ['Physics and Measurement (Units, Dimensions & Errors)', 'Class 11', 'core', 'NTA Unit 1 · Vernier callipers & screw gauge errors included'],
  ['Motion in a Straight Line (1D Kinematics)', 'Class 11', 'high', 'NTA Unit 2 · Position-time & velocity-time graphs, relative velocity'],
  ['Motion in a Plane (Projectile & Circular Motion)', 'Class 11', 'high', 'NTA Unit 2 · Basic vector algebra moved to Mathematics'],
  ['Laws of Motion & Friction', 'Class 11', 'high', 'NTA Unit 3 · Newton’s laws, static/kinetic friction, circular dynamics'],
  ['Work, Energy and Power', 'Class 11', 'high', 'NTA Unit 4 · Work-energy theorem, conservative forces, 1D/2D collisions'],
  ['Rotational Motion & System of Particles', 'Class 11', 'high', 'NTA Unit 5 · Centre of mass, torque, angular momentum, MOI theorems'],
  ['Gravitation', 'Class 11', 'medium', 'NTA Unit 6 · Kepler’s laws, variation of g, satellites & escape velocity'],
  ['Mechanical Properties of Solids', 'Class 11', 'medium', 'NTA Unit 7 · Stress-strain curve, Hooke’s law, Young’s/bulk/shear moduli'],
  ['Mechanical Properties of Fluids', 'Class 11', 'high', 'NTA Unit 7 · Pascal’s law, viscosity, Stokes’ law, Bernoulli, surface tension'],
  ['Thermal Properties of Matter & Heat Transfer', 'Class 11', 'medium', 'NTA Unit 7 · Thermal expansion, calorimetry, conduction, convection, radiation'],
  ['Thermodynamics', 'Class 11', 'high', 'NTA Unit 8 · First & second laws, processes (Carnot engine removed by NTA)'],
  ['Kinetic Theory of Gases', 'Class 11', 'high', 'NTA Unit 9 · RMS speed, degrees of freedom, equipartition, mean free path'],
  ['Oscillations (SHM)', 'Class 11', 'high', 'NTA Unit 10 · Spring-mass, simple pendulum, energy in SHM'],
  ['Waves', 'Class 11', 'high', 'NTA Unit 10 · Standing waves, beats (Doppler effect removed by NTA)'],
  ['Electric Charges and Fields', 'Class 12', 'high', 'NTA Unit 11 · Coulomb’s law, dipole, Gauss’s law & applications'],
  ['Electrostatic Potential and Capacitance', 'Class 12', 'high', 'NTA Unit 11 · Equipotential surfaces, dielectrics, capacitor combinations'],
  ['Current Electricity', 'Class 12', 'high', 'NTA Unit 12 · Drift velocity, Kirchhoff’s laws, Wheatstone/meter bridge (potentiometer removed)'],
  ['Moving Charges and Magnetism', 'Class 12', 'high', 'NTA Unit 13 · Biot-Savart, Ampere’s law, Lorentz force, galvanometer (cyclotron removed)'],
  ['Magnetism and Matter', 'Class 12', 'medium', 'NTA Unit 13 · Bar magnet, para/dia/ferromagnetism (Earth magnetism removed)'],
  ['Electromagnetic Induction', 'Class 12', 'high', 'NTA Unit 14 · Faraday’s & Lenz’s laws, self & mutual inductance, eddy currents'],
  ['Alternating Currents', 'Class 12', 'high', 'NTA Unit 14 · LCR resonance, power factor, AC generator, transformer (Q-factor removed)'],
  ['Electromagnetic Waves', 'Class 12', 'medium', 'NTA Unit 15 · Displacement current & EM spectrum properties'],
  ['Ray Optics and Optical Instruments', 'Class 12', 'high', 'NTA Unit 16 · Mirrors, TIR, lenses, prisms, microscope & telescope (resolving power removed)'],
  ['Wave Optics', 'Class 12', 'high', 'NTA Unit 16 · Huygens, YDSE interference, single-slit diffraction, polarization'],
  ['Dual Nature of Matter and Radiation', 'Class 12', 'high', 'NTA Unit 17 · Photoelectric effect, de Broglie (Davisson-Germer removed)'],
  ['Atoms', 'Class 12', 'high', 'NTA Unit 18 · Rutherford, Bohr model, hydrogen line spectrum'],
  ['Nuclei', 'Class 12', 'high', 'NTA Unit 18 · Binding energy, mass defect, nuclear fission & fusion (radioactivity decay law pruned)'],
  ['Electronic Devices (Semiconductors & Logic Gates)', 'Class 12', 'high', 'NTA Unit 19 · p-n junction, rectifier, Zener, LED, photodiode, logic gates (transistors removed)'],
  ['Experimental Skills', 'Class 12', 'high', 'NTA Unit 20 · All 18 listed lab experiments incl. Vernier, screw gauge, meter bridge & diode I-V'],
];

const JEE_MAIN_CHEMISTRY: ChapterSeed[] = [
  ['Some Basic Concepts in Chemistry', 'Class 11', 'high', 'NTA Unit 1 · Mole concept, empirical/molecular formula, stoichiometry'],
  ['Atomic Structure', 'Class 11', 'high', 'NTA Unit 2 · Bohr model, quantum numbers, electronic configurations, radial nodes'],
  ['Chemical Bonding and Molecular Structure', 'Class 11', 'high', 'NTA Unit 3 · VSEPR, VBT, hybridization, MOT, hydrogen bonding'],
  ['Chemical Thermodynamics', 'Class 11', 'high', 'NTA Unit 4 · Enthalpy, Hess’s law, entropy, Gibbs energy, spontaneity'],
  ['Equilibrium (Chemical & Ionic)', 'Class 11', 'high', 'NTA Unit 6 · Kp/Kc, Le Chatelier, pH, buffers, solubility product'],
  ['Redox Reactions', 'Class 11', 'core', 'NTA Unit 7 · Oxidation states, balancing redox equations'],
  ['Classification of Elements and Periodicity', 'Class 11', 'core', 'NTA Unit 9 · Periodic trends in radii, IE, EGE, electronegativity'],
  ['Purification and Characterisation of Organic Compounds', 'Class 11', 'medium', 'NTA Unit 13 · Chromatography, distillation, Lassaigne’s test, Dumas/Kjeldahl'],
  ['Some Basic Principles of Organic Chemistry (GOC)', 'Class 11', 'high', 'NTA Unit 14 · IUPAC, isomerism, inductive/resonance/hyperconjugation, intermediates'],
  ['Hydrocarbons', 'Class 11', 'high', 'NTA Unit 15 · Alkanes, alkenes, alkynes, benzene & electrophilic substitution'],
  ['Solutions', 'Class 12', 'high', 'NTA Unit 5 · Raoult’s law, colligative properties, van’t Hoff factor'],
  ['Electrochemistry', 'Class 12', 'high', 'NTA Unit 7 · Nernst equation, Kohlrausch’s law, conductance, batteries, fuel cells'],
  ['Chemical Kinetics', 'Class 12', 'high', 'NTA Unit 8 · Rate laws, zero/first order, half-life, Arrhenius equation, collision theory'],
  ['p-Block Elements (Groups 13–18)', 'Class 12', 'high', 'NTA Unit 10 · General periodic trends & unique first-element behavior across Gr 13–18'],
  ['d- and f-Block Elements', 'Class 12', 'high', 'NTA Unit 11 · Transition trends, K2Cr2O7, KMnO4, lanthanoids & actinoids'],
  ['Coordination Compounds', 'Class 12', 'high', 'NTA Unit 12 · Werner, VBT, CFT, isomerism, magnetic moment & IUPAC naming'],
  ['Organic Compounds Containing Halogens', 'Class 12', 'high', 'NTA Unit 16 · Haloalkanes & haloarenes, SN1/SN2/E1/E2 mechanisms'],
  ['Alcohols, Phenols and Ethers', 'Class 12', 'high', 'NTA Unit 17 · Preparation, dehydration, Reimer-Tiemann, Kolbe, acidity of phenols'],
  ['Aldehydes, Ketones and Carboxylic Acids', 'Class 12', 'high', 'NTA Unit 17 · Nucleophilic addition, Aldol, Cannizzaro, acidity & named reactions'],
  ['Organic Compounds Containing Nitrogen (Amines)', 'Class 12', 'high', 'NTA Unit 18 · Amines, basicity, Hinsberg/carbylamine tests, diazonium salts'],
  ['Biomolecules', 'Class 12', 'high', 'NTA Unit 19 · Carbohydrates, proteins, enzymes, vitamins, nucleic acids, hormones'],
  ['Principles Related to Practical Chemistry', 'Class 12', 'high', 'NTA Unit 20 · Salt analysis cations/anions, Mohr’s salt/KMnO4 titrations, functional group tests'],
];

const JEE_MAIN_MATHS: ChapterSeed[] = [
  ['Sets', 'Class 11', 'core', 'NTA Unit 1 · Operations, Venn diagrams, power set, algebraic laws'],
  ['Relations and Functions (Class 11 Basics)', 'Class 11', 'core', 'NTA Unit 1 · Domain, range, algebra of real functions'],
  ['Trigonometric Functions & Equations', 'Class 11', 'high', 'NTA Unit 14 · Identities, compound/multiple angles, trigonometric equations'],
  ['Complex Numbers', 'Class 11', 'high', 'NTA Unit 2 · Argand plane, modulus & argument (square root & triangle ineq. pruned)'],
  ['Quadratic Equations', 'Class 11', 'high', 'NTA Unit 2 · Nature of roots, root-coefficient relations, formation'],
  ['Permutations and Combinations', 'Class 11', 'high', 'NTA Unit 4 · Counting principle, P(n,r), C(n,r), applications'],
  ['Binomial Theorem and Its Simple Applications', 'Class 11', 'high', 'NTA Unit 5 · General & middle terms, expansion for positive integral index'],
  ['Sequence and Series (AP, GP & AM-GM)', 'Class 11', 'high', 'NTA Unit 6 · AP, GP, AM-GM inequality (sum of special series pruned by NTA)'],
  ['Straight Lines', 'Class 11', 'high', 'NTA Unit 10 · Slope, forms of lines, distance, angle, concurrency'],
  ['Circles', 'Class 11', 'high', 'NTA Unit 10 · Standard/general form, intercepts, chord & position of points'],
  ['Conic Sections (Parabola, Ellipse & Hyperbola)', 'Class 11', 'high', 'NTA Unit 10 · Standard equations, focus, directrix, latus rectum, eccentricity'],
  ['Limits', 'Class 11', 'high', 'NTA Unit 7 · Standard limits, algebraic/trig/exp/log evaluation, L’Hôpital'],
  ['Statistics', 'Class 11', 'high', 'NTA Unit 13 · Mean, median, mode, mean deviation, variance & standard deviation'],
  ['Relations & Functions (Equivalence & Composition)', 'Class 12', 'high', 'NTA Unit 1 · Reflexive/symmetric/transitive, injective/surjective/bijective'],
  ['Inverse Trigonometric Functions', 'Class 12', 'high', 'NTA Unit 14 · Principal value branches, domain/range, standard properties'],
  ['Matrices', 'Class 12', 'high', 'NTA Unit 3 · Algebra, transpose, symmetric/skew-symmetric, adjoint & inverse'],
  ['Determinants', 'Class 12', 'high', 'NTA Unit 3 · Evaluation, area of triangle, consistency of linear equations'],
  ['Continuity and Differentiability', 'Class 12', 'high', 'NTA Unit 7 · Chain rule, implicit, parametric, log, inverse trig, 2nd derivative'],
  ['Applications of Derivatives', 'Class 12', 'high', 'NTA Unit 7 · Rate of change, monotonicity, maxima & minima (Rolle/LMVT pruned)'],
  ['Indefinite & Definite Integrals', 'Class 12', 'high', 'NTA Unit 8 · Substitution, parts, partial fractions, King/Queen properties'],
  ['Area Under Curves', 'Class 12', 'high', 'NTA Unit 8 · Bounded regions between curves & axes'],
  ['Differential Equations', 'Class 12', 'high', 'NTA Unit 9 · Order, degree, variable separable, homogeneous & first-order linear'],
  ['Vector Algebra', 'Class 12', 'high', 'NTA Unit 12 · Dot & cross products, components (scalar/vector triple product pruned)'],
  ['Three-Dimensional Geometry', 'Class 12', 'high', 'NTA Unit 11 · Direction cosines/ratios, line equations, skew lines, shortest distance'],
  ['Probability', 'Class 12', 'high', 'NTA Unit 13 · Addition/multiplication, conditional, Bayes’ theorem, random variable'],
];

// ─────────────────────────────────────────────────────────────────────────────
// 2. KIITEE (Complete Appendix I & II — CBSE/NCERT 11–12 PCM, zero omissions)
// ─────────────────────────────────────────────────────────────────────────────
const KIITEE_PHYSICS: ChapterSeed[] = [
  ['Units and Measurement', 'Class 11', 'core'],
  ['Description of Motion in One Dimension', 'Class 11', 'high'],
  ['Description of Motion in Two and Three Dimensions', 'Class 11', 'high'],
  ['Laws of Motion', 'Class 11', 'high'],
  ['Work, Energy and Power', 'Class 11', 'high'],
  ['Motion of System of Particles and Rigid Body', 'Class 11', 'high'],
  ['Gravitation', 'Class 11', 'medium'],
  ['Mechanical Properties of Solids', 'Class 11', 'medium'],
  ['Mechanical Properties of Fluids', 'Class 11', 'medium'],
  ['Thermal Properties of Matter', 'Class 11', 'medium'],
  ['Thermodynamics (Heat Engines & Refrigerators)', 'Class 11', 'high'],
  ['Kinetic Theory of Gases', 'Class 11', 'medium'],
  ['Oscillations', 'Class 11', 'high'],
  ['Waves (incl. Doppler Effect)', 'Class 11', 'high'],
  ['Electrostatics', 'Class 12', 'high'],
  ['Current Electricity (incl. Potentiometer)', 'Class 12', 'high'],
  ['Magnetic Effects of Current and Magnetism', 'Class 12', 'high'],
  ['Electromagnetic Induction and Alternating Currents', 'Class 12', 'high'],
  ['Electromagnetic Waves', 'Class 12', 'medium'],
  ['Ray Optics and Optical Instruments', 'Class 12', 'high'],
  ['Wave Optics', 'Class 12', 'high'],
  ['Dual Nature of Matter and Radiation', 'Class 12', 'high'],
  ['Atoms', 'Class 12', 'high'],
  ['Nuclei & Radioactivity', 'Class 12', 'high'],
  ['Electronic Devices (Semiconductors & Logic Gates)', 'Class 12', 'high'],
  ['Experimental Skills & Measuring Instruments', 'Class 12', 'medium', 'Vernier callipers, screw gauge, meter bridge & standard lab experiments'],
];

const KIITEE_CHEMISTRY: ChapterSeed[] = [
  ['Some Basic Concepts of Chemistry', 'Class 11', 'high'],
  ['Atomic Structure', 'Class 11', 'high'],
  ['Classification of Elements and Periodicity', 'Class 11', 'core'],
  ['Chemical Bonding and Molecular Structure', 'Class 11', 'high'],
  ['States of Matter (Gases and Liquids)', 'Class 11', 'medium'],
  ['Chemical Thermodynamics', 'Class 11', 'high'],
  ['Equilibrium (Chemical & Ionic)', 'Class 11', 'high'],
  ['Redox Reactions', 'Class 11', 'core'],
  ['Hydrogen', 'Class 11', 'medium'],
  ['s-Block Elements (Groups 1 & 2)', 'Class 11', 'medium'],
  ['p-Block Elements (Groups 13 & 14)', 'Class 11', 'medium'],
  ['Environmental Chemistry', 'Class 11', 'medium'],
  ['Purification and Characterisation of Organic Compounds', 'Class 11', 'medium'],
  ['Organic Chemistry — Basic Principles and Techniques', 'Class 11', 'high'],
  ['Hydrocarbons', 'Class 11', 'high'],
  ['Solid State', 'Class 12', 'medium'],
  ['Solutions', 'Class 12', 'high'],
  ['Electrochemistry', 'Class 12', 'high'],
  ['Chemical Kinetics', 'Class 12', 'high'],
  ['Surface Chemistry', 'Class 12', 'medium'],
  ['General Principles of Isolation of Elements (Metallurgy)', 'Class 12', 'medium'],
  ['p-Block Elements (Groups 15–18)', 'Class 12', 'high'],
  ['d- and f-Block Elements', 'Class 12', 'high'],
  ['Coordination Compounds and Organometallics', 'Class 12', 'high'],
  ['Haloalkanes and Haloarenes', 'Class 12', 'high'],
  ['Alcohols, Phenols and Ethers', 'Class 12', 'high'],
  ['Aldehydes, Ketones and Carboxylic Acids', 'Class 12', 'high'],
  ['Organic Compounds Containing Nitrogen (Amines & Diazonium)', 'Class 12', 'high'],
  ['Biomolecules', 'Class 12', 'medium'],
  ['Polymers', 'Class 12', 'medium'],
  ['Chemistry in Everyday Life', 'Class 12', 'medium'],
  ['Nuclear Chemistry', 'Class 12', 'medium', 'Listed in KIITEE official Appendix-II Chemistry syllabus'],
];

const KIITEE_MATHS: ChapterSeed[] = [
  ['Sets, Relations and Functions', 'Class 11', 'core'],
  ['Trigonometric Functions, Equations & Properties of Triangles', 'Class 11', 'high'],
  ['Complex Numbers and Quadratic Equations', 'Class 11', 'high'],
  ['Linear Inequalities', 'Class 11', 'core'],
  ['Permutations and Combinations', 'Class 11', 'high'],
  ['Mathematical Induction', 'Class 11', 'medium'],
  ['Binomial Theorem', 'Class 11', 'high'],
  ['Sequences and Series (AP, GP, HP & AGP)', 'Class 11', 'high'],
  ['Straight Lines and Pair of Straight Lines', 'Class 11', 'high'],
  ['Circles', 'Class 11', 'high'],
  ['Conic Sections (Parabola, Ellipse & Hyperbola)', 'Class 11', 'high'],
  ['Limits and Derivatives', 'Class 11', 'high'],
  ['Mathematical Reasoning', 'Class 11', 'medium'],
  ['Statistics', 'Class 11', 'medium'],
  ['Inverse Trigonometric Functions', 'Class 12', 'medium'],
  ['Matrices', 'Class 12', 'high'],
  ['Determinants', 'Class 12', 'high'],
  ['Continuity and Differentiability', 'Class 12', 'high'],
  ['Applications of Derivatives', 'Class 12', 'high'],
  ['Integral Calculus (Indefinite & Definite)', 'Class 12', 'high'],
  ['Area Under Simple Curves', 'Class 12', 'high'],
  ['Differential Equations', 'Class 12', 'high'],
  ['Three-Dimensional Geometry (Lines & Planes)', 'Class 12', 'high'],
  ['Vector Algebra (incl. STP & VTP)', 'Class 12', 'high'],
  ['Linear Programming', 'Class 12', 'medium'],
  ['Probability and Distributions', 'Class 12', 'high'],
];

// ─────────────────────────────────────────────────────────────────────────────
// 3. LPUNEST (Complete B.Tech PCM + English & Aptitude track, zero omissions)
// ─────────────────────────────────────────────────────────────────────────────
const LPUNEST_PHYSICS: ChapterSeed[] = [
  ['Units, Measurements and Dimensional Analysis', 'Class 11', 'core'],
  ['Motion in a Straight Line', 'Class 11', 'high'],
  ['Motion in a Plane (Projectile & Circular Motion)', 'Class 11', 'high'],
  ['Laws of Motion and Friction', 'Class 11', 'high'],
  ['Work, Energy and Power', 'Class 11', 'high'],
  ['System of Particles and Rotational Motion', 'Class 11', 'high'],
  ['Gravitation', 'Class 11', 'medium'],
  ['Mechanical Properties of Solids', 'Class 11', 'medium'],
  ['Mechanical Properties of Fluids', 'Class 11', 'medium'],
  ['Thermal Properties of Matter', 'Class 11', 'medium'],
  ['Thermodynamics', 'Class 11', 'high'],
  ['Kinetic Theory of Gases', 'Class 11', 'medium'],
  ['Oscillations', 'Class 11', 'high'],
  ['Waves', 'Class 11', 'high'],
  ['Electric Charges and Fields', 'Class 12', 'high'],
  ['Electrostatic Potential and Capacitance', 'Class 12', 'high'],
  ['Current Electricity', 'Class 12', 'high'],
  ['Moving Charges and Magnetism', 'Class 12', 'high'],
  ['Magnetism and Matter', 'Class 12', 'medium'],
  ['Electromagnetic Induction', 'Class 12', 'high'],
  ['Alternating Currents', 'Class 12', 'high'],
  ['Electromagnetic Waves', 'Class 12', 'medium'],
  ['Ray Optics and Optical Instruments', 'Class 12', 'high'],
  ['Wave Optics (YDSE, Diffraction, Polarization)', 'Class 12', 'high'],
  ['Dual Nature of Matter and Radiation', 'Class 12', 'high'],
  ['Atoms', 'Class 12', 'high'],
  ['Nuclei', 'Class 12', 'high'],
  ['Semiconductor Electronics (Devices & Logic Gates)', 'Class 12', 'high'],
];

const LPUNEST_CHEMISTRY: ChapterSeed[] = [
  ['Some Basic Concepts in Chemistry (Mole Concept)', 'Class 11', 'high'],
  ['Atomic Structure', 'Class 11', 'high'],
  ['States of Matter (Gases & Liquids)', 'Class 11', 'medium'],
  ['Classification of Elements and Periodicity', 'Class 11', 'core'],
  ['Chemical Bonding and Molecular Structure', 'Class 11', 'high'],
  ['Chemical Thermodynamics', 'Class 11', 'high'],
  ['Equilibrium (Chemical & Ionic)', 'Class 11', 'high'],
  ['Redox Reactions', 'Class 11', 'core'],
  ['Hydrogen', 'Class 11', 'medium'],
  ['s-Block Elements', 'Class 11', 'medium'],
  ['p-Block Elements (Groups 13 & 14)', 'Class 11', 'medium'],
  ['Environmental Chemistry', 'Class 11', 'medium'],
  ['Purification and Characterisation of Organic Compounds', 'Class 11', 'medium'],
  ['Organic Chemistry — Basic Principles & Techniques', 'Class 11', 'high'],
  ['Hydrocarbons', 'Class 11', 'high'],
  ['Solid State', 'Class 12', 'medium'],
  ['Solutions', 'Class 12', 'high'],
  ['Electrochemistry', 'Class 12', 'high'],
  ['Chemical Kinetics', 'Class 12', 'high'],
  ['Surface Chemistry', 'Class 12', 'medium'],
  ['General Principles of Isolation of Metals (Metallurgy)', 'Class 12', 'medium'],
  ['p-Block Elements (Groups 15–18)', 'Class 12', 'high'],
  ['d- and f-Block Elements', 'Class 12', 'high'],
  ['Coordination Compounds', 'Class 12', 'high'],
  ['Haloalkanes and Haloarenes', 'Class 12', 'high'],
  ['Alcohols, Phenols and Ethers', 'Class 12', 'high'],
  ['Aldehydes, Ketones and Carboxylic Acids', 'Class 12', 'high'],
  ['Organic Compounds Containing Nitrogen (Amines & Diazonium)', 'Class 12', 'high'],
  ['Biomolecules', 'Class 12', 'medium'],
  ['Polymers', 'Class 12', 'medium'],
  ['Chemistry in Everyday Life', 'Class 12', 'medium'],
];

const LPUNEST_MATHS: ChapterSeed[] = [
  ['Sets, Relations and Functions', 'Class 11', 'core'],
  ['Trigonometric Functions & Equations', 'Class 11', 'high'],
  ['Complex Numbers and Quadratic Equations', 'Class 11', 'high'],
  ['Permutations and Combinations', 'Class 11', 'high'],
  ['Mathematical Induction', 'Class 11', 'medium'],
  ['Binomial Theorem', 'Class 11', 'high'],
  ['Sequences and Series (AP, GP, HP)', 'Class 11', 'high'],
  ['Straight Lines', 'Class 11', 'high'],
  ['Circles', 'Class 11', 'high'],
  ['Conic Sections (Parabola, Ellipse, Hyperbola)', 'Class 11', 'high'],
  ['Limits and Derivatives', 'Class 11', 'high'],
  ['Mathematical Reasoning', 'Class 11', 'medium'],
  ['Statistics', 'Class 11', 'medium'],
  ['Inverse Trigonometric Functions', 'Class 12', 'medium'],
  ['Matrices', 'Class 12', 'high'],
  ['Determinants', 'Class 12', 'high'],
  ['Continuity and Differentiability', 'Class 12', 'high'],
  ['Applications of Derivatives', 'Class 12', 'high'],
  ['Integral Calculus (Indefinite & Definite)', 'Class 12', 'high'],
  ['Applications of Integrals (Area Under Curves)', 'Class 12', 'high'],
  ['Differential Equations', 'Class 12', 'high'],
  ['Vector Algebra', 'Class 12', 'high'],
  ['Three-Dimensional Geometry', 'Class 12', 'high'],
  ['Probability and Bayes Theorem', 'Class 12', 'high'],
];

const LPUNEST_ENGLISH: ChapterSeed[] = [
  ['Grammar, Tenses & Subject-Verb Agreement', 'General', 'high'],
  ['Articles, Prepositions, Determiners & Modals', 'General', 'core'],
  ['Active/Passive Voice & Direct/Indirect Speech', 'General', 'medium'],
  ['Sentence Correction, Error Spotting & Para-Jumbles', 'General', 'high'],
  ['Vocabulary (Synonyms, Antonyms, Idioms & One-Word)', 'General', 'high'],
  ['Reading Comprehension Passages & Inference', 'General', 'high'],
];

const LPUNEST_APTITUDE: ChapterSeed[] = [
  ['Number Systems, Percentages & Profit/Loss', 'General', 'medium'],
  ['Ratios, Averages, Time-Work & Speed-Distance', 'General', 'medium'],
  ['Coding-Decoding, Blood Relations & Series', 'General', 'medium'],
  ['Syllogism, Seating & Data Interpretation', 'General', 'medium'],
];

// ─────────────────────────────────────────────────────────────────────────────
// 4. GECET (Full PCM CET Blueprint — note Goa GCET → JEE Main; GEU GECET separate)
// ─────────────────────────────────────────────────────────────────────────────
const GECET_PHYSICS: ChapterSeed[] = [
  ['Units and Measurements', 'Class 11', 'core', 'Verify against latest target state/university brochure'],
  ['Motion in a Straight Line', 'Class 11', 'high'],
  ['Motion in a Plane', 'Class 11', 'high'],
  ['Laws of Motion', 'Class 11', 'high'],
  ['Work, Energy and Power', 'Class 11', 'high'],
  ['System of Particles and Rotational Motion', 'Class 11', 'high'],
  ['Gravitation', 'Class 11', 'medium'],
  ['Mechanical Properties of Solids', 'Class 11', 'medium'],
  ['Mechanical Properties of Fluids', 'Class 11', 'medium'],
  ['Thermal Properties of Matter', 'Class 11', 'medium'],
  ['Thermodynamics', 'Class 11', 'high'],
  ['Kinetic Theory of Gases', 'Class 11', 'medium'],
  ['Oscillations', 'Class 11', 'high'],
  ['Waves', 'Class 11', 'high'],
  ['Electric Charges and Fields', 'Class 12', 'high'],
  ['Electrostatic Potential and Capacitance', 'Class 12', 'high'],
  ['Current Electricity', 'Class 12', 'high'],
  ['Moving Charges and Magnetism', 'Class 12', 'high'],
  ['Magnetism and Matter', 'Class 12', 'medium'],
  ['Electromagnetic Induction', 'Class 12', 'high'],
  ['Alternating Current', 'Class 12', 'high'],
  ['Electromagnetic Waves', 'Class 12', 'medium'],
  ['Ray Optics and Optical Instruments', 'Class 12', 'high'],
  ['Wave Optics', 'Class 12', 'high'],
  ['Dual Nature of Radiation and Matter', 'Class 12', 'high'],
  ['Atoms', 'Class 12', 'high'],
  ['Nuclei', 'Class 12', 'high'],
  ['Semiconductor Electronics', 'Class 12', 'high'],
  ['Experimental Skills', 'Class 12', 'medium', 'Required if preparing via JEE Main route (Goa B.E.)'],
  ['Communication Systems', 'Class 12', 'medium', 'Removed from JEE Main; verify if retained in target brochure'],
];

const GECET_CHEMISTRY: ChapterSeed[] = [
  ['Some Basic Concepts of Chemistry', 'Class 11', 'high'],
  ['Structure of Atom', 'Class 11', 'high'],
  ['Classification of Elements and Periodicity', 'Class 11', 'core'],
  ['Chemical Bonding and Molecular Structure', 'Class 11', 'high'],
  ['States of Matter', 'Class 11', 'medium'],
  ['Chemical Thermodynamics', 'Class 11', 'high'],
  ['Equilibrium', 'Class 11', 'high'],
  ['Redox Reactions', 'Class 11', 'core'],
  ['Hydrogen', 'Class 11', 'medium'],
  ['s-Block Elements', 'Class 11', 'medium'],
  ['p-Block Elements (Groups 13 & 14)', 'Class 11', 'medium'],
  ['Environmental Chemistry', 'Class 11', 'medium'],
  ['Purification and Characterisation of Organic Compounds', 'Class 11', 'medium'],
  ['Organic Chemistry — Basic Principles', 'Class 11', 'high'],
  ['Hydrocarbons', 'Class 11', 'high'],
  ['Solid State', 'Class 12', 'medium'],
  ['Solutions', 'Class 12', 'high'],
  ['Electrochemistry', 'Class 12', 'high'],
  ['Chemical Kinetics', 'Class 12', 'high'],
  ['Surface Chemistry', 'Class 12', 'medium'],
  ['Isolation of Elements (Metallurgy)', 'Class 12', 'medium'],
  ['p-Block Elements (Groups 15–18)', 'Class 12', 'high'],
  ['d- and f-Block Elements', 'Class 12', 'high'],
  ['Coordination Compounds', 'Class 12', 'high'],
  ['Haloalkanes and Haloarenes', 'Class 12', 'high'],
  ['Alcohols, Phenols and Ethers', 'Class 12', 'high'],
  ['Aldehydes, Ketones and Carboxylic Acids', 'Class 12', 'high'],
  ['Organic Compounds Containing Nitrogen', 'Class 12', 'high'],
  ['Biomolecules', 'Class 12', 'medium'],
  ['Polymers', 'Class 12', 'medium'],
  ['Chemistry in Everyday Life', 'Class 12', 'medium'],
  ['Principles Related to Practical Chemistry', 'Class 12', 'medium', 'Required for JEE Main route (Goa B.E.)'],
];

const GECET_MATHS: ChapterSeed[] = [
  ['Sets, Relations and Functions', 'Class 11', 'core'],
  ['Trigonometric Functions', 'Class 11', 'high'],
  ['Complex Numbers and Quadratic Equations', 'Class 11', 'high'],
  ['Linear Inequalities', 'Class 11', 'core'],
  ['Permutations and Combinations', 'Class 11', 'high'],
  ['Mathematical Induction', 'Class 11', 'medium'],
  ['Binomial Theorem', 'Class 11', 'high'],
  ['Sequences and Series', 'Class 11', 'high'],
  ['Straight Lines', 'Class 11', 'high'],
  ['Circles & Conic Sections', 'Class 11', 'high'],
  ['Limits and Derivatives', 'Class 11', 'high'],
  ['Mathematical Reasoning', 'Class 11', 'medium'],
  ['Statistics', 'Class 11', 'medium'],
  ['Relations, Functions & Inverse Trigonometry', 'Class 12', 'core'],
  ['Matrices and Determinants', 'Class 12', 'high'],
  ['Continuity and Differentiability', 'Class 12', 'high'],
  ['Applications of Derivatives', 'Class 12', 'high'],
  ['Indefinite and Definite Integrals', 'Class 12', 'high'],
  ['Applications of Integrals (Area Under Curves)', 'Class 12', 'high'],
  ['Differential Equations', 'Class 12', 'high'],
  ['Vector Algebra', 'Class 12', 'high'],
  ['Three-Dimensional Geometry', 'Class 12', 'high'],
  ['Linear Programming', 'Class 12', 'medium'],
  ['Probability', 'Class 12', 'high'],
];

// ─────────────────────────────────────────────────────────────────────────────
// 5. AEEE (Complete Amrita B.Tech PCM + English + Quantitative Aptitude)
// ─────────────────────────────────────────────────────────────────────────────
const AEEE_PHYSICS: ChapterSeed[] = [
  ['Units, Dimensions and Measurements', 'Class 11', 'core'],
  ['Kinematics — Motion in a Straight Line', 'Class 11', 'high'],
  ['Motion in a Plane (Projectile & Circular Motion)', 'Class 11', 'high'],
  ['Laws of Motion and Friction', 'Class 11', 'high'],
  ['Work, Energy, Power and Collisions', 'Class 11', 'high'],
  ['Rotational Motion & Moment of Inertia', 'Class 11', 'high'],
  ['Gravitation', 'Class 11', 'medium'],
  ['Mechanical Properties of Solids', 'Class 11', 'medium'],
  ['Mechanical Properties of Fluids', 'Class 11', 'medium'],
  ['Heat, Calorimetry & Thermal Properties', 'Class 11', 'medium'],
  ['Thermodynamics (incl. Carnot Engine)', 'Class 11', 'high'],
  ['Kinetic Theory of Gases', 'Class 11', 'medium'],
  ['Oscillations (SHM)', 'Class 11', 'high'],
  ['Waves (incl. Doppler Effect)', 'Class 11', 'high'],
  ['Electrostatics and Capacitors', 'Class 12', 'high'],
  ['Current Electricity (incl. Potentiometer)', 'Class 12', 'high'],
  ['Magnetic Effects of Current and Magnetism', 'Class 12', 'high'],
  ['Magnetism and Matter', 'Class 12', 'medium'],
  ['Electromagnetic Induction & Alternating Current', 'Class 12', 'high'],
  ['Electromagnetic Waves', 'Class 12', 'medium'],
  ['Ray Optics and Optical Instruments', 'Class 12', 'high'],
  ['Wave Optics', 'Class 12', 'high'],
  ['Dual Nature of Matter and Radiation', 'Class 12', 'high'],
  ['Atoms', 'Class 12', 'high'],
  ['Nuclei & Radioactivity', 'Class 12', 'high'],
  ['Semiconductor Devices, Transistors & Logic Gates', 'Class 12', 'high'],
];

const AEEE_CHEMISTRY: ChapterSeed[] = [
  ['Basic Concepts of Chemistry (Mole Concept)', 'Class 11', 'high'],
  ['Atomic Structure', 'Class 11', 'high'],
  ['Classification of Elements and Periodicity', 'Class 11', 'core'],
  ['Chemical Bonding and Molecular Structure', 'Class 11', 'high'],
  ['States of Matter (Gases and Liquids)', 'Class 11', 'medium'],
  ['Chemical Thermodynamics', 'Class 11', 'high'],
  ['Equilibrium (Chemical & Ionic)', 'Class 11', 'high'],
  ['Redox Reactions', 'Class 11', 'core'],
  ['Hydrogen', 'Class 11', 'medium'],
  ['s-Block Elements', 'Class 11', 'medium'],
  ['p-Block Elements (Groups 13 & 14)', 'Class 11', 'medium'],
  ['Environmental Chemistry', 'Class 11', 'medium'],
  ['Purification and Characterisation of Organic Compounds', 'Class 11', 'medium'],
  ['Organic Chemistry — Basic Principles & Techniques', 'Class 11', 'high'],
  ['Hydrocarbons', 'Class 11', 'high'],
  ['Solid State', 'Class 12', 'medium'],
  ['Solutions', 'Class 12', 'high'],
  ['Electrochemistry', 'Class 12', 'high'],
  ['Chemical Kinetics', 'Class 12', 'high'],
  ['Surface Chemistry', 'Class 12', 'medium'],
  ['General Principles of Isolation of Elements (Metallurgy)', 'Class 12', 'medium'],
  ['p-Block Elements (Groups 15–18)', 'Class 12', 'high'],
  ['d- and f-Block Elements', 'Class 12', 'high'],
  ['Coordination Compounds', 'Class 12', 'high'],
  ['Haloalkanes and Haloarenes', 'Class 12', 'high'],
  ['Alcohols, Phenols and Ethers', 'Class 12', 'high'],
  ['Aldehydes, Ketones and Carboxylic Acids', 'Class 12', 'high'],
  ['Amines and Diazonium Salts', 'Class 12', 'high'],
  ['Biomolecules', 'Class 12', 'medium'],
  ['Polymers', 'Class 12', 'medium'],
  ['Chemistry in Everyday Life', 'Class 12', 'medium'],
];

const AEEE_MATHS: ChapterSeed[] = [
  ['Sets, Relations and Functions', 'Class 11', 'core', 'Official AEEE Unit 1 — equivalence, one-one, onto & composition'],
  ['Complex Numbers', 'Class 11', 'high'],
  ['Quadratic Equations', 'Class 11', 'high'],
  ['Linear Inequalities', 'Class 11', 'core'],
  ['Permutations and Combinations', 'Class 11', 'high'],
  ['Binomial Theorem', 'Class 11', 'high'],
  ['Sequences and Series (AP, GP & AM-GM)', 'Class 11', 'high'],
  ['Trigonometric Functions, Equations & Heights/Distances', 'Class 11', 'high'],
  ['Straight Lines', 'Class 11', 'high'],
  ['Circles', 'Class 11', 'high'],
  ['Conic Sections (Parabola, Ellipse, Hyperbola)', 'Class 11', 'high'],
  ['Limits and Derivatives', 'Class 11', 'high'],
  ['Mathematical Reasoning', 'Class 11', 'medium', 'Official AEEE Unit 17 — logical statements & truth tables'],
  ['Measures of Central Tendency & Dispersion (Statistics)', 'Class 11', 'high'],
  ['Inverse Trigonometric Functions', 'Class 12', 'medium'],
  ['Matrices', 'Class 12', 'high'],
  ['Determinants', 'Class 12', 'high'],
  ['Continuity and Differentiability', 'Class 12', 'high'],
  ['Applications of Derivatives (Rolle & LMVT included)', 'Class 12', 'high'],
  ['Integral Calculus (Indefinite & Definite)', 'Class 12', 'high'],
  ['Area Under Simple Curves', 'Class 12', 'high'],
  ['Differential Equations', 'Class 12', 'high'],
  ['Three-Dimensional Geometry (Lines & Planes)', 'Class 12', 'high'],
  ['Vector Algebra (incl. STP & VTP)', 'Class 12', 'high'],
  ['Probability (Bayes, Binomial & Poisson Distributions)', 'Class 12', 'high'],
];

const AEEE_ENGLISH: ChapterSeed[] = [
  ['Reading Comprehension & Inference', 'General', 'high'],
  ['Grammar, Subject-Verb Agreement, Tenses & Modifiers', 'General', 'high'],
  ['Active/Passive Voice & Direct/Indirect Speech', 'General', 'medium'],
  ['Vocabulary, Synonyms, Antonyms, Idioms & One-Word', 'General', 'core'],
  ['Error Spotting, Sentence Correction & Para-Jumbles', 'General', 'high'],
];

const AEEE_APTITUDE: ChapterSeed[] = [
  ['Number Systems, LCM/HCF & Simplification', 'General', 'high'],
  ['Percentages, Profit-Loss, Discount & SI/CI', 'General', 'high'],
  ['Ratio, Proportion, Averages, Mixtures & Alligations', 'General', 'medium'],
  ['Time-Work, Pipes-Cisterns, Trains, Boats & Speed-Distance', 'General', 'high'],
  ['Basic Permutations, Probability & Data Interpretation', 'General', 'high'],
  ['Logical Number/Letter Series, Blood Relations & Directions', 'General', 'medium'],
];

// ─────────────────────────────────────────────────────────────────────────────
// 6. CUCET (Complete Chandigarh University Non-Medical PCM + English + Aptitude)
// ─────────────────────────────────────────────────────────────────────────────
const CUCET_PHYSICS: ChapterSeed[] = [
  ['Units and Measurements', 'Class 11', 'core'],
  ['Motion in a Straight Line', 'Class 11', 'high'],
  ['Motion in a Plane (Vectors & Projectile)', 'Class 11', 'high'],
  ['Laws of Motion', 'Class 11', 'high'],
  ['Work, Power and Energy', 'Class 11', 'high'],
  ['System of Particles and Rotational Motion', 'Class 11', 'high'],
  ['Gravitation', 'Class 11', 'medium'],
  ['Mechanical Properties of Solids', 'Class 11', 'medium'],
  ['Mechanical Properties of Fluids', 'Class 11', 'medium'],
  ['Thermal Properties of Matter', 'Class 11', 'medium'],
  ['Thermodynamics', 'Class 11', 'high'],
  ['Kinetic Theory of Gases', 'Class 11', 'medium'],
  ['Oscillations (SHM)', 'Class 11', 'high'],
  ['Waves (incl. Doppler Effect)', 'Class 11', 'high'],
  ['Electrostatics and Capacitance', 'Class 12', 'high'],
  ['Current Electricity (incl. Potentiometer)', 'Class 12', 'high'],
  ['Magnetic Effects of Current and Magnetism', 'Class 12', 'high'],
  ['Magnetism and Matter', 'Class 12', 'medium'],
  ['Electromagnetic Induction & Alternating Currents', 'Class 12', 'high'],
  ['Electromagnetic Waves', 'Class 12', 'medium'],
  ['Ray Optics and Optical Instruments', 'Class 12', 'high'],
  ['Wave Optics', 'Class 12', 'high'],
  ['Dual Nature of Radiation and Matter', 'Class 12', 'high'],
  ['Atoms and Nuclei', 'Class 12', 'high'],
  ['Semiconductor Electronics', 'Class 12', 'high'],
  ['Communication Systems', 'Class 12', 'medium'],
];

const CUCET_CHEMISTRY: ChapterSeed[] = [
  ['Some Basic Concepts of Chemistry', 'Class 11', 'high'],
  ['Atomic Structure', 'Class 11', 'high'],
  ['Classification of Elements and Periodicity', 'Class 11', 'core'],
  ['Chemical Bonding and Molecular Structure', 'Class 11', 'high'],
  ['States of Matter (Gases & Liquids)', 'Class 11', 'medium'],
  ['Chemical Thermodynamics', 'Class 11', 'high'],
  ['Equilibrium (Chemical & Ionic)', 'Class 11', 'high'],
  ['Redox Reactions', 'Class 11', 'core'],
  ['Hydrogen', 'Class 11', 'medium'],
  ['s-Block Elements', 'Class 11', 'medium'],
  ['p-Block Elements (Groups 13 & 14)', 'Class 11', 'medium'],
  ['Environmental Chemistry', 'Class 11', 'medium'],
  ['Purification and Characterisation of Organic Compounds', 'Class 11', 'medium'],
  ['General Organic Chemistry (GOC) & Isomerism', 'Class 11', 'high'],
  ['Hydrocarbons', 'Class 11', 'high'],
  ['Solid State', 'Class 12', 'medium'],
  ['Solutions and Colligative Properties', 'Class 12', 'high'],
  ['Electrochemistry', 'Class 12', 'high'],
  ['Chemical Kinetics', 'Class 12', 'high'],
  ['Surface Chemistry', 'Class 12', 'medium'],
  ['General Principles of Isolation of Elements (Metallurgy)', 'Class 12', 'medium'],
  ['p-Block Elements (Groups 15–18)', 'Class 12', 'high'],
  ['d- and f-Block Elements', 'Class 12', 'high'],
  ['Coordination Compounds', 'Class 12', 'high'],
  ['Haloalkanes and Haloarenes', 'Class 12', 'high'],
  ['Alcohols, Phenols and Ethers', 'Class 12', 'high'],
  ['Aldehydes, Ketones and Carboxylic Acids', 'Class 12', 'high'],
  ['Organic Compounds Containing Nitrogen (Amines)', 'Class 12', 'high'],
  ['Biomolecules', 'Class 12', 'medium'],
  ['Polymers', 'Class 12', 'medium'],
  ['Chemistry in Everyday Life', 'Class 12', 'medium'],
];

const CUCET_MATHS: ChapterSeed[] = [
  ['Sets, Relations and Functions', 'Class 11', 'core'],
  ['Trigonometric Functions & Heights/Distances', 'Class 11', 'high'],
  ['Complex Numbers and Quadratic Equations', 'Class 11', 'high'],
  ['Permutations and Combinations', 'Class 11', 'high'],
  ['Mathematical Induction', 'Class 11', 'medium'],
  ['Binomial Theorem', 'Class 11', 'high'],
  ['Sequences and Series (AP, GP & HP)', 'Class 11', 'high'],
  ['Straight Lines', 'Class 11', 'high'],
  ['Circles', 'Class 11', 'high'],
  ['Conic Sections (Parabola, Ellipse, Hyperbola)', 'Class 11', 'high'],
  ['Limits and Derivatives', 'Class 11', 'high'],
  ['Statistics (Mean, Median, Mode & Dispersion)', 'Class 11', 'medium'],
  ['Inverse Trigonometric Functions', 'Class 12', 'medium'],
  ['Matrices and Determinants', 'Class 12', 'high'],
  ['Continuity and Differentiability', 'Class 12', 'high'],
  ['Applications of Derivatives', 'Class 12', 'high'],
  ['Indefinite and Definite Integrals', 'Class 12', 'high'],
  ['Applications of Integrals (Area Under Curves)', 'Class 12', 'high'],
  ['Differential Equations', 'Class 12', 'high'],
  ['Vector Algebra', 'Class 12', 'high'],
  ['Three-Dimensional Geometry (Lines & Planes)', 'Class 12', 'high'],
  ['Probability (Conditional, Bayes & Distributions)', 'Class 12', 'high'],
  ['Statics and Dynamics Basics', 'Class 12', 'medium'],
];

const CUCET_ENGLISH: ChapterSeed[] = [
  ['Reading Comprehension', 'General', 'high'],
  ['Grammar & Usage (Tenses, Voice, Speech)', 'General', 'high'],
  ['Vocabulary, Analogies & Spelling', 'General', 'core'],
  ['Idioms, Phrases & Verbal Ability', 'General', 'medium'],
  ['Sentence Correction & Jumbled Sentences', 'General', 'high'],
];

const CUCET_APTITUDE: ChapterSeed[] = [
  ['Number Systems, Percentages & Ratios', 'General', 'high'],
  ['Profit-Loss, SI/CI & Averages', 'General', 'high'],
  ['Time & Work and Time, Speed & Distance', 'General', 'high'],
  ['Series Completion & Coding-Decoding', 'General', 'high'],
  ['Blood Relations, Directions & Seating Puzzles', 'General', 'medium'],
  ['Syllogism & Non-Verbal Reasoning', 'General', 'medium'],
  ['Data Interpretation (Charts, Graphs & Tables)', 'General', 'high'],
];

// ─────────────────────────────────────────────────────────────────────────────
// 7. MET (Complete Manipal B.Tech CBSE 11–12 PCM + English, zero omissions)
// ─────────────────────────────────────────────────────────────────────────────
const MET_PHYSICS: ChapterSeed[] = [
  ['Physical World and Measurement', 'Class 11', 'core'],
  ['Motion in a Straight Line', 'Class 11', 'high'],
  ['Motion in a Plane (Vectors, Projectile & Circular)', 'Class 11', 'high'],
  ['Laws of Motion', 'Class 11', 'high'],
  ['Work, Energy and Power', 'Class 11', 'high'],
  ['System of Particles and Rotational Motion', 'Class 11', 'high'],
  ['Gravitation', 'Class 11', 'medium'],
  ['Mechanical Properties of Solids', 'Class 11', 'medium'],
  ['Mechanical Properties of Fluids', 'Class 11', 'medium'],
  ['Thermal Properties of Matter & Heat Transfer', 'Class 11', 'medium'],
  ['Thermodynamics', 'Class 11', 'high'],
  ['Kinetic Theory of Gases', 'Class 11', 'medium'],
  ['Oscillations (SHM)', 'Class 11', 'high'],
  ['Waves (incl. Beats & Doppler Effect)', 'Class 11', 'high'],
  ['Electric Charges and Fields', 'Class 12', 'high'],
  ['Electrostatic Potential and Capacitance (incl. Van de Graaff)', 'Class 12', 'high'],
  ['Current Electricity (incl. Meter Bridge & Potentiometer)', 'Class 12', 'high'],
  ['Moving Charges and Magnetism', 'Class 12', 'high'],
  ['Magnetism and Matter', 'Class 12', 'medium'],
  ['Electromagnetic Induction', 'Class 12', 'high'],
  ['Alternating Currents', 'Class 12', 'high'],
  ['Electromagnetic Waves', 'Class 12', 'medium'],
  ['Ray Optics and Optical Instruments', 'Class 12', 'high'],
  ['Wave Optics', 'Class 12', 'high'],
  ['Dual Nature of Radiation and Matter (incl. Davisson-Germer)', 'Class 12', 'high'],
  ['Atoms', 'Class 12', 'high'],
  ['Nuclei & Radioactivity', 'Class 12', 'high'],
  ['Electronic Devices (Diodes, Transistors & Logic Gates)', 'Class 12', 'high'],
];

const MET_CHEMISTRY: ChapterSeed[] = [
  ['Some Basic Concepts of Chemistry', 'Class 11', 'high'],
  ['Structure of Atom', 'Class 11', 'high'],
  ['Classification of Elements and Periodicity', 'Class 11', 'core'],
  ['Chemical Bonding and Molecular Structure', 'Class 11', 'high'],
  ['States of Matter (Gases and Liquids)', 'Class 11', 'medium'],
  ['Thermodynamics', 'Class 11', 'high'],
  ['Equilibrium', 'Class 11', 'high'],
  ['Redox Reactions', 'Class 11', 'core'],
  ['Hydrogen', 'Class 11', 'medium'],
  ['s-Block Elements (Groups 1 & 2)', 'Class 11', 'medium'],
  ['p-Block Elements (Groups 13 & 14)', 'Class 11', 'medium'],
  ['Environmental Chemistry', 'Class 11', 'medium'],
  ['Organic Chemistry — Basic Principles & Techniques', 'Class 11', 'high'],
  ['Hydrocarbons', 'Class 11', 'high'],
  ['Solid State', 'Class 12', 'medium'],
  ['Solutions', 'Class 12', 'high'],
  ['Electrochemistry', 'Class 12', 'high'],
  ['Chemical Kinetics', 'Class 12', 'high'],
  ['Surface Chemistry', 'Class 12', 'medium'],
  ['General Principles and Processes of Isolation of Elements', 'Class 12', 'medium'],
  ['p-Block Elements (Groups 15–18)', 'Class 12', 'high'],
  ['d- and f-Block Elements', 'Class 12', 'high'],
  ['Coordination Compounds', 'Class 12', 'high'],
  ['Haloalkanes and Haloarenes', 'Class 12', 'high'],
  ['Alcohols, Phenols and Ethers', 'Class 12', 'high'],
  ['Aldehydes, Ketones and Carboxylic Acids', 'Class 12', 'high'],
  ['Organic Compounds Containing Nitrogen (Amines & Diazonium)', 'Class 12', 'high'],
  ['Biomolecules', 'Class 12', 'medium'],
  ['Polymers', 'Class 12', 'medium'],
  ['Chemistry in Everyday Life', 'Class 12', 'medium'],
];

const MET_MATHS: ChapterSeed[] = [
  ['Sets, Relations and Functions', 'Class 11', 'core'],
  ['Trigonometric Functions & Equations', 'Class 11', 'high'],
  ['Complex Numbers and Quadratic Equations', 'Class 11', 'high'],
  ['Permutations and Combinations', 'Class 11', 'high'],
  ['Mathematical Induction', 'Class 11', 'medium'],
  ['Binomial Theorem', 'Class 11', 'high'],
  ['Sequences and Series (AP, GP & HP)', 'Class 11', 'high'],
  ['Straight Lines', 'Class 11', 'high'],
  ['Circles', 'Class 11', 'high'],
  ['Conic Sections (Parabola, Ellipse & Hyperbola)', 'Class 11', 'high'],
  ['Limits and Derivatives', 'Class 11', 'high'],
  ['Statistics (Mean Deviation, Variance & SD)', 'Class 11', 'medium'],
  ['Inverse Trigonometric Functions', 'Class 12', 'medium'],
  ['Matrices', 'Class 12', 'high'],
  ['Determinants', 'Class 12', 'high'],
  ['Continuity and Differentiability (incl. Rolle & LMVT)', 'Class 12', 'high'],
  ['Applications of Derivatives', 'Class 12', 'high'],
  ['Indefinite and Definite Integrals', 'Class 12', 'high'],
  ['Applications of Integrals (Area Under Curves)', 'Class 12', 'high'],
  ['Differential Equations', 'Class 12', 'high'],
  ['Vector Algebra', 'Class 12', 'high'],
  ['Three-Dimensional Geometry (Lines & Planes)', 'Class 12', 'high'],
  ['Probability and Distributions', 'Class 12', 'high'],
];

const MET_ENGLISH: ChapterSeed[] = [
  ['Reading Comprehension', 'General', 'high'],
  ['Grammar & Usage (SVA, Tenses, Voice, Speech & Modals)', 'General', 'high'],
  ['Error Spotting & Sentence Correction', 'General', 'high'],
  ['Vocabulary (Synonyms, Antonyms, Homophones, Idioms & One-Word)', 'General', 'core'],
  ['Sentence Structuring & Jumbled Paragraphs', 'General', 'high'],
];

export const EXAM_CHAPTERS: Record<ExamId, ChapterDefinition[]> = {
  JEE_MAIN: [
    ...buildExamChapters('JEE_MAIN', 'Physics', 'phy', JEE_MAIN_PHYSICS, 1),
    ...buildExamChapters('JEE_MAIN', 'Chemistry', 'che', JEE_MAIN_CHEMISTRY, 100),
    ...buildExamChapters('JEE_MAIN', 'Mathematics', 'mat', JEE_MAIN_MATHS, 200),
  ],
  KIITEE: [
    ...buildExamChapters('KIITEE', 'Physics', 'phy', KIITEE_PHYSICS, 1),
    ...buildExamChapters('KIITEE', 'Chemistry', 'che', KIITEE_CHEMISTRY, 100),
    ...buildExamChapters('KIITEE', 'Mathematics', 'mat', KIITEE_MATHS, 200),
  ],
  LPUNEST: [
    ...buildExamChapters('LPUNEST', 'Physics', 'phy', LPUNEST_PHYSICS, 1),
    ...buildExamChapters('LPUNEST', 'Chemistry', 'che', LPUNEST_CHEMISTRY, 100),
    ...buildExamChapters('LPUNEST', 'Mathematics', 'mat', LPUNEST_MATHS, 200),
    ...buildExamChapters('LPUNEST', 'English', 'eng', LPUNEST_ENGLISH, 300),
    ...buildExamChapters('LPUNEST', 'Aptitude', 'apt', LPUNEST_APTITUDE, 400),
  ],
  GECET: [
    ...buildExamChapters('GECET', 'Physics', 'phy', GECET_PHYSICS, 1),
    ...buildExamChapters('GECET', 'Chemistry', 'che', GECET_CHEMISTRY, 100),
    ...buildExamChapters('GECET', 'Mathematics', 'mat', GECET_MATHS, 200),
  ],
  AEEE: [
    ...buildExamChapters('AEEE', 'Physics', 'phy', AEEE_PHYSICS, 1),
    ...buildExamChapters('AEEE', 'Chemistry', 'che', AEEE_CHEMISTRY, 100),
    ...buildExamChapters('AEEE', 'Mathematics', 'mat', AEEE_MATHS, 200),
    ...buildExamChapters('AEEE', 'English', 'eng', AEEE_ENGLISH, 300),
    ...buildExamChapters('AEEE', 'Aptitude', 'apt', AEEE_APTITUDE, 400),
  ],
  CUCET: [
    ...buildExamChapters('CUCET', 'Physics', 'phy', CUCET_PHYSICS, 1),
    ...buildExamChapters('CUCET', 'Chemistry', 'che', CUCET_CHEMISTRY, 100),
    ...buildExamChapters('CUCET', 'Mathematics', 'mat', CUCET_MATHS, 200),
    ...buildExamChapters('CUCET', 'English', 'eng', CUCET_ENGLISH, 300),
    ...buildExamChapters('CUCET', 'Aptitude', 'apt', CUCET_APTITUDE, 400),
  ],
  MET: [
    ...buildExamChapters('MET', 'Physics', 'phy', MET_PHYSICS, 1),
    ...buildExamChapters('MET', 'Chemistry', 'che', MET_CHEMISTRY, 100),
    ...buildExamChapters('MET', 'Mathematics', 'mat', MET_MATHS, 200),
    ...buildExamChapters('MET', 'English', 'eng', MET_ENGLISH, 300),
  ],
};

// Evidence builders for honest cross-exam syllabus verification
const makePcmEvidence = (
  topic: string,
  omittedExams: Partial<Record<ExamId, string>> = {}
): ExamCoverageEntry[] => {
  const sources: Record<ExamId, { source: string; baseNote: string }> = {
    JEE_MAIN: {
      source: 'jeemain.nta.nic.in (NTA Paper 1)',
      baseNote: `${topic} is included in the official NTA JEE Main Paper 1 syllabus.`,
    },
    KIITEE: {
      source: 'kiit.ac.in (Appendix I & II PCM)',
      baseNote: `${topic} appears in the KIITEE PCM syllabus units.`,
    },
    LPUNEST: {
      source: 'lpu.in (NCERT 11–12 B.Tech syllabus)',
      baseNote: `${topic} is included in the LPUNEST B.Tech subject outline.`,
    },
    GECET: {
      source: 'Official 2027 unified notice unverified',
      baseNote:
        'Not confirmed independently for 2027. Note: DTE Goa shifted B.Tech admissions to JEE Main; Graphic Era runs GECET separately.',
    },
    AEEE: {
      source: 'amrita.edu (AEEE B.Tech syllabus)',
      baseNote: `${topic} is part of the published AEEE Class 11–12 syllabus.`,
    },
    CUCET: {
      source: 'cuchd.in (10+2 Non-Medical track)',
      baseNote: `${topic} aligns with the CUCET Non-Medical engineering syllabus.`,
    },
    MET: {
      source: 'manipal.edu (MAHE B.Tech syllabus)',
      baseNote: `${topic} is covered under the MET NCERT-based syllabus.`,
    },
  };

  return ALL_EXAM_IDS.map((examId) => {
    if (examId === 'GECET') {
      return {
        examId,
        status: 'unverified',
        evidence: sources[examId].baseNote,
        source: sources[examId].source,
      };
    }
    if (omittedExams[examId]) {
      return {
        examId,
        status: 'omitted_or_variant',
        evidence: omittedExams[examId]!,
        source: sources[examId].source,
      };
    }
    return {
      examId,
      status: 'confirmed',
      evidence: sources[examId].baseNote,
      source: sources[examId].source,
    };
  });
};

type CommonSeed = {
  title: string;
  priority: PriorityLevel;
  omitted?: Partial<Record<ExamId, string>>;
  coverageStatus?: CommonChapterDefinition['coverageStatus'];
  summary?: string;
};

const makeCommonPcm = (
  subject: PcmSubjectId,
  classLevel: 'Class 11' | 'Class 12',
  prefix: string,
  seeds: CommonSeed[],
  startOrder: number
): CommonChapterDefinition[] =>
  seeds.map((item, idx) => {
    const omittedCount = item.omitted ? Object.keys(item.omitted).length : 0;
    const verifiedTotal = 6; // JEE Main, KIITEE, LPUNEST, AEEE, CUCET, MET (GECET unverified)
    const coverageStatus =
      item.coverageStatus ?? (omittedCount >= 2 ? 'selected_exams' : 'most_exams');
    const summary =
      item.summary ??
      (omittedCount === 0
        ? 'Confirmed in 6 verified syllabuses (JEE Main, KIITEE, LPUNEST, AEEE, CUCET, MET); GECET 2027 unverified'
        : `Confirmed in ${verifiedTotal - omittedCount} of 6 verified syllabuses; check listed variations and GECET 2027`);

    return {
      id: `common-${prefix}-${String(idx + 1).padStart(2, '0')}`,
      code: `${String(idx + 1).padStart(2, '0')}`,
      title: item.title,
      subject,
      classLevel,
      priority: item.priority,
      order: startOrder + idx,
      coverageStatus,
      coverageSummary: summary,
      examCoverage: makePcmEvidence(item.title, item.omitted),
    };
  });

// Comprehensive 76-chapter Common Core PCM Priority Matrix (zero missing high-yield chapters)
export const COMMON_PCM_CHAPTERS: CommonChapterDefinition[] = [
  // Physics — Class 11 (14)
  ...makeCommonPcm('Physics', 'Class 11', 'p11', [
    { title: 'Units and Measurements', priority: 'core' },
    { title: 'Motion in a Straight Line', priority: 'high' },
    { title: 'Motion in a Plane', priority: 'high' },
    { title: 'Laws of Motion', priority: 'high' },
    { title: 'Work, Energy and Power', priority: 'high' },
    { title: 'System of Particles and Rotational Motion', priority: 'high' },
    { title: 'Gravitation', priority: 'medium' },
    { title: 'Mechanical Properties of Solids', priority: 'medium' },
    { title: 'Mechanical Properties of Fluids', priority: 'high' },
    { title: 'Thermal Properties of Matter', priority: 'medium' },
    { title: 'Thermodynamics', priority: 'high' },
    { title: 'Kinetic Theory of Gases', priority: 'high' },
    { title: 'Oscillations', priority: 'high' },
    { title: 'Waves', priority: 'high' },
  ], 1),

  // Physics — Class 12 (15)
  ...makeCommonPcm('Physics', 'Class 12', 'p12', [
    { title: 'Electric Charges and Fields', priority: 'high' },
    { title: 'Electrostatic Potential and Capacitance', priority: 'high' },
    { title: 'Current Electricity', priority: 'high' },
    { title: 'Moving Charges and Magnetism', priority: 'high' },
    { title: 'Magnetism and Matter', priority: 'medium' },
    { title: 'Electromagnetic Induction', priority: 'high' },
    { title: 'Alternating Current', priority: 'high' },
    { title: 'Electromagnetic Waves', priority: 'medium' },
    { title: 'Ray Optics and Optical Instruments', priority: 'high' },
    { title: 'Wave Optics', priority: 'high' },
    { title: 'Dual Nature of Radiation and Matter', priority: 'high' },
    { title: 'Atoms', priority: 'high' },
    { title: 'Nuclei', priority: 'high' },
    { title: 'Semiconductor Electronics', priority: 'high' },
    {
      title: 'Experimental Skills & Lab Instruments',
      priority: 'high',
      omitted: {
        LPUNEST: 'Not listed as a standalone unit; measuring instrument errors covered in Units & Measurements.',
        AEEE: 'Not separated as an independent chapter; covered inside Units & Measurements and Current Electricity.',
        CUCET: 'Not separated as an independent unit in CUCET brochure.',
        MET: 'Not separated as an independent unit; covered inside Measurement and Electricity units.',
      },
      coverageStatus: 'selected_exams',
      summary: 'Dedicated NTA Unit 20 in JEE Main & practical coverage in KIITEE — high JEE weightage',
    },
  ], 20),

  // Chemistry — Class 11 (10)
  ...makeCommonPcm('Chemistry', 'Class 11', 'c11', [
    { title: 'Some Basic Concepts of Chemistry — Mole Concept', priority: 'high' },
    { title: 'Atomic Structure', priority: 'high' },
    { title: 'Classification of Elements and Periodicity', priority: 'core' },
    { title: 'Chemical Bonding and Molecular Structure', priority: 'high' },
    { title: 'Chemical Thermodynamics', priority: 'high' },
    { title: 'Equilibrium', priority: 'high' },
    { title: 'Redox Reactions', priority: 'core' },
    {
      title: 'Purification and Characterisation of Organic Compounds',
      priority: 'medium',
      omitted: {
        MET: 'Integrated inside Basic Principles of Organic Chemistry rather than a standalone unit.',
      },
      summary: 'Confirmed in 5 of 6 verified syllabuses (integrated in MET); GECET 2027 unverified',
    },
    { title: 'Organic Chemistry — Basic Principles and Techniques', priority: 'high' },
    { title: 'Hydrocarbons', priority: 'high' },
  ], 100),

  // Chemistry — Class 12 (12)
  ...makeCommonPcm('Chemistry', 'Class 12', 'c12', [
    { title: 'Solutions', priority: 'high' },
    { title: 'Electrochemistry', priority: 'high' },
    { title: 'Chemical Kinetics', priority: 'high' },
    { title: 'p-Block Elements (Groups 13–18)', priority: 'high' },
    { title: 'd- and f-Block Elements', priority: 'high' },
    { title: 'Coordination Compounds', priority: 'high' },
    { title: 'Haloalkanes and Haloarenes', priority: 'high' },
    { title: 'Alcohols, Phenols and Ethers', priority: 'high' },
    { title: 'Aldehydes, Ketones and Carboxylic Acids', priority: 'high' },
    { title: 'Amines', priority: 'high' },
    { title: 'Biomolecules', priority: 'high' },
    {
      title: 'Principles Related to Practical Chemistry',
      priority: 'high',
      omitted: {
        KIITEE: 'Sub-topics appear across analytical/qualitative sections rather than a separate unit.',
        LPUNEST: 'Qualitative analysis integrated inside Purification & Characterization.',
        AEEE: 'Not listed as a separate standalone chapter in AEEE outline.',
        CUCET: 'Not listed as a separate standalone chapter in CUCET outline.',
        MET: 'Not listed as a separate standalone chapter in MET outline.',
      },
      coverageStatus: 'selected_exams',
      summary: 'Dedicated NTA Unit 20 in JEE Main — essential for salt analysis & titrations',
    },
  ], 120),

  // Mathematics — Class 11 (12)
  ...makeCommonPcm('Mathematics', 'Class 11', 'm11', [
    { title: 'Sets', priority: 'core' },
    { title: 'Relations and Functions', priority: 'core' },
    { title: 'Trigonometric Functions', priority: 'high' },
    { title: 'Complex Numbers and Quadratic Equations', priority: 'high' },
    { title: 'Permutations and Combinations', priority: 'high' },
    { title: 'Binomial Theorem', priority: 'high' },
    { title: 'Sequences and Series', priority: 'high' },
    { title: 'Straight Lines', priority: 'high' },
    { title: 'Conic Sections (Circles, Parabola, Ellipse, Hyperbola)', priority: 'high' },
    { title: 'Limits and Derivatives', priority: 'high' },
    { title: 'Statistics', priority: 'high' },
    { title: 'Probability', priority: 'high' },
  ], 200),

  // Mathematics — Class 12 (13)
  ...makeCommonPcm('Mathematics', 'Class 12', 'm12', [
    { title: 'Relations and Functions (Equivalence & Bijection)', priority: 'high' },
    { title: 'Inverse Trigonometric Functions', priority: 'high' },
    { title: 'Matrices', priority: 'high' },
    { title: 'Determinants', priority: 'high' },
    { title: 'Continuity and Differentiability', priority: 'high' },
    { title: 'Applications of Derivatives', priority: 'high' },
    { title: 'Integrals', priority: 'high' },
    { title: 'Applications of Integrals (Area Under Curves)', priority: 'high' },
    { title: 'Differential Equations', priority: 'high' },
    { title: 'Vector Algebra', priority: 'high' },
    { title: 'Three-Dimensional Geometry', priority: 'high' },
    {
      title: 'Linear Programming',
      priority: 'medium',
      omitted: {
        JEE_MAIN: 'Not included in the official NTA JEE Main Paper 1 syllabus.',
        LPUNEST: 'Omitted from published LPUNEST B.Tech Mathematics topic list.',
        AEEE: 'Not listed in published AEEE Mathematics topic list.',
        CUCET: 'Not listed in published CUCET Non-Medical Mathematics summary.',
        MET: 'Not listed in published MET Mathematics topic summary.',
      },
      coverageStatus: 'selected_exams',
      summary: 'Tested mainly in KIITEE & some state CETs — not in JEE Main Paper 1',
    },
    { title: 'Probability (Bayes Theorem & Distributions)', priority: 'high' },
  ], 220),
];

// Separate Non-PCM Common Section (English, Verbal Ability, Reasoning & Aptitude)
const makeNonPcmEvidence = (
  applicable: ExamId[],
  notes: Partial<Record<ExamId, string>>
): ExamCoverageEntry[] =>
  ALL_EXAM_IDS.map((examId) => {
    if (examId === 'GECET') {
      return {
        examId,
        status: 'unverified',
        evidence: 'Not typically listed in standard PCM CET blueprints; verify specific 2027 brochure.',
        source: 'Official 2027 notice unverified',
      };
    }
    if (applicable.includes(examId)) {
      return {
        examId,
        status: 'confirmed',
        evidence: notes[examId] ?? 'Included as a dedicated non-PCM section in published exam structure.',
        source: EXAMS.find((e) => e.id === examId)?.syllabusSource ?? '',
      };
    }
    return {
      examId,
      status: 'omitted_or_variant',
      evidence:
        examId === 'JEE_MAIN'
          ? 'JEE Main Paper 1 (B.E./B.Tech) covers only Physics, Chemistry, and Mathematics.'
          : examId === 'KIITEE'
            ? 'KIITEE regular B.Tech paper covers only Physics, Chemistry, and Mathematics.'
            : 'Not listed as a dedicated section in the published B.Tech structure.',
      source: EXAMS.find((e) => e.id === examId)?.syllabusSource ?? '',
    };
  });

export const COMMON_NON_PCM_CHAPTERS: CommonChapterDefinition[] = [
  {
    id: 'common-eng-01',
    code: 'E1',
    title: 'Reading Comprehension & Inference',
    subject: 'English',
    classLevel: 'General',
    priority: 'high',
    order: 301,
    isNonPcm: true,
    coverageStatus: 'most_exams',
    coverageSummary: 'Confirmed in LPUNEST, AEEE, CUCET & MET (not in JEE Main or KIITEE B.Tech)',
    examCoverage: makeNonPcmEvidence(['LPUNEST', 'AEEE', 'CUCET', 'MET'], {}),
  },
  {
    id: 'common-eng-02',
    code: 'E2',
    title: 'Grammar, Tenses & Subject-Verb Agreement',
    subject: 'English',
    classLevel: 'General',
    priority: 'high',
    order: 302,
    isNonPcm: true,
    coverageStatus: 'most_exams',
    coverageSummary: 'Confirmed in LPUNEST, AEEE, CUCET & MET (not in JEE Main or KIITEE B.Tech)',
    examCoverage: makeNonPcmEvidence(['LPUNEST', 'AEEE', 'CUCET', 'MET'], {}),
  },
  {
    id: 'common-eng-03',
    code: 'E3',
    title: 'Vocabulary (Synonyms, Antonyms & Idioms)',
    subject: 'English',
    classLevel: 'General',
    priority: 'core',
    order: 303,
    isNonPcm: true,
    coverageStatus: 'most_exams',
    coverageSummary: 'Confirmed in LPUNEST, AEEE, CUCET & MET (not in JEE Main or KIITEE B.Tech)',
    examCoverage: makeNonPcmEvidence(['LPUNEST', 'AEEE', 'CUCET', 'MET'], {}),
  },
  {
    id: 'common-eng-04',
    code: 'E4',
    title: 'Error Spotting, Sentence Correction & Para-Jumbles',
    subject: 'English',
    classLevel: 'General',
    priority: 'high',
    order: 304,
    isNonPcm: true,
    coverageStatus: 'most_exams',
    coverageSummary: 'Confirmed in LPUNEST, AEEE, CUCET & MET (not in JEE Main or KIITEE B.Tech)',
    examCoverage: makeNonPcmEvidence(['LPUNEST', 'AEEE', 'CUCET', 'MET'], {}),
  },
  {
    id: 'common-apt-01',
    code: 'A1',
    title: 'Quantitative Arithmetic (Percentages, Ratios, Profit-Loss)',
    subject: 'Aptitude',
    classLevel: 'General',
    priority: 'high',
    order: 401,
    isNonPcm: true,
    coverageStatus: 'selected_exams',
    coverageSummary: 'Confirmed in AEEE (10 Qs) & CUCET (15 Qs); optional path in LPUNEST',
    examCoverage: makeNonPcmEvidence(['AEEE', 'CUCET', 'LPUNEST'], {
      LPUNEST: 'Aptitude applies only to specific test paths — verify your chosen LPUNEST slot.',
    }),
  },
  {
    id: 'common-apt-02',
    code: 'A2',
    title: 'Time, Work, Speed & Distance',
    subject: 'Aptitude',
    classLevel: 'General',
    priority: 'medium',
    order: 402,
    isNonPcm: true,
    coverageStatus: 'selected_exams',
    coverageSummary: 'Confirmed in AEEE & CUCET; check selected LPUNEST module',
    examCoverage: makeNonPcmEvidence(['AEEE', 'CUCET', 'LPUNEST'], {
      LPUNEST: 'Module-dependent quantitative topic.',
    }),
  },
  {
    id: 'common-apt-03',
    code: 'A3',
    title: 'Logical Reasoning (Series, Coding, Blood Relations & Syllogism)',
    subject: 'Aptitude',
    classLevel: 'General',
    priority: 'high',
    order: 403,
    isNonPcm: true,
    coverageStatus: 'selected_exams',
    coverageSummary: 'Confirmed in AEEE & CUCET; module-dependent in LPUNEST',
    examCoverage: makeNonPcmEvidence(['AEEE', 'CUCET', 'LPUNEST'], {
      LPUNEST: 'Included in applicable aptitude/reasoning frameworks.',
    }),
  },
  {
    id: 'common-apt-04',
    code: 'A4',
    title: 'Data Interpretation (Tables, Bar & Pie Charts)',
    subject: 'Aptitude',
    classLevel: 'General',
    priority: 'medium',
    order: 404,
    isNonPcm: true,
    coverageStatus: 'selected_exams',
    coverageSummary: 'Confirmed in AEEE & CUCET; relevant for LPUNEST reasoning modules',
    examCoverage: makeNonPcmEvidence(['AEEE', 'CUCET', 'LPUNEST'], {}),
  },
];

export const COVERAGE_LABEL_META: Record<
  CommonChapterDefinition['coverageStatus'],
  { label: string; shortLabel: string; colorClass: string }
> = {
  confirmed_all_seven: {
    label: 'Confirmed in all seven official syllabuses',
    shortLabel: 'All 7 verified',
    colorClass: 'text-emerald-300',
  },
  most_exams: {
    label: 'Included in most exams',
    shortLabel: 'Most exams',
    colorClass: 'text-sky-300',
  },
  selected_exams: {
    label: 'Included in selected exams',
    shortLabel: 'Selected exams',
    colorClass: 'text-violet-300',
  },
  not_verified: {
    label: 'Not verified yet',
    shortLabel: 'Not verified',
    colorClass: 'text-amber-300',
  },
};
