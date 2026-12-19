// JEE Main 2027 Paper 1 (B.E./B.Tech.) — official NTA syllabus, checked 2026-12-19.
// Source: https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/10/20261024683680768.pdf
// Paper 1 covers Physics Units 1–20, Chemistry Units 1–20 and Mathematics Units 1–14.
// Chapters below are a study-friendly breakdown of those official units; unit evidence
// for the common-core matrix lives in `jeemainCoverage`.

export const jeemainChapters = {
  Physics: {
    'Class 11': [
      'Units and Measurements',
      'Kinematics',
      'Laws of Motion',
      'Work, Energy and Power',
      'Rotational Motion',
      'Gravitation',
      'Properties of Solids and Liquids',
      'Thermodynamics',
      'Kinetic Theory of Gases',
      'Oscillations',
      'Waves',
    ],
    'Class 12': [
      'Electrostatics',
      'Current Electricity',
      'Magnetic Effects of Current and Magnetism',
      'Electromagnetic Induction and Alternating Currents',
      'Electromagnetic Waves',
      'Optics',
      'Dual Nature of Matter and Radiation',
      'Atoms and Nuclei',
      'Electronic Devices',
      'Experimental Skills',
    ],
  },
  Chemistry: {
    'Class 11': [
      'Some Basic Concepts in Chemistry',
      'Atomic Structure',
      'Classification of Elements and Periodicity in Properties',
      'Chemical Bonding and Molecular Structure',
      'Chemical Thermodynamics',
      'Equilibrium',
      'Redox Reactions',
      'p-Block Elements (Groups 13–14)',
      'Purification and Characterisation of Organic Compounds',
      'Some Basic Principles of Organic Chemistry',
      'Hydrocarbons',
    ],
    'Class 12': [
      'Solutions',
      'Electrochemistry',
      'Chemical Kinetics',
      'p-Block Elements (Groups 15–18)',
      'd- and f-Block Elements',
      'Coordination Compounds',
      'Organic Compounds Containing Halogens',
      'Alcohols, Phenols and Ethers',
      'Aldehydes, Ketones and Carboxylic Acids',
      'Organic Compounds Containing Nitrogen',
      'Biomolecules',
      'Principles Related to Practical Chemistry',
    ],
  },
  Mathematics: {
    'Class 11': [
      'Sets, Relations and Functions',
      'Complex Numbers and Quadratic Equations',
      'Permutations and Combinations',
      'Binomial Theorem',
      'Sequences and Series',
      'Trigonometric Functions',
      'Limits and Derivatives',
      'Straight Lines',
      'Circle',
      'Conic Sections',
      'Statistics',
      'Probability',
    ],
    'Class 12': [
      'Matrices',
      'Determinants',
      'Continuity and Differentiability',
      'Applications of Derivatives',
      'Integrals',
      'Applications of Integrals',
      'Differential Equations',
      'Vector Algebra',
      'Three-Dimensional Geometry',
      'Inverse Trigonometric Functions',
      'Probability',
    ],
  },
};

// JEE Main chapter -> common-core / foundation topic ids (used for priority badges and sorting).
export const jeemainChapterMap = {
  // Physics · Class 11
  'Physics|Class 11|Units and Measurements': ['p11-01'],
  'Physics|Class 11|Kinematics': ['p11-02', 'p11-03'],
  'Physics|Class 11|Laws of Motion': ['p11-04'],
  'Physics|Class 11|Work, Energy and Power': ['p11-05'],
  'Physics|Class 11|Rotational Motion': ['p11-06'],
  'Physics|Class 11|Gravitation': ['p11-07'],
  'Physics|Class 11|Thermodynamics': ['p11-08'],
  'Physics|Class 11|Kinetic Theory of Gases': ['p11-08'],
  'Physics|Class 11|Oscillations': ['p11-09'],
  'Physics|Class 11|Waves': ['p11-10'],

  // Physics · Class 12
  'Physics|Class 12|Electrostatics': ['p12-01', 'p12-02'],
  'Physics|Class 12|Current Electricity': ['p12-03'],
  'Physics|Class 12|Magnetic Effects of Current and Magnetism': ['p12-04'],
  'Physics|Class 12|Electromagnetic Induction and Alternating Currents': ['p12-05', 'p12-06'],
  'Physics|Class 12|Optics': ['p12-07', 'p12-08'],
  'Physics|Class 12|Dual Nature of Matter and Radiation': ['p12-09'],
  'Physics|Class 12|Atoms and Nuclei': ['p12-10', 'p12-11'],
  'Physics|Class 12|Electronic Devices': ['p12-12'],

  // Chemistry · Class 11
  'Chemistry|Class 11|Some Basic Concepts in Chemistry': ['c11-01'],
  'Chemistry|Class 11|Atomic Structure': ['c11-02'],
  'Chemistry|Class 11|Classification of Elements and Periodicity in Properties': ['c11-03'],
  'Chemistry|Class 11|Chemical Bonding and Molecular Structure': ['c11-04'],
  'Chemistry|Class 11|Chemical Thermodynamics': ['c11-05'],
  'Chemistry|Class 11|Equilibrium': ['c11-06'],
  'Chemistry|Class 11|Redox Reactions': ['c11-07'],
  'Chemistry|Class 11|Purification and Characterisation of Organic Compounds': ['c11-08'],
  'Chemistry|Class 11|Some Basic Principles of Organic Chemistry': ['c11-08'],
  'Chemistry|Class 11|Hydrocarbons': ['c11-09'],

  // Chemistry · Class 12
  'Chemistry|Class 12|Solutions': ['c12-01'],
  'Chemistry|Class 12|Electrochemistry': ['c12-02'],
  'Chemistry|Class 12|Chemical Kinetics': ['c12-03'],
  'Chemistry|Class 12|d- and f-Block Elements': ['c12-04'],
  'Chemistry|Class 12|Coordination Compounds': ['c12-05'],
  'Chemistry|Class 12|Organic Compounds Containing Halogens': ['c12-06'],
  'Chemistry|Class 12|Alcohols, Phenols and Ethers': ['c12-07'],
  'Chemistry|Class 12|Aldehydes, Ketones and Carboxylic Acids': ['c12-08'],
  'Chemistry|Class 12|Organic Compounds Containing Nitrogen': ['c12-09'],
  'Chemistry|Class 12|Biomolecules': ['c12-10'],

  // Mathematics · Class 11
  'Mathematics|Class 11|Sets, Relations and Functions': ['m11-01', 'm11-02', 'm12-01'],
  'Mathematics|Class 11|Complex Numbers and Quadratic Equations': ['m11-04'],
  'Mathematics|Class 11|Permutations and Combinations': ['m11-05'],
  'Mathematics|Class 11|Binomial Theorem': ['m11-06'],
  'Mathematics|Class 11|Sequences and Series': ['m11-07'],
  'Mathematics|Class 11|Trigonometric Functions': ['m11-03'],
  'Mathematics|Class 11|Limits and Derivatives': ['m11-10'],
  'Mathematics|Class 11|Straight Lines': ['m11-08'],
  'Mathematics|Class 11|Circle': ['m11-09'],
  'Mathematics|Class 11|Conic Sections': ['m11-09'],
  'Mathematics|Class 11|Statistics': ['m11-11'],
  'Mathematics|Class 11|Probability': ['m11-12'],

  // Mathematics · Class 12
  'Mathematics|Class 12|Matrices': ['m12-03'],
  'Mathematics|Class 12|Determinants': ['m12-04'],
  'Mathematics|Class 12|Continuity and Differentiability': ['m12-05'],
  'Mathematics|Class 12|Applications of Derivatives': ['m12-06'],
  'Mathematics|Class 12|Integrals': ['m12-07'],
  'Mathematics|Class 12|Applications of Integrals': ['m12-08'],
  'Mathematics|Class 12|Differential Equations': ['m12-09'],
  'Mathematics|Class 12|Vector Algebra': ['m12-10'],
  'Mathematics|Class 12|Three-Dimensional Geometry': ['m12-11'],
  'Mathematics|Class 12|Inverse Trigonometric Functions': ['m12-02'],
  'Mathematics|Class 12|Probability': ['m12-13'],
};

const NO_LANGUAGE = 'No language or English section is listed: the JEE Main 2027 Paper 1 (B.E./B.Tech.) syllabus covers Physics, Chemistry and Mathematics only.';
const NO_APTITUDE = 'No aptitude or reasoning section is listed in the JEE Main 2027 Paper 1 (B.E./B.Tech.) syllabus (Physics, Chemistry and Mathematics only); aptitude is part of Paper 2A (B.Arch.), outside this B.E./B.Tech. tracker.';

// Every common-core (66 PCM + 12 foundation) topic receives explicit JEE Main evidence.
// Only explicitly listed topics are "included"; everything else is "not-listed".
export const jeemainCoverage = {
  // ---------------- Physics · Class 11 ----------------
  'p11-01': { status: 'included', evidence: 'Unit 1 — Units and Measurements: SI units, fundamental and derived units, least count, significant figures, errors in measurement, dimensions and dimensional analysis' },
  'p11-02': { status: 'included', evidence: 'Unit 2 — Kinematics: frame of reference, motion in a straight line, speed and velocity, uniformly accelerated motion, velocity–time and position–time graphs, relative velocity' },
  'p11-03': { status: 'included', evidence: 'Unit 2 — Kinematics: motion in a plane, projectile motion, uniform circular motion' },
  'p11-04': { status: 'included', evidence: 'Unit 3 — Laws of Motion: Newton’s laws, momentum, impulse, conservation of linear momentum, friction, dynamics of uniform circular motion' },
  'p11-05': { status: 'included', evidence: 'Unit 4 — Work, Energy and Power: work done by constant and variable forces, kinetic and potential energy, work–energy theorem, power, elastic and inelastic collisions' },
  'p11-06': { status: 'included', evidence: 'Unit 5 — Rotational Motion: centre of mass, torque, angular momentum, moment of inertia, equilibrium of rigid bodies, equations of rotational motion' },
  'p11-07': { status: 'included', evidence: 'Unit 6 — Gravitation: universal law of gravitation, acceleration due to gravity, Kepler’s laws, gravitational potential and energy, escape velocity, motion of a satellite' },
  'p11-08': { status: 'included', evidence: 'Unit 8 — Thermodynamics (thermal equilibrium, zeroth law, first and second laws, isothermal and adiabatic processes) and Unit 9 — Kinetic Theory of Gases' },
  'p11-09': { status: 'included', evidence: 'Unit 10 — Oscillations and Waves: periodic motion, simple harmonic motion and its equation, oscillations of a spring, simple pendulum' },
  'p11-10': { status: 'included', evidence: 'Unit 10 — Oscillations and Waves: wave motion, speed of a travelling wave, superposition, reflection, standing waves, harmonics, beats' },

  // ---------------- Physics · Class 12 ----------------
  'p12-01': { status: 'included', evidence: 'Unit 11 — Electrostatics: electric charges, Coulomb’s law, electric field and field lines, electric dipole, electric flux, Gauss’s law and applications' },
  'p12-02': { status: 'included', evidence: 'Unit 11 — Electrostatics: electric potential and potential difference, equipotential surfaces, electrical potential energy, conductors, dielectrics, capacitors and capacitance' },
  'p12-03': { status: 'included', evidence: 'Unit 12 — Current Electricity: electric current, drift velocity, Ohm’s law, resistivity, series and parallel combinations, cells, Kirchhoff’s laws, Wheatstone bridge' },
  'p12-04': { status: 'included', evidence: 'Unit 13 — Magnetic Effects of Current and Magnetism: Biot–Savart law, Ampere’s law, force on a moving charge and current-carrying conductor, galvanometer, magnetic dipole, magnetic properties' },
  'p12-05': { status: 'included', evidence: 'Unit 14 — Electromagnetic Induction and Alternating Currents: Faraday’s law, induced emf and current, Lenz’s law, eddy currents, self and mutual inductance' },
  'p12-06': { status: 'included', evidence: 'Unit 14 — Electromagnetic Induction and Alternating Currents: peak and RMS values, reactance and impedance, LCR series circuit, resonance, AC generator and transformer' },
  'p12-07': { status: 'included', evidence: 'Unit 16 — Optics: reflection of light, spherical mirrors, refraction at plane and spherical surfaces, lenses, prisms, microscopes and astronomical telescopes' },
  'p12-08': { status: 'included', evidence: 'Unit 16 — Optics: wavefronts and Huygens’ principle, Young’s double-slit experiment, interference, single-slit diffraction, polarization and Brewster’s law' },
  'p12-09': { status: 'included', evidence: 'Unit 17 — Dual Nature of Matter and Radiation: photoelectric effect, Hertz and Lenard’s observations, Einstein’s photoelectric equation, de Broglie relation' },
  'p12-10': { status: 'included', evidence: 'Unit 18 — Atoms and Nuclei: alpha-particle scattering, Rutherford’s model, Bohr model, energy levels and hydrogen spectrum' },
  'p12-11': { status: 'included', evidence: 'Unit 18 — Atoms and Nuclei: composition and size of nucleus, mass–energy relation, mass defect, binding energy per nucleon, nuclear fission and fusion' },
  'p12-12': { status: 'included', evidence: 'Unit 19 — Electronic Devices: semiconductors, p–n junction diode I–V characteristics, diode as rectifier, LED, photodiode, solar cell, Zener diode, logic gates' },

  // ---------------- Chemistry · Class 11 ----------------
  'c11-01': { status: 'included', evidence: 'Unit 1 — Some Basic Concepts in Chemistry: mole concept, molar mass, percentage composition, empirical and molecular formulae, stoichiometry' },
  'c11-02': { status: 'included', evidence: 'Unit 2 — Atomic Structure: Bohr model, hydrogen spectrum, de Broglie relation, Heisenberg uncertainty principle, quantum numbers, orbitals, electronic configuration' },
  'c11-03': { status: 'included', evidence: 'Unit 9 — Classification of Elements and Periodicity in Properties: modern periodic law, periodic trends in atomic radii, ionization enthalpy, electron gain enthalpy, valence' },
  'c11-04': { status: 'included', evidence: 'Unit 3 — Chemical Bonding and Molecular Structure: ionic and covalent bonding, VSEPR, valence bond theory, hybridization, molecular orbital theory, hydrogen bonding' },
  'c11-05': { status: 'included', evidence: 'Unit 4 — Chemical Thermodynamics: first and second laws, enthalpy, Hess’s law, entropy, Gibbs energy and spontaneity' },
  'c11-06': { status: 'included', evidence: 'Unit 6 — Equilibrium: physical and chemical equilibrium, Kp and Kc, Le Chatelier’s principle, ionic equilibrium, pH, buffers, solubility product' },
  'c11-07': { status: 'included', evidence: 'Unit 7 — Redox Reactions and Electrochemistry: electronic concept of oxidation and reduction, oxidation number, balancing of redox reactions' },
  'c11-08': { status: 'included', evidence: 'Unit 14 — Some Basic Principles of Organic Chemistry (tetravalency, isomerism, IUPAC nomenclature, electronic effects, reaction types) and Unit 13 — Purification and Characterisation of Organic Compounds' },
  'c11-09': { status: 'included', evidence: 'Unit 15 — Hydrocarbons: classification, isomerism, nomenclature, preparation, properties and reactions of alkanes, alkenes, alkynes and aromatic hydrocarbons' },

  // ---------------- Chemistry · Class 12 ----------------
  'c12-01': { status: 'included', evidence: 'Unit 5 — Solutions: concentration terms, Raoult’s law, ideal and non-ideal solutions, colligative properties, van’t Hoff factor' },
  'c12-02': { status: 'included', evidence: 'Unit 7 — Redox Reactions and Electrochemistry: conductance, Kohlrausch’s law, galvanic cells, electrode potentials, Nernst equation, Gibbs energy, dry cell, lead accumulator, fuel cells' },
  'c12-03': { status: 'included', evidence: 'Unit 8 — Chemical Kinetics: rate of reaction, factors affecting rate, order and molecularity, rate law, zero and first-order reactions, half-life, Arrhenius theory' },
  'c12-04': { status: 'included', evidence: 'Unit 11 — d- and f-Block Elements: transition elements and general trends, K2Cr2O7 and KMnO4, lanthanoids, actinoids' },
  'c12-05': { status: 'included', evidence: 'Unit 12 — Coordination Compounds: Werner’s theory, ligands, coordination number, IUPAC nomenclature, isomerism, valence bond and crystal field theory, applications' },
  'c12-06': { status: 'included', evidence: 'Unit 16 — Organic Compounds Containing Halogens: preparation, properties, reactions, nature of C–X bond, substitution mechanisms, uses of chloroform, iodoform, freons and DDT' },
  'c12-07': { status: 'included', evidence: 'Unit 17 — Organic Compounds Containing Oxygen: alcohols, phenols and ethers — preparation, properties, reactions and uses' },
  'c12-08': { status: 'included', evidence: 'Unit 17 — Organic Compounds Containing Oxygen: aldehydes, ketones and carboxylic acids — nucleophilic addition, oxidation, reduction, aldol and Cannizzaro reactions, acidity' },
  'c12-09': { status: 'included', evidence: 'Unit 18 — Organic Compounds Containing Nitrogen: amines (nomenclature, classification, basic character, preparation, reactions) and diazonium salts' },
  'c12-10': { status: 'included', evidence: 'Unit 19 — Biomolecules: carbohydrates, proteins, enzymes, vitamins, nucleic acids and hormones' },

  // ---------------- Mathematics · Class 11 ----------------
  'm11-01': { status: 'included', evidence: 'Unit 1 — Sets, Relations and Functions: sets and their representation, union, intersection, complement, power set' },
  'm11-02': { status: 'included', evidence: 'Unit 1 — Sets, Relations and Functions: relations, types of relations, equivalence relations, functions, one-one, into and onto functions, composition of functions' },
  'm11-03': { status: 'included', evidence: 'Unit 14 — Trigonometry: trigonometrical identities and trigonometrical functions' },
  'm11-04': { status: 'included', evidence: 'Unit 2 — Complex Numbers and Quadratic Equations: Argand diagram, algebra, modulus and argument, quadratic equations, roots and coefficients' },
  'm11-05': { status: 'included', evidence: 'Unit 4 — Permutations and Combinations: fundamental principle of counting, P(n, r) and C(n, r), simple applications' },
  'm11-06': { status: 'included', evidence: 'Unit 5 — Binomial Theorem and Its Simple Applications: positive integral index, general term and middle term' },
  'm11-07': { status: 'included', evidence: 'Unit 6 — Sequence and Series: arithmetic and geometric progressions, arithmetic and geometric means, relation between A.M. and G.M.' },
  'm11-08': { status: 'included', evidence: 'Unit 10 — Coordinate Geometry: Cartesian coordinates, distance and section formulae, locus, slope, straight lines in various forms, distance of a point from a line' },
  'm11-09': { status: 'included', evidence: 'Unit 10 — Coordinate Geometry: circle and conic sections — standard forms of parabola, ellipse and hyperbola' },
  'm11-10': { status: 'included', evidence: 'Unit 7 — Limit, Continuity and Differentiability: limits, continuity, differentiation of standard, composite and implicit functions, derivatives up to second order' },
  'm11-11': { status: 'included', evidence: 'Unit 13 — Statistics and Probability: measures of dispersion, mean, median, mode, standard deviation, variance and mean deviation for grouped and ungrouped data' },
  'm11-12': { status: 'included', evidence: 'Unit 13 — Statistics and Probability: probability of an event, addition and multiplication theorems of probability' },

  // ---------------- Mathematics · Class 12 ----------------
  'm12-01': { status: 'included', evidence: 'Unit 1 — Sets, Relations and Functions: types of relations, one-one, into and onto functions, composition of functions' },
  'm12-02': { status: 'included', evidence: 'Unit 14 — Trigonometry: inverse trigonometrical functions and their properties' },
  'm12-03': { status: 'included', evidence: 'Unit 3 — Matrices and Determinants: matrices, algebra of matrices, types of matrices' },
  'm12-04': { status: 'included', evidence: 'Unit 3 — Matrices and Determinants: determinants of order two and three, evaluation, area of triangles, adjoint and inverse, solution of linear equations' },
  'm12-05': { status: 'included', evidence: 'Unit 7 — Limit, Continuity and Differentiability: limits, continuity and differentiability, differentiation of composite and implicit functions, derivatives up to second order' },
  'm12-06': { status: 'included', evidence: 'Unit 7 — Limit, Continuity and Differentiability: applications of derivatives — rate of change, increasing and decreasing functions, maxima and minima' },
  'm12-07': { status: 'included', evidence: 'Unit 8 — Integral Calculus: anti-derivatives, standard integrals, substitution, by parts, partial fractions, trigonometric identities, definite integrals' },
  'm12-08': { status: 'included', evidence: 'Unit 8 — Integral Calculus: fundamental theorem of calculus, properties of definite integrals, areas of regions bounded by simple curves' },
  'm12-09': { status: 'included', evidence: 'Unit 9 — Differential Equations: ordinary differential equations, order and degree, separation of variables, homogeneous and linear differential equations' },
  'm12-10': { status: 'included', evidence: 'Unit 12 — Vector Algebra: vectors and scalars, addition of vectors, components in two and three dimensions, scalar and vector products' },
  'm12-11': { status: 'included', evidence: 'Unit 11 — Three Dimensional Geometry: coordinates, distance and section formulae, direction ratios and cosines, equation of a line, skew lines and shortest distance' },
  'm12-12': { status: 'not-listed', evidence: 'No explicit entry in the JEE Main 2027 Paper 1 syllabus: its 14 Mathematics units (Sets through Trigonometry) do not list Linear Programming.' },
  'm12-13': { status: 'included', evidence: 'Unit 13 — Statistics and Probability: Bayes’ theorem and probability distribution of a random variable' },

  // ---------------- Foundation — English & Verbal Ability ----------------
  'eng-01': { status: 'not-listed', evidence: `${NO_LANGUAGE} No grammar or language-use section is listed.` },
  'eng-02': { status: 'not-listed', evidence: `${NO_LANGUAGE} No vocabulary, idioms or phrasal-verbs section is listed.` },
  'eng-03': { status: 'not-listed', evidence: `${NO_LANGUAGE} No sentence-structure, correction or usage section is listed.` },
  'eng-04': { status: 'not-listed', evidence: `${NO_LANGUAGE} No reading-comprehension section is listed.` },
  'eng-05': { status: 'not-listed', evidence: `${NO_LANGUAGE} No verbal-reasoning or para-jumbles section is listed.` },

  // ---------------- Foundation — Aptitude & Reasoning ----------------
  'apt-01': { status: 'not-listed', evidence: `${NO_APTITUDE} Number system or quantitative-basics aptitude is not listed.` },
  'apt-02': { status: 'not-listed', evidence: `${NO_APTITUDE} Percentages, ratio, averages and profit-and-loss aptitude is not listed.` },
  'apt-03': { status: 'not-listed', evidence: `${NO_APTITUDE} Time, speed, distance and time-and-work aptitude is not listed.` },
  'apt-04': { status: 'not-listed', evidence: `${NO_APTITUDE} Data interpretation is not listed.` },
  'apt-05': { status: 'not-listed', evidence: `${NO_APTITUDE} Coding–decoding and series are not listed.` },
  'apt-06': { status: 'not-listed', evidence: `${NO_APTITUDE} Blood relations, directions and arrangements are not listed.` },
  'apt-07': { status: 'not-listed', evidence: `${NO_APTITUDE} Syllogism, puzzles and logical deduction are not listed.` },
};
