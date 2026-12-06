import type { DifficultyLevel, LessonStructuredContent } from '@/types/database';

export interface SeedLessonBundle {
  topic_slug: string;
  subject_slug?: string;
  slug: string;
  title: string;
  level: DifficultyLevel;
  reading_time_minutes: number;
  is_daily_feature: boolean;
  is_time_sensitive?: boolean;
  jurisdiction?: string;
  verification_status: 'verified' | 'editorial_pending' | 'historical';
  content: LessonStructuredContent;
  references: Array<{
    citation_text: string;
    source_title: string;
    source_url: string;
    publisher: string;
    published_year?: string;
    source_type: 'academic' | 'government' | 'court' | 'primary' | 'book' | 'institutional';
  }>;
  resources: Array<{
    resource_type: 'reading' | 'video' | 'primary_source' | 'dataset';
    title: string;
    url: string;
    author_or_channel: string;
    description: string;
  }>;
  quiz?: {
    title: string;
    passing_score: number;
    questions: Array<{
      question_text: string;
      explanation: string;
      difficulty: DifficultyLevel;
      options: Array<{ option_text: string; is_correct: boolean }>;
    }>;
  };
}

export const FEATURED_LESSONS: SeedLessonBundle[] = [
  {
    topic_slug: 'topic-a-first-principles-thinking',
    subject_slug: 'a-first-principles-thinking',
    slug: 'first-principles-thinking-foundations',
    title: 'First Principles Thinking: Reasoning from Fundamental Truths',
    level: 'beginner',
    reading_time_minutes: 9,
    is_daily_feature: true,
    verification_status: 'verified',
    content: {
      introduction:
        'Most daily decisions rely on analogy—copying what others do or repeating established habits. First principles thinking reverses that habit by stripping a problem down to its undeniable physical, logical, or economic building blocks and reasoning upward from there.',
      what_is_this:
        'First principles thinking is a disciplined method of inquiry in which you break a complex system or belief into its most basic, foundational truths that cannot be reduced further, and then reconstruct original solutions from those truths.',
      why_understand:
        'Reasoning by analogy works when environments are stable, yet it traps you inside inherited assumptions when conditions change. Knowing how to reason from first principles protects you from groupthink, exposes hidden bottlenecks, and builds genuine intellectual independence.',
      simple_explanation:
        'Think of cooking versus following a recipe. A recipe follower only swaps ingredients slightly (reasoning by analogy). A chef who understands heat, acid, fat, salt, and moisture (first principles) can invent a dish from whatever is in the kitchen.',
      detailed_explanation:
        'Aristotle defined a first principle (archē) as "the first basis from which a thing is known." In practice, the method follows three disciplined steps: (1) Identify and write down your current assumptions about a problem; (2) Deconstruct the problem into irreducible physical, mathematical, or human constraints using Socratic questioning; (3) Reassemble a new solution using only those verified constraints, checking every step for hidden leaps.',
      real_world_examples: [
        {
          title: 'Engineering Cost Deconstruction',
          description:
            'Instead of accepting the market price of a finished industrial assembly as fixed, engineers list raw material weights (steel, aluminum, silicon, copper) and energy inputs to determine the true physical cost floor versus manufacturing and coordination overhead.',
        },
        {
          title: 'Personal Fitness Programming',
          description:
            'Rather than copying a celebrity routine, first principles asks: What drives muscular adaptation? Mechanical tension, progressive overload, sufficient protein/energy, and adequate sleep recovery.',
        },
      ],
      important_concepts: [
        {
          term: 'Reasoning by Analogy',
          explanation: 'Solving a problem by imitating existing solutions with minor variations.',
        },
        {
          term: 'Irreducible Constraint',
          explanation: 'A boundary imposed by physics, logic, mathematics, or verified law that cannot be wished away.',
        },
        {
          term: 'Socratic Questioning',
          explanation: 'Systematically asking "How do I know this is true?" until reaching verifiable evidence.',
        },
      ],
      historical_background:
        'Formalized in classical Greek philosophy—especially in Aristotle’s Metaphysics and Euclid’s axiomatic geometry (The Elements)—first principles reasoning later powered the Scientific Revolution through Galileo, Newton, and Descartes.',
      practical_applications: [
        'Audit one recurring expense or career assumption each week by listing what is strictly required versus habitual.',
        'When reading persuasive media claims, separate the underlying verifiable facts from the commentary layered on top.',
        'Before adopting a productivity tool or habit, state the core cognitive bottleneck it is supposed to solve.',
      ],
      common_misconceptions: [
        {
          misconception: 'First principles means ignoring all prior expertise.',
          reality:
            'It means understanding why expert rules exist so you know when they apply and when foundational constraints have shifted.',
        },
        {
          misconception: 'You should use first principles for every minor choice.',
          reality:
            'Rebuilding everything from scratch is mentally expensive. Use analogy for routine low-stakes choices and first principles for high-stakes or stuck problems.',
        },
      ],
      important_terminology: [
        { term: 'Axiom', definition: 'A foundational statement accepted as true as the starting point of deduction.' },
        { term: 'Archē', definition: 'Ancient Greek philosophical term for origin, root cause, or primary principle.' },
        { term: 'Heuristic', definition: 'A practical rule of thumb that trades guaranteed optimality for speed.' },
      ],
      key_takeaways: [
        'Separate verifiable constraints from inherited social conventions.',
        'Use Socratic questioning to test whether an assumption is physical fact or mere habit.',
        'Reserve deep first-principles deconstruction for high-leverage problems.',
      ],
    },
    references: [
      {
        citation_text: 'Stanford Encyclopedia of Philosophy — Aristotle’s Metaphysics & First Principles',
        source_title: 'Aristotle’s Metaphysics',
        source_url: 'https://plato.stanford.edu/entries/aristotle-metaphysics/',
        publisher: 'Stanford University',
        source_type: 'academic',
      },
      {
        citation_text: 'Stanford Encyclopedia of Philosophy — Ancient Epistemology',
        source_title: 'Epistemology in Ancient Philosophy',
        source_url: 'https://plato.stanford.edu/entries/epistemology-ancient/',
        publisher: 'Stanford University',
        source_type: 'academic',
      },
    ],
    resources: [
      {
        resource_type: 'reading',
        title: 'Aristotle on First Principles (Stanford Encyclopedia)',
        url: 'https://plato.stanford.edu/entries/aristotle-metaphysics/',
        author_or_channel: 'Stanford Encyclopedia of Philosophy',
        description: 'Rigorous philosophical overview of primary principles and demonstrative knowledge.',
      },
    ],
    quiz: {
      title: 'Check Your Understanding: First Principles Thinking',
      passing_score: 70,
      questions: [
        {
          question_text: 'How does first principles reasoning differ from reasoning by analogy?',
          explanation:
            'Reasoning by analogy modifies existing conventions, whereas first principles strips a problem down to fundamental verifiable truths and builds upward.',
          difficulty: 'beginner',
          options: [
            { option_text: 'It imitates the most popular current solution with minor tweaks', is_correct: false },
            { option_text: 'It deconstructs a problem to irreducible truths and reconstructs from them', is_correct: true },
            { option_text: 'It rejects mathematics and empirical evidence in favor of intuition', is_correct: false },
          ],
        },
        {
          question_text: 'When is reasoning by analogy generally preferable to full first-principles analysis?',
          explanation:
            'First-principles thinking requires heavy cognitive effort; analogies/heuristics are efficient for routine, low-stakes decisions in stable contexts.',
          difficulty: 'beginner',
          options: [
            { option_text: 'For routine, low-stakes decisions where proven conventions work well', is_correct: true },
            { option_text: 'When trying to invent an entirely new industry cost structure', is_correct: false },
            { option_text: 'Whenever an industry convention feels outdated', is_correct: false },
          ],
        },
      ],
    },
  },
  {
    topic_slug: 'in-con-fundamental-rights',
    slug: 'fundamental-rights-indian-constitution',
    title: 'Fundamental Rights under Part III of the Constitution of India',
    level: 'beginner',
    reading_time_minutes: 12,
    is_daily_feature: false,
    is_time_sensitive: false,
    jurisdiction: 'Republic of India',
    verification_status: 'verified',
    content: {
      introduction:
        'Part III (Articles 12 to 35) of the Constitution of India guarantees Fundamental Rights to protect individual liberty, equality before law, and dignity against arbitrary state action.',
      what_is_this:
        'Fundamental Rights are justiciable constitutional guarantees—meaning citizens and, in several articles, all persons can approach the Supreme Court (Article 32) or High Courts (Article 226) directly for their enforcement.',
      why_understand:
        'Understanding Part III equips citizens to know both the scope of constitutional liberty and the reasonable restrictions established by law to balance public order, sovereignty, and morality.',
      simple_explanation:
        'Think of Fundamental Rights as a constitutional shield. While Parliament and State Legislatures can make laws, those laws cannot violate the core freedoms protected in Part III unless they meet strict constitutional standards.',
      detailed_explanation:
        'Originally seven categories, the Constitution currently recognizes six Fundamental Rights after the 44th Constitutional Amendment Act, 1978 moved the Right to Property (Article 31) to a constitutional legal right under Article 300A. The six rights are: (1) Right to Equality (Articles 14–18), (2) Right to Freedom (Articles 19–22), (3) Right against Exploitation (Articles 23–24), (4) Right to Freedom of Religion (Articles 25–28), (5) Cultural and Educational Rights (Articles 29–30), and (6) Right to Constitutional Remedies (Article 32).',
      real_world_examples: [
        {
          title: 'Article 21 & Procedural Fairness',
          description:
            'Article 21 states that no person shall be deprived of life or personal liberty except according to procedure established by law, which the Supreme Court interpreted in Maneka Gandhi v. Union of India (1978) to require procedures that are fair, just, and reasonable.',
        },
        {
          title: 'Writ Jurisdiction (Article 32 & 226)',
          description:
            'Courts issue five classical writs—Habeas Corpus, Mandamus, Prohibition, Quo Warranto, and Certiorari—to enforce rights and check unlawful detention or excess of jurisdiction.',
        },
      ],
      important_concepts: [
        { term: 'Justiciability', explanation: 'Enforceable directly by courts of law upon violation.' },
        { term: 'Reasonable Restrictions', explanation: 'Express constitutional grounds (such as public order or national security) on which rights like Article 19(1) may be regulated by law.' },
        { term: 'Basic Structure Doctrine', explanation: 'Judicial principle (Kesavananda Bharati, 1973) holding that constitutional amendments cannot destroy the Constitution’s foundational framework.' },
      ],
      historical_background:
        'Inspired by the 1928 Nehru Report, the 1931 Karachi Resolution of the Indian National Congress, and comparative bills of rights, Part III was drafted by the Constituent Assembly’s Advisory Committee on Fundamental Rights chaired by Sardar Vallabhbhai Patel.',
      practical_applications: [
        'Read the exact text of Articles 14, 19, 21, and 32 via India Code before citing constitutional claims.',
        'Distinguish between Fundamental Rights (Part III, enforceable in court) and Directive Principles (Part IV, guiding governance).',
      ],
      common_misconceptions: [
        {
          misconception: 'Fundamental Rights are absolute and without limits.',
          reality:
            'Most Fundamental Rights are subject to constitutionally specified reasonable restrictions and apply differently to citizens versus non-citizens (e.g., Article 19 applies to citizens, whereas Articles 14 and 21 apply to all persons).',
        },
      ],
      important_terminology: [
        { term: 'Habeas Corpus', definition: 'Writ requiring a detained person to be brought before a court to examine the legality of detention.' },
        { term: 'Article 12 ("The State")', definition: 'Defines the Union and State governments, legislatures, and local/other authorities bound by Part III.' },
      ],
      key_takeaways: [
        'Part III (Articles 12–35) establishes six enforceable Fundamental Rights.',
        'Article 32 empowers citizens to petition the Supreme Court directly for enforcement.',
        'Constitutional literacy requires reading primary articles alongside judicial interpretation.',
      ],
    },
    references: [
      {
        citation_text: 'Constitution of India — Part III (Articles 12–35), Official Legislative Text',
        source_title: 'The Constitution of India (India Code)',
        source_url: 'https://www.indiacode.nic.in/handle/123456789/15240',
        publisher: 'Ministry of Law and Justice, Government of India',
        source_type: 'government',
      },
      {
        citation_text: 'NCERT — Indian Constitution at Work (Chapter 2: Rights in the Indian Constitution)',
        source_title: 'Indian Constitution at Work',
        source_url: 'https://ncert.nic.in/textbook.php?keps2=2-10',
        publisher: 'National Council of Educational Research and Training (NCERT)',
        source_type: 'institutional',
      },
    ],
    resources: [
      {
        resource_type: 'primary_source',
        title: 'Official Text of the Constitution of India — Legislative Department',
        url: 'https://legislative.gov.in/constitution-of-india/',
        author_or_channel: 'Government of India',
        description: 'Official updated text of the Constitution of India in English and Hindi.',
      },
    ],
    quiz: {
      title: 'Check Your Understanding: Fundamental Rights of India',
      passing_score: 70,
      questions: [
        {
          question_text: 'Which Article guarantees the Right to Constitutional Remedies in the Supreme Court?',
          explanation: 'Article 32 guarantees the right to move the Supreme Court for the enforcement of Fundamental Rights.',
          difficulty: 'beginner',
          options: [
            { option_text: 'Article 14', is_correct: false },
            { option_text: 'Article 21', is_correct: false },
            { option_text: 'Article 32', is_correct: true },
          ],
        },
        {
          question_text: 'Which Constitutional Amendment removed the Right to Property from Part III?',
          explanation: 'The 44th Amendment Act, 1978 moved the Right to Property to Article 300A as a constitutional legal right.',
          difficulty: 'intermediate',
          options: [
            { option_text: '42nd Amendment Act, 1976', is_correct: false },
            { option_text: '44th Amendment Act, 1978', is_correct: true },
            { option_text: '73rd Amendment Act, 1992', is_correct: false },
          ],
        },
      ],
    },
  },
  {
    topic_slug: 'topic-k-personal-finance',
    subject_slug: 'k-personal-finance',
    slug: 'personal-finance-foundations',
    title: 'Personal Finance Foundations: Cashflow, Emergency Reserves & Compounding',
    level: 'beginner',
    reading_time_minutes: 10,
    is_daily_feature: false,
    verification_status: 'verified',
    content: {
      introduction:
        'Financial competence is not about predicting short-term markets; it is about structuring income, expenses, liquidity, risk protection, and patient compounding so money serves your life goals.',
      what_is_this:
        'Personal finance is the disciplined management of household cashflow, debt, emergency liquidity, insurance protection, taxes, and long-term investments.',
      why_understand:
        'Even high earners experience financial fragility when fixed obligations outpace cash reserves. Understanding compounding and downside protection turns income into durable freedom of choice.',
      simple_explanation:
        'Build a financial house from the bottom up: first control monthly cashflow, second build an emergency cash buffer, third insure catastrophic risks, fourth eliminate high-interest debt, and fifth invest consistently for the long run.',
      detailed_explanation:
        'Compounding works exponentially over time: A = P(1 + r)^n. Notice that time (n) sits in the exponent. Starting early with modest savings often outperforms starting late with larger sums. Equally important is avoiding negative compounding—such as revolving credit card debt where interest rates rapidly erode net worth.',
      real_world_examples: [
        {
          title: 'Emergency Buffer Preventing Forced Asset Sales',
          description:
            'Holding 3 to 6 months of essential living expenses in liquid, low-volatility instruments ensures an unexpected medical bill or job transition does not force you to sell long-term investments during a market downturn.',
        },
      ],
      important_concepts: [
        { term: 'Savings Rate', explanation: 'Percentage of after-tax income retained after living expenses.' },
        { term: 'Inflation-Adjusted (Real) Return', explanation: 'Nominal return minus inflation, measuring true purchasing power growth.' },
        { term: 'Asset Allocation', explanation: 'Dividing capital across equities, fixed income, cash, and real assets according to time horizon and risk capacity.' },
      ],
      historical_background:
        'Modern household finance draws on mid-20th-century lifecycle consumption theory (Modigliani) and portfolio diversification theory (Markowitz).',
      practical_applications: [
        'Track every recurring subscription and fixed expense for 30 days.',
        'Automate transfers to a separate reserve or investment account on payday.',
      ],
      common_misconceptions: [
        {
          misconception: 'Investing is only for people with large starting capital.',
          reality:
            'Consistent automated contributions paired with low-cost diversified instruments leverage time rather than starting size.',
        },
      ],
      important_terminology: [
        { term: 'Net Worth', definition: 'Total assets owned minus total liabilities owed.' },
        { term: 'Liquidity', definition: 'How quickly an asset can be converted to cash without significant loss of value.' },
      ],
      key_takeaways: [
        'Protect downside (emergency fund + insurance) before chasing upside.',
        'High-interest consumer debt compounds against you faster than most safe investments compound for you.',
        'Savings rate and time horizon dominate early wealth building.',
      ],
    },
    references: [
      {
        citation_text: 'Reserve Bank of India — Financial Education Initiative',
        source_title: 'RBI Financial Literacy Guides',
        source_url: 'https://www.rbi.org.in/financialeducation/Home.aspx',
        publisher: 'Reserve Bank of India',
        source_type: 'institutional',
      },
    ],
    resources: [
      {
        resource_type: 'reading',
        title: 'RBI Financial Education Resources',
        url: 'https://www.rbi.org.in/financialeducation/Home.aspx',
        author_or_channel: 'Reserve Bank of India',
        description: 'Official public financial literacy booklets covering budgeting, banking, and risk awareness.',
      },
    ],
  },
  {
    topic_slug: 'topic-f-sleep-science',
    subject_slug: 'f-sleep-science',
    slug: 'sleep-science-circadian-physiology',
    title: 'Sleep Science: Circadian Rhythms, Sleep Architecture & Cognitive Recovery',
    level: 'beginner',
    reading_time_minutes: 9,
    is_daily_feature: false,
    verification_status: 'verified',
    content: {
      medical_disclaimer:
        'Educational Information Notice: This lesson provides general scientific and physiological education. It is not medical advice, diagnosis, or treatment. Consult a qualified physician for sleep disorders or health concerns.',
      introduction:
        'Sleep is an active, highly organized biological state during which the brain consolidates memory, regulates hormones, repairs tissue, and clears metabolic byproducts.',
      what_is_this:
        'Sleep science examines the two interacting biological processes governing rest: the circadian rhythm (Process C, our ~24-hour internal clock) and homeostatic sleep pressure (Process S, driven largely by adenosine accumulation while awake).',
      why_understand:
        'Chronic sleep restriction impairs attention, emotional regulation, reaction speed, metabolic health, and physical recovery—often without the individual accurately perceiving their own impairment.',
      simple_explanation:
        'Your body runs two timers: an internal 24-hour sunlight clock telling you when it is day or night, and an hourglass that fills with sleep pressure every hour you stay awake.',
      detailed_explanation:
        'Human sleep cycles roughly every 90 minutes through non-REM stages (N1, N2, and slow-wave deep sleep N3) and REM (Rapid Eye Movement) sleep. Early-night cycles are richer in N3 deep sleep (linked to physical restoration and growth hormone pulse), while early-morning cycles are richer in REM sleep (linked to emotional processing and creative memory integration).',
      real_world_examples: [
        {
          title: 'Morning Daylight Anchoring',
          description:
            'Exposure to natural outdoor light soon after waking activates melanopsin retinal ganglion cells, signaling the suprachiasmatic nucleus (SCN) to synchronize alertness and set the timer for evening melatonin release.',
        },
      ],
      important_concepts: [
        { term: 'Circadian Rhythm', explanation: 'Endogenous ~24-hour biological oscillation entrained by light and meal timing.' },
        { term: 'Adenosine', explanation: 'Nucleoside that builds up during wakefulness to promote sleep pressure; caffeine temporarily blocks its receptors.' },
        { term: 'Slow-Wave Sleep (N3)', explanation: 'Deepest NREM stage characterized by delta brain waves and restorative physiology.' },
      ],
      historical_background:
        'Modern sleep science accelerated after the discovery of REM sleep in 1953 by Eugene Aserinsky and Nathaniel Kleitman using electroencephalography (EEG).',
      practical_applications: [
        'Keep a consistent wake time across weekdays and weekends.',
        'Dim bright overhead screens and blue-rich lighting 60 minutes before sleep.',
        'Maintain a cool, dark, quiet sleeping environment.',
      ],
      common_misconceptions: [
        {
          misconception: 'You can fully catch up on chronic weekday sleep debt in one Sunday morning.',
          reality:
            'While recovery sleep helps reduce acute fatigue, irregular wake times shift circadian timing ("social jetlag") and do not immediately restore all cognitive deficits.',
        },
      ],
      important_terminology: [
        { term: 'Suprachiasmatic Nucleus (SCN)', definition: 'Master circadian pacemaker located in the hypothalamus.' },
        { term: 'REM Sleep', definition: 'Sleep stage marked by vivid dreaming, rapid eye movements, and temporary skeletal muscle atonia.' },
      ],
      key_takeaways: [
        'Consistent wake times and morning daylight anchor circadian alignment.',
        'NREM deep sleep and REM sleep serve complementary physical and cognitive functions.',
        'General sleep education complements—never replaces—clinical evaluation when persistent sleep symptoms occur.',
      ],
    },
    references: [
      {
        citation_text: 'National Institute of Neurological Disorders and Stroke — Brain Basics: Understanding Sleep',
        source_title: 'Brain Basics: Understanding Sleep',
        source_url: 'https://www.ninds.nih.gov/health-information/public-education/brain-basics/brain-basics-understanding-sleep',
        publisher: 'National Institutes of Health (NIH)',
        source_type: 'institutional',
      },
    ],
    resources: [
      {
        resource_type: 'reading',
        title: 'NIH NINDS: Brain Basics — Understanding Sleep',
        url: 'https://www.ninds.nih.gov/health-information/public-education/brain-basics/brain-basics-understanding-sleep',
        author_or_channel: 'National Institutes of Health',
        description: 'Peer-reviewed public overview of sleep stages, circadian mechanisms, and neurotransmitters.',
      },
    ],
  },
  {
    topic_slug: 'wb-bengal-renaissance',
    slug: 'bengal-renaissance-intellectual-awakening',
    title: 'The Bengal Renaissance: Social Reform, Reason & Literary Awakening',
    level: 'intermediate',
    reading_time_minutes: 11,
    is_daily_feature: false,
    jurisdiction: 'West Bengal, India',
    verification_status: 'verified',
    content: {
      introduction:
        'Spanning the early 19th to early 20th centuries, the Bengal Renaissance was a transformative cultural, intellectual, scientific, and social reform movement centered in Calcutta (now Kolkata) and across Bengal.',
      what_is_this:
        'It was an era of critical self-examination in which Bengali thinkers engaged with classical Indian philosophy, modern science, printing presses, and Western Enlightenment ideas to challenge social orthodoxy and build modern institutions.',
      why_understand:
        'Many pillars of modern Indian education, women’s rights, vernacular prose, scientific research, and civic journalism originated during this period.',
      simple_explanation:
        'As printing presses, schools, and debate societies grew in 19th-century Bengal, scholars began questioning rigid customs and creating modern Bengali literature, science laboratories, and reform movements.',
      detailed_explanation:
        'Key milestones include Raja Ram Mohan Roy’s founding of the Brahmo Samaj (1828) and campaign leading to the abolition of Sati (1829); Ishwar Chandra Vidyasagar’s advocacy for widow remarriage (1856) and modern Bengali pedagogy; the literary breakthroughs of Bankim Chandra Chattopadhyay, Michael Madhusudan Dutt, and Nobel laureate Rabindranath Tagore; and pioneering scientific institutions led by Jagadish Chandra Bose, Prafulla Chandra Ray, and Satyendra Nath Bose.',
      real_world_examples: [
        {
          title: 'Institution Building Over Mere Critique',
          description:
            'Reformers did not stop at essays; they founded Hindu College (1817, later Presidency University), Bethune School for girls’ education (1849), Visva-Bharati, and the Indian Association for the Cultivation of Science (1876).',
        },
      ],
      important_concepts: [
        { term: 'Brahmo Samaj', explanation: 'Reformist movement emphasizing monotheism, rational inquiry, and social reform.' },
        { term: 'Young Bengal Movement', explanation: 'Rationalist student circle around Henry Louis Vivian Derozio at Hindu College.' },
      ],
      historical_background:
        'Anchored in Calcutta’s emergence as the administrative capital of British India until 1911, the movement drew both from Sanskrit/Persian scholarship and European scientific literature.',
      practical_applications: [
        'Study how translation, vernacular publishing, and civic societies can elevate public literacy across generations.',
      ],
      common_misconceptions: [
        {
          misconception: 'The Bengal Renaissance was purely a copy of European culture.',
          reality:
            'Thinkers like Ram Mohan Roy, Vidyasagar, Swami Vivekananda, and Tagore actively synthesized Indian philosophical traditions with modern scientific and civic tools.',
        },
      ],
      important_terminology: [
        { term: 'Bhadralok', definition: 'Educated Bengali social stratum active in literary, administrative, and reform institutions during the 19th–20th centuries.' },
      ],
      key_takeaways: [
        'Social reform, vernacular literature, and scientific institution-building reinforced one another.',
        'Critical inquiry into one’s own society was central to India’s broader modern awakening.',
      ],
    },
    references: [
      {
        citation_text: 'Encyclopaedia Britannica — Brahmo Samaj & 19th-Century Indian Reform',
        source_title: 'Brahmo Samaj',
        source_url: 'https://www.britannica.com/topic/Brahmo-Samaj',
        publisher: 'Encyclopaedia Britannica',
        source_type: 'institutional',
      },
    ],
    resources: [
      {
        resource_type: 'reading',
        title: 'Bengal Renaissance Overview — Britannica',
        url: 'https://www.britannica.com/topic/Brahmo-Samaj',
        author_or_channel: 'Encyclopaedia Britannica',
        description: 'Historical reference on 19th-century intellectual and social reform in Bengal.',
      },
    ],
  },
  {
    topic_slug: 'od-ancient-kalinga-and-kalinga-war',
    slug: 'ancient-kalinga-and-kalinga-war',
    title: 'Ancient Kalinga & the Kalinga War (c. 261 BCE)',
    level: 'beginner',
    reading_time_minutes: 9,
    is_daily_feature: false,
    jurisdiction: 'Odisha, India',
    verification_status: 'verified',
    content: {
      introduction:
        'Located along India’s eastern coast roughly corresponding to modern Odisha and adjoining regions, ancient Kalinga was a prosperous maritime and agrarian kingdom whose fierce resistance to the Mauryan Empire reshaped subcontinental history.',
      what_is_this:
        'This lesson examines Kalinga’s strategic geography, its c. 261 BCE conflict with Emperor Ashoka, and how the war’s devastation triggered Ashoka’s turn toward Dhamma and rock-edict governance.',
      why_understand:
        'Few military campaigns in world history produced such an explicit surviving record of royal remorse and ethical transformation as Ashoka’s Major Rock Edict XIII.',
      simple_explanation:
        'Although the Mauryan Empire won the Kalinga War on the battlefield, the enormous loss of life led Emperor Ashoka to renounce wars of conquest and promote peace, public welfare, and moral tolerance across his empire.',
      detailed_explanation:
        'Kalinga controlled vital Bay of Bengal coastal ports and overland corridors linking northern and southern India. Around the eighth year of his reign (c. 261 BCE), Ashoka campaigned against Kalinga. In Major Rock Edict XIII, Ashoka recorded heavy casualties and deportations, expressing profound sorrow and announcing that conquest by Dhamma (moral righteousness) is the true conquest. Special edicts at Dhauli and Jaugada in modern Odisha specifically instruct imperial officials on humane administration.',
      real_world_examples: [
        {
          title: 'Dhauli & Jaugada Separate Kalinga Edicts',
          description:
            'Rather than placing Rock Edict XIII (describing the war’s carnage) inside Kalinga itself, Ashoka inscribed two Separate Rock Edicts at Dhauli and Jaugada reassuring local citizens that "all people are my children" and ordering impartial justice.',
        },
      ],
      important_concepts: [
        { term: 'Dhamma', explanation: 'Ashoka’s civic ethical code emphasizing non-violence, religious tolerance, and welfare.' },
        { term: 'Major Rock Edict XIII', explanation: 'Primary epigraphic source documenting the Kalinga War and Ashoka’s remorse.' },
      ],
      historical_background:
        'Centuries later, Kalinga re-emerged under King Kharavela of the Mahameghavahana dynasty (recorded in the Hathigumpha inscription at Udayagiri near Bhubaneswar).',
      practical_applications: [
        'Compare epigraphic primary sources (inscriptions carved in stone) against later literary chronicles when studying ancient history.',
      ],
      common_misconceptions: [
        {
          misconception: 'Ashoka dissolved the Mauryan army completely after Kalinga.',
          reality:
            'While he renounced aggressive expansion, Rock Edict XIII warns frontier groups that the state still retained capacity to punish serious disorder.',
        },
      ],
      important_terminology: [
        { term: 'Epigraphy', definition: 'The study of ancient inscriptions engraved on stone, metal, or durable materials.' },
        { term: 'Hathigumpha Inscription', definition: '1st-century BCE Prakrit inscription at Udayagiri detailing King Kharavela’s reign in Kalinga.' },
      ],
      key_takeaways: [
        'Kalinga was a major maritime and strategic kingdom on India’s eastern seaboard.',
        'The c. 261 BCE Kalinga War marked a turning point from military expansion (Bherighosha) to ethical governance (Dhammaghosha).',
      ],
    },
    references: [
      {
        citation_text: 'NCERT — Themes in Indian History Part I (Kings, Farmers and Towns)',
        source_title: 'Themes in Indian History Part I',
        source_url: 'https://ncert.nic.in/textbook.php?lehs1=2-4',
        publisher: 'National Council of Educational Research and Training (NCERT)',
        source_type: 'institutional',
      },
    ],
    resources: [
      {
        resource_type: 'primary_source',
        title: 'NCERT Historical Analysis of Mauryan Inscriptions',
        url: 'https://ncert.nic.in/textbook.php?lehs1=2-4',
        author_or_channel: 'NCERT',
        description: 'Textbook overview of Ashokan inscriptions and early Indian states.',
      },
    ],
  },
  {
    topic_slug: 'sport-cricket',
    slug: 'cricket-rules-formats-and-strategy',
    title: 'Cricket: Laws, Formats, Field Geometry & Tactical Strategy',
    level: 'beginner',
    reading_time_minutes: 10,
    is_daily_feature: false,
    verification_status: 'verified',
    content: {
      introduction:
        'Cricket is a bat-and-ball sport governed by 42 Laws maintained by the Marylebone Cricket Club (MCC) and played internationally under the International Cricket Council (ICC) across Test, One Day International (ODI), and Twenty20 (T20) formats.',
      what_is_this:
        'Two teams of 11 players alternate between batting (scoring runs and protecting wickets) and fielding/bowling (dismissing batters and restricting runs) around an oval field centered on a 22-yard (20.12 m) pitch.',
      why_understand:
        'Appreciating pitch wear, seam vs. spin bowling mechanics, fielding placements, and format-specific risk management turns cricket from passive viewing into a masterclass in applied strategy.',
      simple_explanation:
        'A bowler delivers the ball toward three wooden stumps at the striker’s end. Two batters run between creases to score runs (or hit boundaries for 4 or 6) while the fielding side tries to take 10 wickets.',
      detailed_explanation:
        'Formats reshape strategy fundamentally: Test cricket (up to 5 days, two innings per side, red ball) tests endurance, technique, and pitch deterioration; ODI cricket (50 overs per side, white ball) balances wicket preservation with middle-overs acceleration; T20 cricket (20 overs per side) treats wickets as a resource to maximize scoring rate.',
      real_world_examples: [
        {
          title: 'Powerplay Field Restrictions',
          description:
            'In limited-overs cricket, mandatory early fielding restrictions limit how many fielders may stand outside the 30-yard circle, rewarding aggressive strokeplay while creating slip/catch opportunities for pace bowlers.',
        },
      ],
      important_concepts: [
        { term: 'LBW (Leg Before Wicket)', explanation: 'Dismissal when the ball strikes the batter’s body and would otherwise have hit the stumps, subject to Law 36 pitching and impact rules.' },
        { term: 'Economy Rate vs. Strike Rate', explanation: 'Bowlers balance runs conceded per over (economy) against balls per wicket (strike rate).' },
      ],
      historical_background:
        'Codified in England in the 18th century (first Laws in 1744) and played as an official international Test match between Australia and England in 1877.',
      practical_applications: [
        'Analyze matches by tracking phase-by-phase run rates and bowling matchups (left-arm vs. right-hand batter angles).',
      ],
      common_misconceptions: [
        {
          misconception: 'Test matches ending in a draw mean nothing happened.',
          reality:
            'A fifth-day draw often involves intense tactical brinkmanship, defensive resilience, and declaration timing.',
        },
      ],
      important_terminology: [
        { term: 'Over', definition: 'A set of six legal deliveries bowled consecutively from one end.' },
        { term: 'Maiden Over', definition: 'An over in which no runs are scored off the bat.' },
        { term: 'Crease', definition: 'Painted pitch markings defining safe ground for batters and legal foot placement for bowlers.' },
      ],
      key_takeaways: [
        'The 42 Laws of Cricket (MCC) provide the universal rulebook.',
        'Format constraints (Test, ODI, T20) dictate completely different risk-reward strategies.',
      ],
    },
    references: [
      {
        citation_text: 'Marylebone Cricket Club (MCC) — The Laws of Cricket',
        source_title: 'Laws of Cricket',
        source_url: 'https://www.lords.org/mcc/the-laws-of-cricket',
        publisher: 'Marylebone Cricket Club',
        source_type: 'institutional',
      },
      {
        citation_text: 'International Cricket Council (ICC) — Playing Conditions & Formats',
        source_title: 'ICC Rules and Regulations',
        source_url: 'https://www.icc-cricket.com/about/cricket/rules-and-regulations/playing-conditions',
        publisher: 'International Cricket Council',
        source_type: 'institutional',
      },
    ],
    resources: [
      {
        resource_type: 'primary_source',
        title: 'Official Laws of Cricket (MCC)',
        url: 'https://www.lords.org/mcc/the-laws-of-cricket',
        author_or_channel: 'Marylebone Cricket Club',
        description: 'Official 42 Laws governing cricket worldwide.',
      },
    ],
  },
];

export interface SeedKnowledgeArticle {
  slug: string;
  title: string;
  summary: string;
  category_slug: string;
  temporal_status: 'evergreen' | 'current' | 'historical';
  is_time_sensitive: boolean;
  jurisdiction: string | null;
  original_published_at: string;
  last_verified_at: string;
  infobox: Record<string, string>;
  body_sections: Array<{
    heading: string;
    content: string;
    table?: { headers: string[]; rows: string[][] };
  }>;
  footnotes: Array<{ number: number; text: string; url?: string }>;
  related_article_slugs: string[];
}

export const FEATURED_ARTICLES: SeedKnowledgeArticle[] = [
  {
    slug: 'constitution-of-india-overview',
    title: 'Constitution of India — Structural Overview',
    summary:
      'Encyclopedic reference on the making, structure, schedules, federal distribution of powers, and amendment mechanism of the Constitution of India.',
    category_slug: 'india-constitution-and-politics',
    temporal_status: 'evergreen',
    is_time_sensitive: false,
    jurisdiction: 'Republic of India',
    original_published_at: '2026-12-01T00:00:00Z',
    last_verified_at: '2026-12-01T00:00:00Z',
    infobox: {
      Adopted: '26 November 1949',
      'Came into Force': '26 January 1950',
      'Original Structure': 'Preamble, 395 Articles (22 Parts), 8 Schedules',
      'Current Schedules': '12 Schedules',
      'Amending Authority': 'Parliament of India (Article 368)',
    },
    body_sections: [
      {
        heading: 'Drafting and Adoption',
        content:
          'Drafted by the Constituent Assembly of India between December 1946 and November 1949, with Dr. Rajendra Prasad as Assembly President and Dr. B. R. Ambedkar as Chairman of the Drafting Committee, the Constitution was adopted on 26 November 1949 and commenced on 26 January 1950.',
      },
      {
        heading: 'Three Lists of Legislative Jurisdiction (Seventh Schedule)',
        content:
          'Article 246 and the Seventh Schedule divide law-making powers between the Union and the States across three lists.',
        table: {
          headers: ['Schedule List', 'Authority', 'Illustrative Subjects'],
          rows: [
            ['List I — Union List', 'Parliament of India', 'Defense, Foreign Affairs, Currency, Railways, Atomic Energy'],
            ['List II — State List', 'State Legislatures', 'Public Order, Police, Public Health, Agriculture, Local Government'],
            ['List III — Concurrent List', 'Both (Union prevails on conflict)', 'Criminal Law, Education, Forests, Contracts, Marriage & Succession'],
          ],
        },
      },
      {
        heading: 'Amendment Procedure (Article 368)',
        content:
          'Constitutional amendments require either a special majority in both Houses of Parliament or, for federal provisions (such as presidential elections or Seventh Schedule distributions), a special majority plus ratification by at least half of the State Legislatures.',
      },
    ],
    footnotes: [
      {
        number: 1,
        text: 'Official text of the Constitution of India, Legislative Department, Ministry of Law and Justice.',
        url: 'https://legislative.gov.in/constitution-of-india/',
      },
      {
        number: 2,
        text: 'Kesavananda Bharati v. State of Kerala, (1973) 4 SCC 225 (Basic Structure Doctrine).',
      },
    ],
    related_article_slugs: ['stoicism-philosophical-system'],
  },
  {
    slug: 'stoicism-philosophical-system',
    title: 'Stoicism — Logic, Physics & Practical Ethics',
    summary:
      'Verified encyclopedic overview of ancient Stoicism founded by Zeno of Citium and practiced by Epictetus, Seneca, and Marcus Aurelius.',
    category_slug: 'philosophy',
    temporal_status: 'evergreen',
    is_time_sensitive: false,
    jurisdiction: 'Global',
    original_published_at: '2026-12-01T00:00:00Z',
    last_verified_at: '2026-12-01T00:00:00Z',
    infobox: {
      Founded: 'c. 300 BCE, Athens (Stoa Poikile)',
      Founder: 'Zeno of Citium',
      'Four Cardinal Virtues': 'Wisdom, Courage, Justice, Temperance',
      'Roman Stoics': 'Seneca, Musonius Rufus, Epictetus, Marcus Aurelius',
    },
    body_sections: [
      {
        heading: 'Core Philosophical Architecture',
        content:
          'Stoics divided philosophy into three interdependent disciplines: Logic (clarity of assent and reasoning), Physics (understanding the rational order of nature), and Ethics (living in accordance with reason and civic duty).',
      },
      {
        heading: 'The Dichotomy of Control',
        content:
          'As articulated by Epictetus in the Enchiridion, human flourishing depends on distinguishing between what is up to us (our judgments, intentions, and actions) and what is not wholly up to us (reputation, health outcomes, wealth, and external events).',
      },
      {
        heading: 'The Four Cardinal Virtues',
        content:
          'Stoic ethics organizes character development around four interdependent excellences (aretē).',
        table: {
          headers: ['Virtue', 'Greek Term', 'Practical Expression'],
          rows: [
            ['Wisdom', 'Phronēsis', 'Discerning what is truly good, bad, or indifferent in complex situations'],
            ['Courage', 'Andreia', 'Facing fear, hardship, and social pressure with moral endurance'],
            ['Justice', 'Dikaiosynē', 'Treating fellow citizens fairly and contributing to the common good'],
            ['Temperance', 'Sōphrosynē', 'Self-mastery over impulses, appetites, and anger'],
          ],
        },
      },
    ],
    footnotes: [
      {
        number: 1,
        text: 'Stanford Encyclopedia of Philosophy — Stoicism.',
        url: 'https://plato.stanford.edu/entries/stoicism/',
      },
    ],
    related_article_slugs: ['constitution-of-india-overview'],
  },
];
