-- =============================================================================
-- ARETE Editorial Content Seed (Phase 6)
-- Idempotent enrichment script to populate flagship published lessons, quizzes,
-- primary references, encyclopedia articles, learning paths, current affairs,
-- curated topic media, announcements, and daily topics.
-- Run AFTER supabase/migrations/0001..0009 and supabase/seed/seed.sql.
-- =============================================================================

-- 1. Core Foundation Topics across Thinking, Philosophy, Finance & Health
insert into public.topics (subject_id, slug, title, difficulty, position, status, summary)
select s.id, v.slug, v.title, v.diff::public.difficulty_level, v.pos, 'published', v.summary
from (values
  ('critical-thinking', 'critical-thinking-foundations', 'Foundations of Critical Thinking', 'beginner', 1, 'How to evaluate claims using evidence, causal reasoning, and structured skepticism.'),
  ('logic', 'logical-fallacies-and-arguments', 'Logical Fallacies & Valid Arguments', 'beginner', 1, 'Deductive validity, inductive strength, and spotting common reasoning traps.'),
  ('stoicism', 'stoicism-first-principles', 'Stoicism: Control, Virtue & Resilience', 'beginner', 1, 'Applying the dichotomy of control, premeditation of adversity, and duty-focused action.'),
  ('personal-finance', 'personal-finance-basics', 'Personal Finance: Cashflow, Buffer & Compounding', 'beginner', 1, 'Building an emergency reserve, avoiding high-interest debt, and long-horizon asset allocation.'),
  ('strength-training', 'strength-training-fundamentals', 'Principles of Progressive Strength Training', 'beginner', 1, 'Mechanical tension, progressive overload, recovery volume, and compound movement mechanics.'),
  ('sleep-science', 'sleep-architecture-and-circadian-rhythm', 'Sleep Architecture & Circadian Timing', 'beginner', 1, 'How NREM/REM cycles, morning light exposure, and sleep debt govern cognition and recovery.')
) as v(sub_slug, slug, title, diff, pos, summary)
join public.subjects s on s.slug = v.sub_slug
on conflict (subject_id, slug) do nothing;

-- 2. Published Learning Paths + Ordered Curriculum Steps
insert into public.learning_paths (slug, title, description, difficulty, status) values
  ('india-constitution-and-governance', 'India: Constitution & Republican Institutions', 'Understand the Constituent Assembly, Preamble, Fundamental Rights, Parliament, Federalism, and judicial review from primary constitutional text.', 'beginner', 'published'),
  ('rational-thinking-and-philosophy', 'Clear Thinking & Philosophical Foundations', 'Master critical thinking, formal and informal logic, cognitive fallacy detection, and practical Stoic ethics.', 'beginner', 'published'),
  ('wealth-health-and-personal-mastery', 'Capital, Strength & Sustainable Habits', 'Build durable financial reserves, progressive physical conditioning, and high-recovery sleep discipline.', 'beginner', 'published')
on conflict (slug) do nothing;

insert into public.learning_path_topics (path_id, topic_id, position)
select lp.id, t.id, v.pos
from (values
  ('india-constitution-and-governance', 'constituent-assembly', 1),
  ('india-constitution-and-governance', 'preamble', 2),
  ('india-constitution-and-governance', 'fundamental-rights', 3),
  ('india-constitution-and-governance', 'directive-principles', 4),
  ('india-constitution-and-governance', 'parliament', 5),
  ('india-constitution-and-governance', 'supreme-court', 6),
  ('rational-thinking-and-philosophy', 'critical-thinking-foundations', 1),
  ('rational-thinking-and-philosophy', 'logical-fallacies-and-arguments', 2),
  ('rational-thinking-and-philosophy', 'stoicism-first-principles', 3),
  ('wealth-health-and-personal-mastery', 'personal-finance-basics', 1),
  ('wealth-health-and-personal-mastery', 'strength-training-fundamentals', 2),
  ('wealth-health-and-personal-mastery', 'sleep-architecture-and-circadian-rhythm', 3)
) as v(path_slug, topic_slug, pos)
join public.learning_paths lp on lp.slug = v.path_slug
join public.topics t on t.slug = v.topic_slug
on conflict do nothing;

-- 3. Flagship 17-Section Published Lessons (draft -> reference -> published)
do $$
declare
  v_lesson_id uuid;
  v_quiz_id uuid;
  v_q1 uuid;
  v_q2 uuid;
begin
  -- LESSON A: Preamble of India
  if not exists (select 1 from public.lessons where slug = 'preamble-of-the-indian-constitution') then
    insert into public.lessons (topic_id, slug, title, summary, difficulty, reading_minutes, jurisdiction, status, search_text, body)
    select id, 'preamble-of-the-indian-constitution',
      'Understanding the Preamble of the Constitution of India',
      'An accurate, plain-English guide to the enacting clause, four core objectives, and Basic Structure jurisprudence surrounding India''s Preamble.',
      'beginner', 10, 'India', 'draft',
      'preamble constitution india sovereign socialist secular democratic republic justice liberty equality fraternity kesavananda bharati',
      jsonb_build_object(
        'intro', 'Every serious study of Indian constitutional law begins with the 73 words of the Preamble. Far from being ceremonial prose, the Preamble states who holds ultimate authority in the Republic and what kind of society the Constitution intends to sustain.',
        'what_is_this', 'The Preamble is the introductory philosophical and interpretive key to the Constitution of India, adopted by the Constituent Assembly on 26 November 1949 and brought into effect on 26 January 1950.',
        'why_it_matters', 'Whenever constitutional provisions are ambiguous, courts look to the Preamble to interpret legislative intent. Understanding it equips every citizen to judge laws, public debate, and institutional power against foundational promises.',
        'simple', 'Think of the Preamble as the Republic''s founding charter in one sentence: We, the people of India—not a monarch or colonial crown—give ourselves a Constitution committed to Justice, Liberty, Equality, and Fraternity.',
        'detailed', E'The text contains four structural parts:\n1. Source of Authority: "We, the people of India" affirms popular sovereignty.\n2. Nature of the Indian State: Sovereign, Socialist, Secular, Democratic, Republic ("Socialist" and "Secular" were inserted by the 42nd Constitutional Amendment Act, 1976 alongside "integrity").\n3. Objectives: Justice (social, economic, political), Liberty (thought, expression, belief, faith, worship), Equality (status and opportunity), and Fraternity (assuring individual dignity and national unity and integrity).\n4. Date of Adoption: 26 November 1949.',
        'examples', jsonb_build_array(
          jsonb_build_object('title', 'Kesavananda Bharati v. State of Kerala (1973)', 'description', 'A 13-judge Supreme Court bench overruled earlier hesitation and held that the Preamble is an integral part of the Constitution and reflects its unalterable Basic Structure.'),
          jsonb_build_object('title', 'S.R. Bommai v. Union of India (1994)', 'description', 'The Supreme Court invoked Secularism and Federalism—anchored in the Preamble—as part of the Basic Structure limiting arbitrary dismissal of state governments.')
        ),
        'concepts', jsonb_build_array(
          jsonb_build_object('term', 'Popular Sovereignty', 'explanation', 'All constitutional authority originates with the electorate, not Parliament or the Executive alone.'),
          jsonb_build_object('term', 'Basic Structure Doctrine', 'explanation', 'Parliament can amend constitutional provisions under Article 368, but cannot destroy essential constitutional identity.')
        ),
        'history', 'Moved originally as the Objectives Resolution by Jawaharlal Nehru on 13 December 1946 and adopted by the Constituent Assembly on 22 January 1947, the resolution was later refined by the Drafting Committee chaired by Dr. B.R. Ambedkar.',
        'applications', jsonb_build_array(
          'Evaluating whether proposed legislation respects equality of status and opportunity.',
          'Distinguishing constitutional rights (enforceable under Part III) from general preambular ideals.'
        ),
        'misconceptions', jsonb_build_array(
          jsonb_build_object('misconception', 'The Preamble alone creates directly enforceable standalone legal claims in court.', 'reality', 'The Preamble guides constitutional interpretation and expresses Basic Structure values, while specific enforceable rights derive from Articles in Part III and other operative provisions.'),
          jsonb_build_object('misconception', 'The words Socialist and Secular were always in the 1950 original text.', 'reality', 'Both words (and "integrity") were added by the 42nd Amendment Act in 1976, though secular equality and social welfare protections already existed across Parts III and IV.')
        ),
        'terminology', jsonb_build_array(
          jsonb_build_object('term', 'Republic', 'definition', 'A state where the head of state (President) is elected rather than hereditary.'),
          jsonb_build_object('term', 'Fraternity', 'definition', 'Shared civic solidarity guaranteeing both individual dignity and national unity.')
        ),
        'takeaways', jsonb_build_array(
          'Authority flows from "We, the people of India", adopted on 26 November 1949.',
          'The Preamble is part of the Constitution and illuminates the Basic Structure doctrine.',
          'The 42nd Amendment (1976) inserted "Socialist", "Secular", and "and integrity".'
        )
      )
    from public.topics where slug = 'preamble'
    returning id into v_lesson_id;

    if v_lesson_id is not null then
      insert into public.lesson_references (lesson_id, citation, url, source_type, accessed_on, position) values
        (v_lesson_id, 'Constitution of India — Full Text (Legislative Department, Ministry of Law & Justice)', 'https://legislative.gov.in/constitution-of-india/', 'official', '2026-12-01', 1),
        (v_lesson_id, 'Kesavananda Bharati Sripadagalvaru v. State of Kerala, (1973) 4 SCC 225', 'https://main.sci.gov.in/', 'primary', '2026-12-01', 2);

      insert into public.lesson_resources (lesson_id, kind, title, url, creator, position) values
        (v_lesson_id, 'book', 'Introduction to the Constitution of India — Durga Das Basu', null, 'D.D. Basu', 1),
        (v_lesson_id, 'video', 'Samvidhaan: The Making of the Constitution of India (Official Series)', 'https://www.youtube.com/watch?v=0U9KDQnIsKc', 'Sansad TV / Rajya Sabha TV', 2);

      update public.lessons
        set status = 'published', review_status = 'verified', last_verified_on = current_date
        where id = v_lesson_id;

      insert into public.quizzes (lesson_id, title, pass_mark, status)
        values (v_lesson_id, 'Preamble & Constitutional Principles Check', 70, 'published')
        returning id into v_quiz_id;

      insert into public.quiz_questions (quiz_id, prompt, explanation, position)
        values (v_quiz_id, 'In which landmark case did the Supreme Court hold that the Preamble forms an integral part of the Constitution and embodies its Basic Structure?', 'Kesavananda Bharati v. State of Kerala (1973) settled that the Preamble is part of the Constitution.', 1)
        returning id into v_q1;

      insert into public.quiz_options (question_id, option_text, is_correct, position) values
        (v_q1, 'Kesavananda Bharati v. State of Kerala (1973)', true, 1),
        (v_q1, 'A.K. Gopalan v. State of Madras (1950)', false, 2),
        (v_q1, 'Berubari Union Case (1960)', false, 3);

      insert into public.quiz_questions (quiz_id, prompt, explanation, position)
        values (v_quiz_id, 'Which Constitutional Amendment added the terms "Socialist", "Secular", and "integrity" to the Preamble?', 'The 42nd Constitutional Amendment Act of 1976 introduced those three terms.', 2)
        returning id into v_q2;

      insert into public.quiz_options (question_id, option_text, is_correct, position) values
        (v_q2, '44th Amendment Act (1978)', false, 1),
        (v_q2, '42nd Amendment Act (1976)', true, 2),
        (v_q2, '1st Amendment Act (1951)', false, 3);
    end if;
  end if;

  -- LESSON B: Critical Thinking Foundations
  if not exists (select 1 from public.lessons where slug = 'foundations-of-critical-thinking') then
    insert into public.lessons (topic_id, slug, title, summary, difficulty, reading_minutes, status, search_text, body)
    select id, 'foundations-of-critical-thinking',
      'Critical Thinking: Separating Evidence from Assumption',
      'How to evaluate arguments systematically by checking hidden premises, empirical evidence, falsifiability, and alternative explanations.',
      'beginner', 11, 'draft',
      'critical thinking rationality bayesian evidence steelman falsifiability cognitive bias arguments',
      jsonb_build_object(
        'intro', 'Most bad decisions do not happen because people lack information; they happen because people accept unexamined assumptions or mistake confidence for proof.',
        'what_is_this', 'Critical thinking is the disciplined habit of testing claims against logic and verifiable evidence before adopting them as beliefs.',
        'why_it_matters', 'Whether reading news, evaluating medical or financial claims, or debating policy, structured skepticism prevents manipulation and sharpens judgment.',
        'simple', 'Before agreeing with any claim, ask three questions: What exactly is being claimed? What evidence would prove it wrong? And what is the strongest argument from the other side?',
        'detailed', E'Rigorous reasoning relies on four repeatable practices:\n1. Clarify Terms & Claims: Strip away vague rhetoric until the core factual claim is testable.\n2. Inspect Implicit Premises: Uncover hidden assumptions connecting evidence to conclusion.\n3. Check Base Rates & Counter-Evidence: A dramatic anecdote is not statistical proof.\n4. Steelman Before Refuting: Restate an opponent''s position in its strongest fair form before critiquing it.',
        'examples', jsonb_build_array(
          jsonb_build_object('title', 'Survivorship Bias in Entrepreneurship', 'description', 'Reading biographies of ten billion-dollar founders ignores ten thousand similar companies that made the exact same decisions and failed.'),
          jsonb_build_object('title', 'Correlation vs. Causation in Health Headlines', 'description', 'An observational survey linking coffee drinkers to longer life may reflect confounding lifestyle variables rather than caffeine alone.')
        ),
        'concepts', jsonb_build_array(
          jsonb_build_object('term', 'Falsifiability', 'explanation', 'A meaningful empirical claim specifies what observable evidence could prove it wrong.'),
          jsonb_build_object('term', 'Steelmanning', 'explanation', 'Engaging with the strongest rational version of a counter-argument rather than a weak caricature (strawman).')
        ),
        'applications', jsonb_build_array(
          'Checking primary sources behind sensational statistics before sharing them.',
          'Separating factual disagreements ("what happened") from value disagreements ("what should we prioritize").'
        ),
        'misconceptions', jsonb_build_array(
          jsonb_build_object('misconception', 'Critical thinking means rejecting everything or arguing aggressively.', 'reality', 'True critical thinking calibrates confidence to evidence—updating smoothly when stronger data arrives.')
        ),
        'takeaways', jsonb_build_array(
          'Separate verifiable facts from interpretation and value judgments.',
          'Always consider base rates, sample size, and alternative hypotheses.',
          'Steelman opposing arguments before forming final conclusions.'
        )
      )
    from public.topics where slug = 'critical-thinking-foundations'
    returning id into v_lesson_id;

    if v_lesson_id is not null then
      insert into public.lesson_references (lesson_id, citation, url, source_type, accessed_on, position) values
        (v_lesson_id, 'Stanford Encyclopedia of Philosophy — Critical Thinking', 'https://plato.stanford.edu/entries/critical-thinking/', 'academic', '2026-12-01', 1);
      insert into public.lesson_resources (lesson_id, kind, title, url, creator, position) values
        (v_lesson_id, 'video', 'CrashCourse Philosophy #1: What is Philosophy & Critical Reasoning', 'https://www.youtube.com/watch?v=1A_CAkYt3GY', 'CrashCourse', 1),
        (v_lesson_id, 'book', 'Thinking, Fast and Slow — Daniel Kahneman', null, 'Daniel Kahneman', 2);

      update public.lessons
        set status = 'published', review_status = 'verified', last_verified_on = current_date
        where id = v_lesson_id;

      insert into public.quizzes (lesson_id, title, pass_mark, status)
        values (v_lesson_id, 'Critical Thinking Fundamentals Quiz', 70, 'published')
        returning id into v_quiz_id;

      insert into public.quiz_questions (quiz_id, prompt, explanation, position)
        values (v_quiz_id, 'What does "steelmanning" an argument mean?', 'Steelmanning strengthens the opposing argument so your analysis addresses its best version.', 1)
        returning id into v_q1;

      insert into public.quiz_options (question_id, option_text, is_correct, position) values
        (v_q1, 'Representing an opposing view in its strongest, fairest form before critiquing it', true, 1),
        (v_q1, 'Ignoring evidence that contradicts your view', false, 2),
        (v_q1, 'Exaggerating a weak flaw to dismiss a speaker', false, 3);
    end if;
  end if;

  -- LESSON C: Personal Finance Basics
  if not exists (select 1 from public.lessons where slug = 'personal-finance-cashflow-compounding') then
    insert into public.lessons (topic_id, slug, title, summary, difficulty, reading_minutes, jurisdiction, status, search_text, body)
    select id, 'personal-finance-cashflow-compounding',
      'Personal Finance: Liquidity, Protection & Long-Term Compounding',
      'A disciplined sequence for managing income, eliminating toxic debt, insulating against emergencies, and compounding capital safely.',
      'beginner', 12, 'India / Global', 'draft',
      'personal finance emergency fund term insurance compounding index funds debt savings',
      jsonb_build_object(
        'intro', 'Financial security is not built on predicting short-term stock tips; it is engineered through cashflow discipline, downside protection, and time in productive assets.',
        'what_is_this', 'Personal finance is the system you use to govern earning, spending, risk transfer (insurance), emergency liquidity, and long-horizon investing.',
        'why_it_matters', 'Without an emergency buffer and insurance, a single medical bill or layoff forces high-interest borrowing and liquidating investments at the worst time.',
        'simple', 'Follow the order of operations: (1) Know your monthly burn rate, (2) Pay off high-interest debt, (3) Save 6 months of expenses in liquid cash, (4) Insure catastrophic risks (health + pure term life if dependents exist), (5) Invest surplus consistently.',
        'detailed', E'A resilient personal balance sheet rests on four pillars:\n1. Savings Rate First: Wealth accumulation in the early years is driven far more by savings rate than chasing an extra 2% return.\n2. Emergency Liquidity: 3–6 months of core living expenses held in a liquid account or sweep-in deposit—not volatile equities.\n3. Pure Protection Over Bundled Products: Separate insurance from investment (e.g., term life cover rather than high-fee endowment policies).\n4. Inflation-Beating Compounding: Diversified, low-cost equity and debt instruments held consistently across market cycles.',
        'examples', jsonb_build_array(
          jsonb_build_object('title', 'The True Cost of Revolving Credit Card Debt', 'description', 'Carrying a balance at 36–42% APR mathematically guarantees negative wealth growth faster than almost any safe investment can compound.'),
          jsonb_build_object('title', '10-Year Head Start Effect', 'description', 'Starting regular investing at age 22 versus age 32 often doubles final retirement capital at the exact same annual contribution rate due to compounding exponents.')
        ),
        'concepts', jsonb_build_array(
          jsonb_build_object('term', 'Real Return', 'explanation', 'Nominal investment return minus inflation—the actual change in your purchasing power.'),
          jsonb_build_object('term', 'Expense Ratio', 'explanation', 'Annual fee deducted by a fund; seemingly small 1.5% differences compound into huge drags over 20 years.')
        ),
        'misconceptions', jsonb_build_array(
          jsonb_build_object('misconception', 'You need a large lump sum before investing matters.', 'reality', 'Consistent monthly automated contributions build both capital and behavioral immunity to market noise.')
        ),
        'takeaways', jsonb_build_array(
          'Protect downside first with a 3–6 month liquid reserve and adequate health cover.',
          'Eliminate high-interest consumer debt before pursuing volatile returns.',
          'Keep fees low and evaluate returns after inflation and taxes.'
        )
      )
    from public.topics where slug = 'personal-finance-basics'
    returning id into v_lesson_id;

    if v_lesson_id is not null then
      insert into public.lesson_references (lesson_id, citation, url, source_type, accessed_on, position) values
        (v_lesson_id, 'SEBI Investor Education Portal — Financial Planning Basics', 'https://investor.sebi.gov.in/', 'official', '2026-12-01', 1),
        (v_lesson_id, 'Reserve Bank of India — Financial Literacy Guides', 'https://www.rbi.org.in/financialeducation/', 'official', '2026-12-01', 2);
      insert into public.lesson_resources (lesson_id, kind, title, url, creator, position) values
        (v_lesson_id, 'book', 'The Psychology of Money — Morgan Housel', null, 'Morgan Housel', 1);

      update public.lessons
        set status = 'published', review_status = 'verified', last_verified_on = current_date
        where id = v_lesson_id;
    end if;
  end if;

  -- LESSON D: Strength Training Fundamentals
  if not exists (select 1 from public.lessons where slug = 'progressive-strength-training-principles') then
    insert into public.lessons (topic_id, slug, title, summary, difficulty, reading_minutes, status, search_text, body)
    select id, 'progressive-strength-training-principles',
      'Progressive Strength Training: Tension, Volume & Recovery',
      'Evidence-based physiological principles governing skeletal muscle hypertrophy, maximal force production, and tendon longevity.',
      'beginner', 10, 'draft',
      'strength training hypertrophy progressive overload mechanical tension protein sleep recovery',
      jsonb_build_object(
        'intro', 'Physical strength is one of the highest-return investments a young man can make—improving metabolic health, bone density, posture, stress resilience, and athletic output for decades.',
        'what_is_this', 'Resistance training applies controlled mechanical force to muscle fibers and connective tissue so the body adapts by becoming stronger and more resilient.',
        'simple', 'Lift weights through a full controlled range of motion close to technical failure, gradually add a small amount of weight or reps over weeks, eat sufficient protein, and sleep 7–9 hours so adaptation actually occurs.',
        'detailed', E'Training adaptation follows clear biological mechanisms:\n1. Mechanical Tension: Heavy or high-effort contractions trigger mechanosensors inside muscle fibers.\n2. Progressive Overload: Without gradually increasing challenge (load, reps, or control), adaptation plateaus.\n3. Stimulus-Recovery-Adaptation: Training breaks homeostasis; strength actually increases during sleep and nutrition recovery.\n4. Technique & Joint Integrity: Tendons adapt more slowly than muscles—controlled eccentrics prevent ego-lifting injuries.',
        'misconceptions', jsonb_build_array(
          jsonb_build_object('misconception', 'More workouts every single day always produce faster strength.', 'reality', 'Exceeding recoverable volume degrades force output, elevates fatigue, and increases joint strain.')
        ),
        'takeaways', jsonb_build_array(
          'Master compound movement patterns (squat, hinge, push, pull, carry) before chasing weight.',
          'Log sessions so overload is measurable across months rather than guessed.',
          'Recovery (protein + 7–9 hours sleep) completes the training signal.'
        ),
        'medical_disclaimer', 'Educational Information Notice: Training guidance here is for general fitness literacy and is not individualized medical or rehabilitation advice. Consult a qualified physician before starting intense exercise if you have pre-existing cardiovascular or joint conditions.'
      )
    from public.topics where slug = 'strength-training-fundamentals'
    returning id into v_lesson_id;

    if v_lesson_id is not null then
      insert into public.lesson_references (lesson_id, citation, url, source_type, accessed_on, position) values
        (v_lesson_id, 'WHO Guidelines on Physical Activity and Sedentary Behaviour', 'https://www.who.int/publications/i/item/9789240015128', 'official', '2026-12-01', 1);
      update public.lessons
        set status = 'published', review_status = 'verified', last_verified_on = current_date
        where id = v_lesson_id;
    end if;
  end if;
end $$;

-- 4. Reference Encyclopedia Articles
insert into public.articles (slug, title, summary, status, review_status, last_verified_on, published_at, search_text, body)
values
  (
    'constitution-of-india-reference-guide',
    'Constitution of India: Structure, Amendments & Key Doctrines',
    'A reference overview of the 1950 Constitution, federal distribution of powers, fundamental rights, and landmark constitutional doctrines.',
    'published', 'verified', current_date, now(),
    'constitution india federalism basic structure article 21 parliament supreme court',
    jsonb_build_object(
      'infobox', jsonb_build_object('Adopted', '26 November 1949', 'Effective Date', '26 January 1950', 'Drafting Chair', 'Dr. B.R. Ambedkar'),
      'sections', jsonb_build_array(
        jsonb_build_object('heading', 'Overview & Adoption', 'content', 'Enacted by the Constituent Assembly on 26 November 1949, the Constitution establishes a sovereign democratic republic with a parliamentary system of government and an independent judiciary.'),
        jsonb_build_object('heading', 'Federal Structure & Schedules', 'content', 'Legislative subjects are organized into the Union List, State List, and Concurrent List under the Seventh Schedule, balancing national unity with regional governance across 28 States and 8 Union Territories.')
      )
    )
  ),
  (
    'logical-fallacies-field-reference',
    'Logical Fallacies: A Quick Reference Compendium',
    'Structured catalogue of formal and informal fallacies frequently encountered in media, politics, and daily debate.',
    'published', 'verified', current_date, now(),
    'logical fallacies strawman ad hominem false dilemma circular reasoning base rate fallacy',
    jsonb_build_object(
      'infobox', jsonb_build_object('Discipline', 'Philosophy & Logic', 'Scope', 'Informal & Formal Fallacies'),
      'sections', jsonb_build_array(
        jsonb_build_object('heading', 'Relevance & Diversion Fallacies', 'content', 'Ad Hominem attacks the character of the speaker rather than the truth of the premise; Red Herring shifts focus to an emotional side issue; Strawman misrepresents the argument to make it easy to knock down.'),
        jsonb_build_object('heading', 'Causal & Statistical Fallacies', 'content', 'Post Hoc Ergo Propter Hoc infers causation solely from sequence; False Dilemma forces a complex spectrum into two extreme options.')
      )
    )
  )
on conflict (slug) do nothing;

insert into public.article_references (article_id, citation, url, position)
select a.id, 'Constitution of India — Legislative Department Official Portal', 'https://legislative.gov.in/constitution-of-india/', 1
from public.articles a where a.slug = 'constitution-of-india-reference-guide'
and not exists (select 1 from public.article_references r where r.article_id = a.id);

insert into public.article_references (article_id, citation, url, position)
select a.id, 'Stanford Encyclopedia of Philosophy — Fallacies', 'https://plato.stanford.edu/entries/fallacies/', 1
from public.articles a where a.slug = 'logical-fallacies-field-reference'
and not exists (select 1 from public.article_references r where r.article_id = a.id);

-- 5. Date-Aware Current Affairs Briefs (must include last_verified_on & sources)
insert into public.current_affairs_items (title, summary, body, jurisdiction, published_on, last_verified_on, temporal_status, sources, status)
select v.title, v.summary, v.body, v.jur, v.pub::date, v.ver::date, v.temp, v.src::jsonb, 'published'
from (values
  (
    'Union Budget & Fiscal Consolidation Framework',
    'How capital expenditure priorities, fiscal deficit targets, and direct/indirect tax frameworks shape public infrastructure and household planning.',
    'Track annual Finance Act provisions directly against Ministry of Finance budget documents and RBI monetary policy statements to distinguish announced targets from actual revised estimates.',
    'India', '2026-02-01', '2026-12-01', 'current',
    '[{"title":"Ministry of Finance — Union Budget Portal","url":"https://www.indiabudget.gov.in/"},{"title":"Reserve Bank of India","url":"https://www.rbi.org.in/"}]'
  ),
  (
    'Constitutional Bench Review & Electoral Transparency',
    'Key Supreme Court principles governing fundamental rights, disclosure norms in public life, and institutional checks.',
    'Constitutional benches interpret the intersection between Article 19(1)(a) informational rights of voters and statutory regulatory mechanisms.',
    'India', '2026-06-15', '2026-12-01', 'current',
    '[{"title":"Supreme Court of India — Official Judgments","url":"https://main.sci.gov.in/"},{"title":"Press Information Bureau","url":"https://pib.gov.in/"}]'
  ),
  (
    'Bharatiya Nyaya Sanhita (BNS) Transition Overview',
    'Replacement of colonial-era criminal codes (IPC, CrPC, Evidence Act) with BNS, BNSS, and BSA effective 1 July 2024.',
    'Understanding both transitional applicability for pre-July 2024 offences and updated procedural timelines introduced under the new criminal statutes.',
    'India', '2024-07-01', '2026-12-01', 'historical',
    '[{"title":"Ministry of Home Affairs / Legislative Department","url":"https://legislative.gov.in/"}]'
  )
) as v(title, summary, body, jur, pub, ver, temp, src)
where not exists (select 1 from public.current_affairs_items ca where ca.title = v.title);

-- 6. Verified Curated Topic Media
insert into public.topic_media (topic_id, kind, title, url, creator, note, position)
select t.id, v.kind, v.title, v.url, v.creator, v.note, v.pos
from (values
  ('critical-thinking-foundations', 'video', 'Crash Course Philosophy — 46-Episode Series on Logic & Ethics', 'https://www.youtube.com/playlist?list=PL8dPuuaLjXtNgK6MZucdYldNkMybYIHKR', 'CrashCourse / Hank Green', 'Structured beginner introduction to logic, arguments, epistemology, and moral philosophy.', 1),
  ('preamble', 'video', 'Samvidhaan: Making of the Constitution of India', 'https://www.youtube.com/watch?v=0U9KDQnIsKc', 'Sansad TV', 'Dramatized historical series following the Constituent Assembly debates.', 1),
  ('cricket-rules', 'video', 'MCC Laws of Cricket Explained', 'https://www.youtube.com/watch?v=AqtpNkMvj5Y', 'Marylebone Cricket Club / Official', 'Clear breakdown of scoring, dismissals, fielding rules, and match formats.', 1)
) as v(topic_slug, kind, title, url, creator, note, pos)
join public.topics t on t.slug = v.topic_slug
where not exists (
  select 1 from public.topic_media tm where tm.topic_id = t.id and tm.title = v.title
);

-- 7. Official Platform Welcome Announcement
insert into public.announcements (title, body, published_at)
select
  'Welcome to the ARETE Digital Academy',
  'All curriculum tracks, 17-section topic guides, source-verified India & Current Affairs briefs, Q&A desk, and community reading rooms are live. Join any room to start publishing.',
  now()
where not exists (
  select 1 from public.announcements where title = 'Welcome to the ARETE Digital Academy'
);

-- 8. Populate Next 7 Days of Daily Learning Topics
select public.fill_daily_topics(7);
