export interface CuratedVideo {
  title: string;
  url: string;
  channel: string;
  description: string;
}

export interface CuratedSubreddit {
  name: string;
  url: string;
  why: string;
}

export interface DomainGuide {
  studyFramework: string;
  howToMaster: string[];
  videos: CuratedVideo[];
  subreddits: CuratedSubreddit[];
  references: Array<{ title: string; url: string; publisher: string }>;
  areteCommunitySlug: string;
}

const DEFAULT_THINKING_VIDEOS: CuratedVideo[] = [
  {
    title: 'Crash Course Philosophy — Complete 46-Episode Series',
    url: 'https://www.youtube.com/watch?v=Ra1Dmz-5HjU&list=PL8dPuuaLjXtNgK6MZPWdYldOHQYQBoSIJ',
    channel: 'CrashCourse',
    description: 'Accessible, high-clarity visual introduction to logic, ethics, epistemology, and critical reasoning.',
  },
];

export const DOMAIN_GUIDES: Record<string, DomainGuide> = {
  A: {
    studyFramework:
      'Thinking & Intelligence trains your operating system for judgment: separating verifiable premises from assumptions, estimating probabilities under uncertainty, and spotting cognitive distortions before acting.',
    howToMaster: [
      'Start by distinguishing deductive validity (conclusion follows necessarily) from inductive strength (conclusion is probable).',
      'Practice writing down your key assumptions before high-stakes decisions and assigning rough probabilities.',
      'Study feedback loops and second-order consequences in systems before applying quick fixes.',
    ],
    videos: DEFAULT_THINKING_VIDEOS,
    subreddits: [
      {
        name: 'r/AskPhilosophy',
        url: 'https://www.reddit.com/r/AskPhilosophy/',
        why: 'Strictly moderated philosophical and logical inquiry answered by vetted scholars.',
      },
      {
        name: 'r/Stoicism',
        url: 'https://www.reddit.com/r/Stoicism/',
        why: 'Practical rational judgment, dichotomy of control, and applied mental resilience.',
      },
    ],
    references: [
      {
        title: 'Stanford Encyclopedia of Philosophy',
        url: 'https://plato.stanford.edu/',
        publisher: 'Stanford University',
      },
    ],
    areteCommunitySlug: 'philosophy',
  },
  B: {
    studyFramework:
      'Mathematics is the universal language of precision, structure, and quantitative modeling. Prioritize geometric and conceptual intuition before memorizing formulas.',
    howToMaster: [
      'Build visual intuition first—understand what vectors, derivatives, and probabilities mean geometrically.',
      'Solve problems by hand without peeking at solutions until you hit a genuine conceptual wall.',
      'Connect abstract math directly to real systems: interest compounding, probability odds, and data models.',
    ],
    videos: [
      {
        title: 'Essence of Linear Algebra (Complete Visual Series)',
        url: 'https://www.youtube.com/playlist?list=PLZHQObOWTQDPD3MizzM2xVFitgF8hE_ab',
        channel: '3Blue1Brown',
        description: 'Widely acclaimed geometric intuition for vectors, matrices, determinants, and eigenvalues.',
      },
      {
        title: 'MIT 18.06 Linear Algebra — Prof. Gilbert Strang',
        url: 'https://ocw.mit.edu/courses/18-06-linear-algebra-spring-2010/',
        channel: 'MIT OpenCourseWare',
        description: 'Full university-level lecture series by one of the world’s foremost mathematics educators.',
      },
    ],
    subreddits: [
      {
        name: 'r/askscience',
        url: 'https://www.reddit.com/r/askscience/',
        why: 'Panel-verified answers across mathematics, physics, and quantitative sciences.',
      },
    ],
    references: [
      {
        title: 'MIT OpenCourseWare — Mathematics',
        url: 'https://ocw.mit.edu/search/?d=Mathematics',
        publisher: 'Massachusetts Institute of Technology',
      },
      {
        title: 'Khan Academy — Mathematics',
        url: 'https://www.khanacademy.org/math',
        publisher: 'Khan Academy',
      },
    ],
    areteCommunitySlug: 'science',
  },
  C: {
    studyFramework:
      'Physics explains how the universe behaves at every scale—from forces, energy, and electromagnetism to quantum fields and spacetime.',
    howToMaster: [
      'Always track units and conservation laws (energy, momentum, charge) before plugging in equations.',
      'Draw free-body diagrams and visualize fields conceptually before algebraic manipulation.',
    ],
    videos: [
      {
        title: 'Crash Course Physics — Complete Course',
        url: 'https://www.youtube.com/watch?v=ZM8ECpBuQYE&list=PL8dPuuaLjXtN0Azy6d915za83YsmB9tIg',
        channel: 'CrashCourse',
        description: 'Clear 46-part visual tour through mechanics, thermodynamics, optics, electromagnetism, and quantum physics.',
      },
    ],
    subreddits: [
      {
        name: 'r/askscience',
        url: 'https://www.reddit.com/r/askscience/',
        why: 'Peer-reviewed explanations from working physicists and researchers.',
      },
      {
        name: 'r/science',
        url: 'https://www.reddit.com/r/science/',
        why: 'Heavily moderated discussions of new empirical research.',
      },
    ],
    references: [
      {
        title: 'The Feynman Lectures on Physics (Online Edition)',
        url: 'https://www.feynmanlectures.caltech.edu/',
        publisher: 'Caltech',
      },
    ],
    areteCommunitySlug: 'science',
  },
  D: {
    studyFramework:
      'Chemistry bridges physics and biology by showing how atomic bonding, thermodynamics, and molecular geometry govern matter and energy.',
    howToMaster: [
      'Master periodic trends and electronegativity—almost all reactivity flows from electron distribution.',
      'Balance stoichiometry and energy changes to connect microscopic molecules with macroscopic materials.',
    ],
    videos: [
      {
        title: 'Crash Course Chemistry — Complete Playlist',
        url: 'https://www.youtube.com/playlist?list=PL8dPuuaLjXtN0cTNX6QNvpyZBDabYHHYI',
        channel: 'CrashCourse',
        description: 'Engaging conceptual walkthrough of atomic theory, bonding, reactions, and organic chemistry.',
      },
    ],
    subreddits: [
      {
        name: 'r/askscience',
        url: 'https://www.reddit.com/r/askscience/',
        why: 'Vetted chemistry and materials science explanations.',
      },
    ],
    references: [
      {
        title: 'Khan Academy — Chemistry',
        url: 'https://www.khanacademy.org/science/chemistry',
        publisher: 'Khan Academy',
      },
    ],
    areteCommunitySlug: 'science',
  },
  E: {
    studyFramework:
      'Biology reveals the self-organizing architecture of life—from DNA transcription and cellular metabolism to evolution, neuroscience, and ecosystems.',
    howToMaster: [
      'Trace information flow (DNA → RNA → Protein) alongside energy flow (ATP & cellular respiration).',
      'Always look at biological traits through evolutionary selection pressures and trade-offs.',
    ],
    videos: [
      {
        title: 'Crash Course Biology — Complete Playlist',
        url: 'https://www.youtube.com/playlist?list=PL8dPuuaLjXtPW_ofbxdHNciuLoTRLPMgB',
        channel: 'CrashCourse',
        description: 'Comprehensive visual series covering cells, genetics, evolution, anatomy, and ecology.',
      },
    ],
    subreddits: [
      {
        name: 'r/askscience',
        url: 'https://www.reddit.com/r/askscience/',
        why: 'Evidence-based biology, genetics, and neuroscience discussions.',
      },
    ],
    references: [
      {
        title: 'NCBI Bookshelf — Molecular & Cell Biology',
        url: 'https://www.ncbi.nlm.nih.gov/books/',
        publisher: 'National Center for Biotechnology Information (NIH)',
      },
    ],
    areteCommunitySlug: 'science',
  },
  F: {
    studyFramework:
      'Human physiology and preventive health education equip you to steward your sleep, nutrition, metabolic health, and emergency readiness responsibly. Note: general educational literacy never replaces licensed medical diagnosis.',
    howToMaster: [
      'Understand core physiological baselines: circadian light timing, energy balance, cardiovascular capacity, and recovery.',
      'Separate peer-reviewed consensus from commercial supplement hype.',
    ],
    videos: [
      {
        title: 'Sleep Toolkit: Optimizing Sleep & Sleep-Wake Timing',
        url: 'https://www.youtube.com/watch?v=RTgJSQtvo88',
        channel: 'Huberman Lab',
        description: 'Science-supported protocols for circadian rhythm alignment, light exposure, and rest.',
      },
    ],
    subreddits: [
      {
        name: 'r/fitness',
        url: 'https://www.reddit.com/r/fitness/',
        why: 'Evidence-based fitness & nutrition fundamentals with rigorous wiki guides.',
      },
      {
        name: 'r/AdvancedFitness',
        url: 'https://www.reddit.com/r/AdvancedFitness/',
        why: 'Sports physiology, biomechanics, and peer-reviewed exercise studies.',
      },
    ],
    references: [
      {
        title: 'National Institutes of Health (NIH) — Health Information',
        url: 'https://www.nih.gov/health-information',
        publisher: 'National Institutes of Health',
      },
    ],
    areteCommunitySlug: 'fitness',
  },
  G: {
    studyFramework:
      'Computer Science teaches you how computation, memory, algorithms, networks, databases, and cryptography turn silicon into reliable global systems.',
    howToMaster: [
      'Master one programming language deeply alongside data structures (arrays, hash maps, trees, graphs) and Big-O complexity.',
      'Build real projects end-to-end—operating systems, databases, and distributed tradeoffs click when you debug them.',
    ],
    videos: [
      {
        title: 'Harvard CS50 — Full Computer Science University Course',
        url: 'https://www.youtube.com/watch?v=8mAITcNt710',
        channel: 'Harvard CS50 / freeCodeCamp',
        description: 'World-famous introduction to computer science, C, Python, SQL, algorithms, and web architecture.',
      },
      {
        title: 'MIT 6.006 Introduction to Algorithms',
        url: 'https://www.youtube.com/playlist?list=PLUl4u3cNGP63EdVPNLG3ToM6LaEUuStEY',
        channel: 'MIT OpenCourseWare',
        description: 'Complete MIT undergraduate algorithms lectures covering sorting, trees, graphs, and dynamic programming.',
      },
      {
        title: 'Crash Course Computer Science',
        url: 'https://www.youtube.com/playlist?list=PLH2ENzDBbQZOn8w0Wc2H9yX055kZlqX8L',
        channel: 'CrashCourse',
        description: '40-episode overview from logic gates and CPUs to operating systems and the internet.',
      },
    ],
    subreddits: [
      {
        name: 'r/computerScience',
        url: 'https://www.reddit.com/r/computerScience/',
        why: 'Theoretical computer science, algorithms, data structures, and systems computing.',
      },
      {
        name: 'r/learnprogramming',
        url: 'https://www.reddit.com/r/learnprogramming/',
        why: 'Structured roadmaps and debugging discussions for developers.',
      },
    ],
    references: [
      {
        title: 'MIT OpenCourseWare — Electrical Engineering & Computer Science',
        url: 'https://ocw.mit.edu/search/?d=Electrical%20Engineering%20and%20Computer%20Science',
        publisher: 'MIT',
      },
    ],
    areteCommunitySlug: 'technology',
  },
  H: {
    studyFramework:
      'Artificial Intelligence combines linear algebra, probability, gradient optimization, and systems engineering to build learning models and safe autonomous agents.',
    howToMaster: [
      'Understand gradient descent, backpropagation, and loss functions intuitively before diving into huge frameworks.',
      'Study evaluation metrics, overfitting, and alignment/safety limits critically.',
    ],
    videos: [
      {
        title: 'But what is a neural network? | Deep Learning Chapter 1',
        url: 'https://www.youtube.com/watch?v=aircAruvnKk',
        channel: '3Blue1Brown',
        description: 'The clearest visual explanation on YouTube of weights, biases, activations, and layered neural learning.',
      },
    ],
    subreddits: [
      {
        name: 'r/MachineLearning',
        url: 'https://www.reddit.com/r/MachineLearning/',
        why: 'Research papers, architectural benchmarks, and technical AI engineering discourse.',
      },
    ],
    references: [
      {
        title: 'Stanford CS229 / AI & Machine Learning Resources',
        url: 'https://ai.stanford.edu/',
        publisher: 'Stanford AI Lab',
      },
    ],
    areteCommunitySlug: 'technology',
  },
  J: {
    studyFramework:
      'Economics examines how incentives, scarcity, prices, central banks, and fiscal policy coordinate—or distort—human cooperation at scale.',
    howToMaster: [
      'Distinguish microeconomic incentives (supply, demand, marginal cost) from macroeconomic aggregates (GDP, inflation, monetary policy).',
      'Always ask: "Compared to what, and over what time horizon?" when evaluating policy claims.',
    ],
    videos: [
      {
        title: 'Crash Course Economics — Complete Playlist',
        url: 'https://www.youtube.com/watch?v=3ez10ADR_gM&list=PL8dPuuaLjXtNXycoJMGr_HvhCgijSmhDv',
        channel: 'CrashCourse',
        description: 'High-clarity series covering markets, fiscal/monetary policy, trade, and behavioral economics.',
      },
      {
        title: 'Khan Academy Macroeconomics',
        url: 'https://www.khanacademy.org/economics-finance-domain/macroeconomics',
        channel: 'Khan Academy',
        description: 'Structured interactive lessons on GDP, inflation, banking, and central bank policy.',
      },
    ],
    subreddits: [
      {
        name: 'r/academiceconomics',
        url: 'https://www.reddit.com/r/academiceconomics/',
        why: 'Rigorous economic theory, econometrics, and empirical policy analysis.',
      },
    ],
    references: [
      {
        title: 'Khan Academy — Economics & Finance',
        url: 'https://www.khanacademy.org/economics-finance-domain',
        publisher: 'Khan Academy',
      },
    ],
    areteCommunitySlug: 'finance',
  },
  K: {
    studyFramework:
      'Finance is the discipline of capital preservation, compounding, risk management, and reading financial statements truthfully.',
    howToMaster: [
      'Secure cashflow, emergency liquidity, and insurance before taking concentrated market risks.',
      'Learn to read the three core statements: Income Statement, Balance Sheet, and Cash Flow Statement.',
    ],
    videos: [
      {
        title: 'Khan Academy Finance & Capital Markets',
        url: 'https://www.youtube.com/user/khanacademy',
        channel: 'Khan Academy',
        description: 'Foundational explanations of compound interest, stocks, bonds, taxes, and accounting.',
      },
    ],
    subreddits: [
      {
        name: 'r/personalfinance',
        url: 'https://www.reddit.com/r/personalfinance/',
        why: 'Practical budgeting, emergency reserves, debt elimination, and structured financial flowcharts.',
      },
      {
        name: 'r/Bogleheads',
        url: 'https://www.reddit.com/r/Bogleheads/',
        why: 'Evidence-based, low-cost, long-term diversified index investing.',
      },
    ],
    references: [
      {
        title: 'Reserve Bank of India — Financial Education',
        url: 'https://www.rbi.org.in/financialeducation/Home.aspx',
        publisher: 'Reserve Bank of India',
      },
    ],
    areteCommunitySlug: 'finance',
  },
  M: {
    studyFramework:
      'Psychology investigates cognition, habit loops, emotional regulation, personality traits, and social influence using empirical methods.',
    howToMaster: [
      'Distinguish peer-reviewed replicated findings from pop-psychology slogans.',
      'Observe your own emotional triggers and cognitive framing in real time.',
    ],
    videos: [
      {
        title: 'Crash Course Psychology — Complete Playlist',
        url: 'https://www.youtube.com/playlist?list=PL8dPuuaLjXtOPRKzVb0YWK5kwlvjMr0B9',
        channel: 'CrashCourse',
        description: 'Accessible 40-part overview of cognition, memory, social psychology, and behavioral science.',
      },
    ],
    subreddits: [
      {
        name: 'r/askscience',
        url: 'https://www.reddit.com/r/askscience/',
        why: 'Research-backed psychological and behavioral science discussions.',
      },
    ],
    references: [
      {
        title: 'American Psychological Association — Research Topics',
        url: 'https://www.apa.org/topics',
        publisher: 'APA',
      },
    ],
    areteCommunitySlug: 'philosophy',
  },
  Q: {
    studyFramework:
      'Philosophy clarifies what we can know (Epistemology), how we should live (Ethics), and how to maintain inner steadiness (Stoicism).',
    howToMaster: [
      'Read primary texts directly—Epictetus’ Enchiridion, Marcus Aurelius’ Meditations, Aristotle’s Nicomachean Ethics.',
      'Practice steelmanning the strongest version of every opposing worldview.',
    ],
    videos: [
      {
        title: 'Crash Course Philosophy — 46-Episode Series',
        url: 'https://www.youtube.com/watch?v=Ra1Dmz-5HjU&list=PL8dPuuaLjXtNgK6MZPWdYldOHQYQBoSIJ',
        channel: 'CrashCourse',
        description: 'Complete introductory journey across logic, ethics, Stoicism, existentialism, and political philosophy.',
      },
    ],
    subreddits: [
      {
        name: 'r/AskPhilosophy',
        url: 'https://www.reddit.com/r/AskPhilosophy/',
        why: 'Academic-standard Q&A on classical and modern philosophical texts.',
      },
      {
        name: 'r/Stoicism',
        url: 'https://www.reddit.com/r/Stoicism/',
        why: 'Daily Stoic ethics, virtue cultivation, and practical self-command.',
      },
    ],
    references: [
      {
        title: 'Stanford Encyclopedia of Philosophy — Stoicism',
        url: 'https://plato.stanford.edu/entries/stoicism/',
        publisher: 'Stanford University',
      },
    ],
    areteCommunitySlug: 'philosophy',
  },
  R: {
    studyFramework:
      'History gives context to modern institutions, borders, technology, and human ambition—always grounded in primary documents and archaeological evidence.',
    howToMaster: [
      'Read primary inscriptions, letters, and constitutions alongside modern historiography.',
      'Avoid judging past eras solely by present assumptions; understand the constraints people faced.',
    ],
    videos: [
      {
        title: 'Crash Course World History — Complete Playlist',
        url: 'https://www.youtube.com/watch?v=Yocja_N5s1I&list=PLBDA2E52FB1EF80C9',
        channel: 'CrashCourse',
        description: 'Fast-paced global synthesis from early agrarian civilizations to the modern world.',
      },
    ],
    subreddits: [
      {
        name: 'r/AskHistorians',
        url: 'https://www.reddit.com/r/AskHistorians/',
        why: 'Gold-standard, source-cited historical essays moderated by professional historians.',
      },
      {
        name: 'r/IndianHistory',
        url: 'https://www.reddit.com/r/IndianHistory/',
        why: 'Evidence-based discussions on South Asian civilizations, empires, and archival history.',
      },
    ],
    references: [
      {
        title: 'NCERT History Textbooks (Official Portal)',
        url: 'https://ncert.nic.in/textbook.php',
        publisher: 'NCERT, Government of India',
      },
    ],
    areteCommunitySlug: 'history',
  },
  AD: {
    studyFramework:
      'Human Performance combines progressive mechanical tension, aerobic capacity, joint durability, and sleep recovery into decades of physical capability.',
    howToMaster: [
      'Track progressive overload (reps, load, or clean technique) rather than chasing random soreness.',
      'Balance resistance training with Zone 2 aerobic endurance and 7–9 hours of consistent sleep.',
    ],
    videos: [
      {
        title: 'Jeff Nippard — Science-Based Strength & Hypertrophy Guides',
        url: 'https://www.youtube.com/@JeffNippard',
        channel: 'Jeff Nippard',
        description: 'Evidence-based exercise mechanics, programming fundamentals, and peer-reviewed training breakdowns.',
      },
    ],
    subreddits: [
      {
        name: 'r/fitness',
        url: 'https://www.reddit.com/r/fitness/',
        why: 'Proven beginner-to-intermediate strength and conditioning wiki.',
      },
      {
        name: 'r/AdvancedFitness',
        url: 'https://www.reddit.com/r/AdvancedFitness/',
        why: 'Biomechanics and peer-reviewed exercise physiology.',
      },
    ],
    references: [
      {
        title: 'WHO Guidelines on Physical Activity and Sedentary Behaviour',
        url: 'https://www.who.int/publications/i/item/9789240015128',
        publisher: 'World Health Organization',
      },
    ],
    areteCommunitySlug: 'fitness',
  },
  INDIA: {
    studyFramework:
      'The India Knowledge Programme builds grounded civic, historical, constitutional, and regional literacy across India’s Union, 28 States, and 8 Union Territories.',
    howToMaster: [
      'Always verify constitutional provisions against the official India Code text and Supreme Court judgments.',
      'For state & current affairs data, check publication and verification timestamps before citing officeholders or statistics.',
    ],
    videos: [
      {
        title: 'Indus Valley Civilization: Crash Course World History #2',
        url: 'https://www.youtube.com/watch?v=n7ndRwqJYDM',
        channel: 'CrashCourse',
        description: 'Foundational visual overview of early Indian civilization, urban planning, and trade.',
      },
      {
        title: 'Samvidhaan: Making of the Constitution of India (Sansad TV)',
        url: 'https://www.youtube.com/results?search_query=Samvidhaan+Sansad+TV+Episode+1',
        channel: 'Sansad TV (Rajya Sabha TV)',
        description: 'Search the official 10-part series dramatizing Constituent Assembly debates.',
      },
    ],
    subreddits: [
      {
        name: 'r/IndianHistory',
        url: 'https://www.reddit.com/r/IndianHistory/',
        why: 'Historical research and primary sources across Indian dynasties and modern history.',
      },
      {
        name: 'r/geopolitics',
        url: 'https://www.reddit.com/r/geopolitics/',
        why: 'Strategic analysis of foreign policy, trade corridors, and regional alliances.',
      },
    ],
    references: [
      {
        title: 'India Code — Official Constitution & Central Acts',
        url: 'https://www.indiacode.nic.in/',
        publisher: 'Ministry of Law and Justice, Government of India',
      },
      {
        title: 'Know India — States & Union Territories Portal',
        url: 'https://knowindia.india.gov.in/',
        publisher: 'National Informatics Centre (NIC), Government of India',
      },
    ],
    areteCommunitySlug: 'politics',
  },
  SPORTS: {
    studyFramework:
      'Understanding a sport deeply means knowing its official rulebook, spatial geometry, tactical phases, conditioning demands, and historic rivalries.',
    howToMaster: [
      'Read the official International Federation laws/rules first so subtle refereeing or scoring calls make immediate sense.',
      'Study match momentum through tactical matchups rather than highlight reels alone.',
    ],
    videos: [
      {
        title: 'GothamChess — Chess Strategy, Openings & Fundamentals',
        url: 'https://www.youtube.com/@GothamChess',
        channel: 'GothamChess',
        description: 'Accessible, high-energy tactical and strategic chess instruction for beginners through club players.',
      },
    ],
    subreddits: [
      {
        name: 'r/chess',
        url: 'https://www.reddit.com/r/chess/',
        why: 'Active community for chess tactics, game analysis, and tournament coverage.',
      },
    ],
    references: [
      {
        title: 'Marylebone Cricket Club — Laws of Cricket',
        url: 'https://www.lords.org/mcc/the-laws-of-cricket',
        publisher: 'MCC',
      },
      {
        title: 'International Olympic Committee — Sports Directory',
        url: 'https://olympics.com/en/sports/',
        publisher: 'IOC',
      },
    ],
    areteCommunitySlug: 'fitness',
  },
};

export function getDomainGuide(categoryCode: string, programType?: string): DomainGuide {
  if (
    programType === 'india' ||
    programType === 'india_state' ||
    programType === 'india_ut' ||
    programType === 'west_bengal' ||
    programType === 'odisha' ||
    programType === 'current_affairs' ||
    categoryCode.startsWith('IN-')
  ) {
    return DOMAIN_GUIDES.INDIA;
  }

  if (programType === 'sports' || categoryCode === 'SP') {
    return DOMAIN_GUIDES.SPORTS;
  }

  if (DOMAIN_GUIDES[categoryCode]) {
    return DOMAIN_GUIDES[categoryCode];
  }

  // Intelligent category-group mapping for remaining codes (I, L, N, O, P, S, T, U, V, W, X, Y, Z, AA-AM)
  const mapToBase: Record<string, string> = {
    I: 'B',
    L: 'J',
    N: 'Q',
    O: 'R',
    P: 'R',
    S: 'INDIA',
    T: 'R',
    U: 'INDIA',
    V: 'R',
    W: 'Q',
    X: 'C',
    Y: 'C',
    Z: 'G',
    AA: 'G',
    AB: 'C',
    AC: 'R',
    AE: 'M',
    AF: 'F',
    AG: 'E',
    AH: 'C',
    AI: 'A',
    AJ: 'A',
    AK: 'A',
    AL: 'H',
    AM: 'Q',
  };

  const mapped = mapToBase[categoryCode] ?? 'A';
  return DOMAIN_GUIDES[mapped] ?? DOMAIN_GUIDES.A;
}

export const COMMUNITY_CURATED_SUBREDDITS: Record<string, CuratedSubreddit[]> = {
  philosophy: [
    { name: 'r/AskPhilosophy', url: 'https://www.reddit.com/r/AskPhilosophy/', why: 'Rigorous academic philosophy Q&A' },
    { name: 'r/AcademicPhilosophy', url: 'https://www.reddit.com/r/AcademicPhilosophy/', why: 'Research papers & advanced philosophical debates' },
    { name: 'r/Stoicism', url: 'https://www.reddit.com/r/Stoicism/', why: 'Practical Stoic ethics and self-command' },
  ],
  science: [
    { name: 'r/askscience', url: 'https://www.reddit.com/r/askscience/', why: 'Panel-vetted physics, biology & chemistry answers' },
    { name: 'r/science', url: 'https://www.reddit.com/r/science/', why: 'Peer-reviewed scientific discoveries' },
  ],
  history: [
    { name: 'r/AskHistorians', url: 'https://www.reddit.com/r/AskHistorians/', why: 'Strict source-cited historical essays' },
    { name: 'r/IndianHistory', url: 'https://www.reddit.com/r/IndianHistory/', why: 'Subcontinental history & archaeology' },
  ],
  politics: [
    { name: 'r/geopolitics', url: 'https://www.reddit.com/r/geopolitics/', why: 'Moderated international strategy & statecraft' },
    { name: 'r/asklegal', url: 'https://www.reddit.com/r/asklegal/', why: 'General legal literacy discussions' },
  ],
  technology: [
    { name: 'r/computerScience', url: 'https://www.reddit.com/r/computerScience/', why: 'Algorithms, systems & CS theory' },
    { name: 'r/MachineLearning', url: 'https://www.reddit.com/r/MachineLearning/', why: 'AI models, papers & engineering benchmarks' },
    { name: 'r/learnprogramming', url: 'https://www.reddit.com/r/learnprogramming/', why: 'Structured coding roadmaps' },
  ],
  finance: [
    { name: 'r/personalfinance', url: 'https://www.reddit.com/r/personalfinance/', why: 'Budgeting, cashflow & debt mastery' },
    { name: 'r/Bogleheads', url: 'https://www.reddit.com/r/Bogleheads/', why: 'Long-term diversified index investing' },
    { name: 'r/academiceconomics', url: 'https://www.reddit.com/r/academiceconomics/', why: 'Economic theory & empirical policy' },
  ],
  fitness: [
    { name: 'r/fitness', url: 'https://www.reddit.com/r/fitness/', why: 'Evidence-based training programs & wiki' },
    { name: 'r/AdvancedFitness', url: 'https://www.reddit.com/r/AdvancedFitness/', why: 'Sports science & biomechanics research' },
  ],
  literature: [
    { name: 'r/AskHistorians', url: 'https://www.reddit.com/r/AskHistorians/', why: 'Historical context behind classical literature' },
  ],
};
