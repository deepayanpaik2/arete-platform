#!/usr/bin/env python3
"""Generates supabase/seed/seed.sql from the ARETE curriculum. Run: python3 seed/generate_seed.py"""
import re, sys

def slug(s):
    s = s.lower().replace("&", "and")
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")
def q(s): return "'" + s.replace("'", "''") + "'"

# (code, name, [subjects]) -- duplicates resolved: Logic->Philosophy, Economic History->Economics, Supply Chain->Business
CATS = [
("A","Thinking & Intelligence",["Critical Thinking","Rationality","First Principles Thinking","Systems Thinking","Systems Dynamics","Mental Models","Bayesian Reasoning","Decision Theory","Cognitive Biases","Problem Solving","Strategic Thinking","Game Theory","Forecasting","Risk Analysis","Complexity Science","Network Science","Intelligence Analysis","Metacognition","Learning Science","Knowledge Management","Wisdom Studies"]),
("B","Mathematics",["Arithmetic","Algebra","Geometry","Trigonometry","Precalculus","Calculus","Differential Equations","Linear Algebra","Discrete Mathematics","Set Theory","Number Theory","Graph Theory","Probability","Statistics","Mathematical Modeling","Optimization","Operations Research","Information Theory"]),
("C","Physics",["Classical Mechanics","Thermodynamics","Electromagnetism","Optics","Acoustics","Fluid Dynamics","Quantum Mechanics","Relativity","Nuclear Physics","Particle Physics","Condensed Matter Physics","Astrophysics","Cosmology"]),
("D","Chemistry",["Physical Chemistry","Organic Chemistry","Inorganic Chemistry","Analytical Chemistry","Biochemistry","Materials Chemistry","Nanotechnology"]),
("E","Biology",["Cell Biology","Molecular Biology","Genetics","Evolution","Ecology","Zoology","Botany","Anatomy","Physiology","Microbiology","Immunology","Neuroscience","Biotechnology"]),
("F","Medicine & Human Body",["Human Anatomy","Human Physiology","Nutrition","Endocrinology","Sports Science","Exercise Physiology","Sleep Science","Longevity Science","Public Health","Epidemiology","First Aid","Emergency Medicine Basics"]),
("G","Computer Science",["Computer Fundamentals","Programming","Data Structures","Algorithms","Object-Oriented Programming","Functional Programming","Software Engineering","Computer Architecture","Operating Systems","Databases","Networking","Distributed Systems","Cybersecurity","Cryptography","Cloud Computing","DevOps","Web Development","Mobile Development","Game Development","Embedded Systems","Compiler Design"]),
("H","Artificial Intelligence",["Artificial Intelligence","Machine Learning","Deep Learning","Neural Networks","Reinforcement Learning","Natural Language Processing","Computer Vision","AI Agents","Robotics","Expert Systems","Knowledge Graphs","Prompt Engineering","MLOps","AI Safety"]),
("I","Data & Analytics",["Data Science","Data Engineering","Big Data","Visualization","Statistical Inference","Predictive Analytics"]),
("J","Economics",["Microeconomics","Macroeconomics","Monetary Economics","Fiscal Economics","Development Economics","Behavioral Economics","International Economics","Economic History"]),
("K","Finance",["Personal Finance","Accounting","Corporate Finance","Banking","Insurance","Taxation","Investments","Stocks","Bonds","Mutual Funds","ETFs","Portfolio Management","Risk Management","Financial Modeling","Valuation","Real Estate","Venture Capital","Private Equity","Trading","Technical Analysis","Fundamental Analysis","Quantitative Finance","Futures","Options","Derivatives","Market Microstructure","Behavioral Finance"]),
("L","Business",["Entrepreneurship","Product Management","Marketing","Sales","Branding","Consumer Psychology","Negotiation","Leadership","Management","Operations","Supply Chain","Organizational Behavior","Corporate Strategy"]),
("M","Psychology",["Cognitive Psychology","Social Psychology","Personality Psychology","Behavioral Psychology","Developmental Psychology","Evolutionary Psychology","Positive Psychology","Emotional Intelligence"]),
("N","Communication & Oratory",["Grammar","Vocabulary","Etymology","Linguistics","Semantics","Writing","Public Speaking","Debate","Persuasion","Rhetoric","Storytelling","Speech Writing","Argumentation","Voice Modulation","Accent Training","Diplomatic Communication","Media Communication"]),
("O","Literature",["Classical Literature","Modern Literature","Poetry","Drama","Novels","Essays","Literary Criticism","Comparative Literature"]),
("P","Languages",["English","Sanskrit Basics","Hindi","Bengali","Foreign Languages","Translation Studies"]),
("Q","Philosophy",["Logic","Ethics","Epistemology","Metaphysics","Existentialism","Stoicism","Political Philosophy","Philosophy of Science","Philosophy of Mind"]),
("R","History",["Ancient History","Medieval History","Modern History","World History","Indian History","Military History","History of Science","History of Technology"]),
("S","Political Science",["Political Theory","Comparative Politics","Public Policy","Governance","Elections","Political Economy","Diplomacy"]),
("T","International Relations & Geopolitics",["International Relations","Geopolitics","Global Institutions","Security Studies","Military Strategy","Grand Strategy","Foreign Policy","International Trade"]),
("U","Law",["Constitutional Law","Civil Law","Criminal Law","Contract Law","Corporate Law","Consumer Protection","Intellectual Property","Cyber Law","International Law"]),
("V","Sociology & Anthropology",["Sociology","Anthropology","Human Behavior","Social Structures","Culture","Civilization Studies"]),
("W","Religion & Mythology",["Hinduism","Buddhism","Jainism","Sikhism","Islam","Christianity","Judaism","Comparative Religion","Mythology","Theology"]),
("X","Geography & Earth Sciences",["Physical Geography","Human Geography","Cartography","Geology","Meteorology","Climatology","Oceanography","Environmental Science"]),
("Y","Engineering",["Mechanical Engineering","Electrical Engineering","Electronics","Civil Engineering","Chemical Engineering","Aerospace Engineering","Industrial Engineering","Robotics Engineering"]),
("Z","Technology",["Internet Infrastructure","Semiconductors","Telecommunications","Blockchain","Cryptocurrency","Web3","Quantum Computing","Emerging Technologies"]),
("AA","Design",["Graphic Design","UX/UI Design","Product Design","Industrial Design","Design Thinking"]),
("AB","Architecture",["Architecture","Urban Planning","Sustainable Design"]),
("AC","Arts",["Visual Arts","Painting","Sculpture","Photography","Film Studies","Cinema","Music Theory","Music Production"]),
("AD","Human Performance",["Strength Training","Cardio","Athletic Performance","Recovery","Injury Prevention","Peak Performance Psychology"]),
("AE","Relationships & Society",["Friendship","Professional Networking","Family Dynamics","Dating Psychology","Conflict Resolution","Social Skills"]),
("AF","Survival & Practical Life",["Survival Skills","Self-Defense","Navigation","Disaster Preparedness","Situational Awareness","Home Maintenance","Automotive Basics","Personal Security"]),
("AG","Agriculture & Food",["Agriculture","Food Science","Nutrition Science"]),
("AH","Energy & Environment",["Energy Systems","Renewable Energy","Sustainability","Climate Science"]),
("AI","Media & Information",["Journalism","Media Literacy","Information Literacy","Propaganda Analysis"]),
("AJ","Research",["Research Methodology","Experimental Design","Academic Writing","Scientific Publishing"]),
("AK","Creativity & Innovation",["Creativity","Innovation","Inventive Thinking","Systems Innovation"]),
("AL","Future Studies",["Futurology","Technological Forecasting","Civilizational Development","Human Progress","Existential Risks"]),
("AM","Personal Mastery",["Productivity","Time Management","Habit Formation","Discipline","Focus","Self-Awareness","Self-Mastery","Character Development","Lifelong Learning"]),
]
STATES = ["Andhra Pradesh","Arunachal Pradesh","Assam","Bihar","Chhattisgarh","Goa","Gujarat","Haryana","Himachal Pradesh","Jharkhand","Karnataka","Kerala","Madhya Pradesh","Maharashtra","Manipur","Meghalaya","Mizoram","Nagaland","Odisha","Punjab","Rajasthan","Sikkim","Tamil Nadu","Telangana","Tripura","Uttar Pradesh","Uttarakhand","West Bengal"]
UTS = ["Andaman and Nicobar Islands","Chandigarh","Dadra and Nagar Haveli and Daman and Diu","Delhi","Jammu and Kashmir","Ladakh","Lakshadweep","Puducherry"]
assert len(STATES)==28 and len(UTS)==8
SPORTS = ["Cricket","Football","Tennis","Badminton","Basketball","Volleyball","Hockey","Athletics","Swimming","Boxing","Wrestling","Weightlifting","Gymnastics","Table Tennis","Chess","Formula One","Motorsports","Rugby","Golf","Baseball","American Football","Cycling","Archery","Shooting","Martial Arts","Olympic Sports","Paralympic Sports","Esports"]
assert len(SPORTS)==28
SPORT_TOPICS = ["Rules","History","Terminology","Major Competitions","Strategies","Records","Important Athletes"]

# India programme subjects (name, topics). Indian History itself lives in History and is cross-listed.
INDIA = [
("India: Constitution and Politics",["Constituent Assembly","Making of the Constitution","Constitutional structure","Preamble","Fundamental Rights","Fundamental Duties","Directive Principles","President","Prime Minister","Parliament","Lok Sabha","Rajya Sabha","Supreme Court","High Courts","State governments","Chief Ministers","Governors","Election Commission","Political parties","Centre-state relations","Federalism","Constitutional amendments","Important legislation","Electoral systems","Panchayati Raj","Local government","Public administration"]),
("India: Political Parties",["Party system overview","Bharatiya Janata Party","Indian National Congress","Other national parties","Regional parties"]),
("India: States",STATES),
("India: Union Territories",UTS),
("West Bengal Programme",["History of Bengal","Bengal Renaissance","Bengal partition","Freedom movement","Language and literature","Kolkata history","West Bengal districts","Geography","Culture","Festivals","Politics","Political parties","State government","Economy","Agriculture","Industries","Education","Art and cinema","Music","Famous personalities","Important historical movements"]),
("Odisha Programme",["Ancient Kalinga","Kalinga War","Formation of Odisha","Odisha history","Geography","Districts","Culture","Languages","Temples","Economy","Politics","Government","Industries","Tourism","Important personalities"]),
("India: Current Affairs",["Government announcements","New laws","Constitutional amendments","Important Supreme Court judgments","Elections","Union Budget","Economic developments","International relations","Global conflicts","Science and technology developments"]),
]
INDIAN_HISTORY = ["Ancient Indian civilizations","Indus Valley Civilization","Vedic period","Mauryan Empire","Gupta Empire","Medieval Indian kingdoms","Delhi Sultanate","Mughal Empire","Regional kingdoms","British East India Company","British colonial rule","Indian freedom movement","Independence","Partition","Formation of the Republic","Post-independence development","Major historical events"]
CROSS = [("Logic","A"),("Economic History","R"),("Supply Chain","AG"),("Nutrition","AG"),("Nutrition Science","F"),("Indian History","AN")]
COMMUNITIES = [("Politics","politics"),("Philosophy","philosophy"),("Science","science"),("History","history"),("Technology","technology"),("Finance","finance"),("Fitness","fitness"),("Literature","literature")]

cats = list(CATS)
cats.append(("AN","India Knowledge Programme",[n for n,_ in INDIA]))
cats.append(("AO","Sports Knowledge",SPORTS))

out = ["-- Generated by seed/generate_seed.py. Idempotent. Run as a privileged role (SQL editor or service role)."]
cat_rows=[]; sub_rows=[]; top_rows=[]; cross_rows=[]
names=set(); slugs=set(); catslug={}
for pos,(code,name,subs) in enumerate(cats,1):
    cs=slug(name); catslug[code]=cs
    cat_rows.append(f"({q(code)},{q(cs)},{q(name)},{pos})")
    for sp,sn in enumerate(subs,1):
        assert sn.lower() not in names, "duplicate subject "+sn
        names.add(sn.lower()); ss=slug(sn); assert ss not in slugs, "dup slug "+ss; slugs.add(ss)
        sub_rows.append(f"({q(cs)},{q(ss)},{q(sn)},{sp})")
def topics_for(subj, items):
    s=slug(subj); seen=set()
    for i,t in enumerate(items,1):
        assert t.lower() not in seen, (subj,t); seen.add(t.lower())
        top_rows.append(f"({q(s)},{q(slug(t))},{q(t)},{i})")
for n,items in INDIA: topics_for(n,items)
topics_for("Indian History",INDIAN_HISTORY)
for sp in SPORTS: topics_for(sp,[f"{sp}: {t}" for t in SPORT_TOPICS])
for sn,code in CROSS: cross_rows.append(f"({q(slug(sn))},{q(catslug[code])})")

out.append("insert into public.categories (code, slug, name, position) values\n  "+",\n  ".join(cat_rows)+"\non conflict (code) do nothing;\n")
out.append("insert into public.subjects (category_id, slug, name, position)\nselect c.id, v.slug, v.name, v.pos from (values\n  "+",\n  ".join(sub_rows)+"\n) as v(cat_slug, slug, name, pos) join public.categories c on c.slug = v.cat_slug\non conflict (slug) do nothing;\n")
out.append("insert into public.subject_categories (subject_id, category_id)\nselect s.id, c.id from (values\n  "+",\n  ".join(cross_rows)+"\n) as v(subject_slug, cat_slug) join public.subjects s on s.slug = v.subject_slug join public.categories c on c.slug = v.cat_slug\non conflict do nothing;\n")
out.append("-- Topics are navigation nodes (published). Lessons stay drafts until written and referenced.\ninsert into public.topics (subject_id, slug, title, position, status)\nselect s.id, v.slug, v.title, v.pos, 'published' from (values\n  "+",\n  ".join(top_rows)+"\n) as v(subject_slug, slug, title, pos) join public.subjects s on s.slug = v.subject_slug\non conflict (subject_id, slug) do nothing;\n")
com=[f"({q(n)},{q('ARETE / '+n)},{q('Discussion community for '+n.lower()+'.')})" for _,n in [(0,c[0]) for c in COMMUNITIES]]
com=[f"({q(slug(n))},{q('ARETE / '+n)},{q('Discussion community for '+n.lower()+'.')})" for n,_ in COMMUNITIES]
out.append("insert into public.communities (slug, name, description, is_official) select v.*, true from (values\n  "+",\n  ".join(com)+"\n) as v(slug, name, description)\non conflict (slug) do nothing;\n")
out.append("""insert into public.platform_settings (key, value, is_public) values
  ('site_name', '"ARETE"', true),
  ('tagline', '"Become more than you are."', true)
on conflict (key) do nothing;""")
open("seed/seed.sql","w").write("\n".join(out)+"\n")
print("categories",len(cats),"subjects",len(sub_rows),"topics",len(top_rows),"cross-listings",len(cross_rows))
