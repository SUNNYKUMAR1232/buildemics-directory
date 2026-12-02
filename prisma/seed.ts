import { PrismaClient, UserRole } from "@prisma/client";
import bcrypt from "bcryptjs";
import type { PrivacySettings, ProfileLink, ProjectItem } from "../src/types/profile";

const prisma = new PrismaClient();

const EMBEDDING_DIM = 64;

interface SeedStudent {
  email: string;
  password: string;
  slug: string;
  name: string;
  school: string;
  grade: string;
  headline: string;
  bio: string;
  skills: string[];
  subjects: string[];
  projects: ProjectItem[];
  links: ProfileLink[];
  privacySettings: PrivacySettings;
  isFeaturedResearcher: boolean;
  researchMentorTopic: string | null;
}

/**
 * Computes a deterministic 64-dimensional L2-normalized hashed-feature
 * embedding vector from student profile text so semantic search works
 * immediately out of the box without external API keys.
 */
export function computeFallbackEmbedding(text: string): number[] {
  const vector = new Array<number>(EMBEDDING_DIM).fill(0);
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, " ")
    .split(/\s+/)
    .filter((token) => token.length >= 2);

  if (tokens.length === 0) {
    return vector;
  }

  for (const token of tokens) {
    accumulateToken(vector, token, 1.0);
    if (token.length >= 4) {
      accumulateToken(vector, token.slice(0, 4), 0.45);
    }
  }

  const magnitude = Math.sqrt(vector.reduce((sum, val) => sum + val * val, 0));
  if (magnitude === 0) {
    return vector;
  }

  return vector.map((val) => Number((val / magnitude).toFixed(6)));
}

function accumulateToken(vector: number[], token: string, weight: number): void {
  let hash = 2166136261;
  for (let i = 0; i < token.length; i += 1) {
    hash ^= token.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const index = (hash >>> 0) % EMBEDDING_DIM;
  vector[index] += weight;
}

function buildRawSourceText(student: SeedStudent): string {
  const projectLines = student.projects.map(
    (project) =>
      `${project.title} (${project.subject ?? "Research"}): ${project.summary} [${project.tags.join(", ")}]`
  );

  return [
    student.name,
    student.school,
    student.grade,
    student.headline,
    student.bio,
    student.researchMentorTopic ?? "",
    `Skills: ${student.skills.join(", ")}`,
    `Subjects: ${student.subjects.join(", ")}`,
    ...projectLines,
  ]
    .filter(Boolean)
    .join("\n");
}

const SEED_STUDENTS: SeedStudent[] = [
  {
    email: "ananya.demo@buildemics.org",
    password: "Buildemics2026!",
    slug: "ananya-sharma",
    name: "Ananya Sharma",
    school: "Delhi Public School, R.K. Puram",
    grade: "Grade 11",
    headline:
      "Student researcher building physics-informed neural networks for urban monsoon flood forecasting",
    bio: "I explore how machine learning can respect physical conservation laws to improve short-term rainfall and urban drainage forecasts across South Asian cities. Outside research, I lead my school's environmental data club and mentor younger students in Python.",
    skills: [
      "Python",
      "PyTorch",
      "Physics-Informed Neural Networks",
      "Geospatial Analysis",
      "NetCDF",
      "Pandas",
      "FastAPI",
    ],
    subjects: ["Physics", "Computer Science", "Environmental Science", "Mathematics"],
    projects: [
      {
        title: "MonsoonPINN: Sub-Kilometer Urban Flood Downscaling",
        summary:
          "Trained a physics-informed neural operator on ERA5 reanalysis and municipal rain-gauge telemetry to forecast street-level waterlogging 6 hours ahead with 24% lower RMSE than baseline CNNs.",
        role: "Lead Student Researcher",
        subject: "Climate Science",
        url: "https://github.com/ananya-sharma-demo/monsoon-pinn",
        tags: ["PINNs", "Climate Modeling", "PyTorch", "Hydrology"],
        isBuildemicsResearch: true,
      },
      {
        title: "CleanAir Ward Tracker",
        summary:
          "Open-source PM2.5 visualization dashboard aggregating low-cost sensor nodes around school zones to recommend safer outdoor sports windows.",
        role: "Creator & Full-Stack Developer",
        subject: "Civic Tech",
        url: "https://github.com/ananya-sharma-demo/cleanair-wards",
        tags: ["IoT", "Air Quality", "GIS", "Open Data"],
        isBuildemicsResearch: false,
      },
    ],
    links: [
      { label: "GitHub", url: "https://github.com/ananya-sharma-demo" },
      { label: "Research Preprint", url: "https://arxiv.org/abs/2401.00001" },
    ],
    privacySettings: { hideSchool: false, hideEmail: true, hideGrade: false },
    isFeaturedResearcher: true,
    researchMentorTopic:
      "PhD-Mentored Physics-Informed Neural Networks for Urban Monsoon & Climate Modeling",
  },
  {
    email: "marcus.chen@students.buildemics.org",
    password: "Buildemics2026!",
    slug: "marcus-chen",
    name: "Marcus Chen",
    school: "Stuyvesant High School",
    grade: "Grade 12",
    headline:
      "Computational biology builder applying transformer attention to CRISPR-Cas9 off-target prediction",
    bio: "Passionate about the intersection of genomics and interpretable deep learning. Currently working with a PhD mentor on sequence-aware scoring models that flag unintended Cas9 cleavage sites before wet-lab validation.",
    skills: [
      "Python",
      "Biopython",
      "PyTorch",
      "R",
      "Genomic Sequencing",
      "Scikit-learn",
      "Jupyter",
    ],
    subjects: ["Biology", "Computer Science", "Chemistry", "Statistics"],
    projects: [
      {
        title: "GuideLens: Transformer Attention for CRISPR Off-Target Risk",
        summary:
          "Designed a nucleotide-level attention model trained on CHANGE-seq benchmarks to rank sgRNA candidates and visualize mismatch sensitivity across chromatin contexts.",
        role: "Student Researcher",
        subject: "Computational Biology",
        url: "https://github.com/marcus-chen-bio/guidelens",
        tags: ["CRISPR", "Bioinformatics", "Transformers", "Genomics"],
        isBuildemicsResearch: true,
      },
      {
        title: "FoldExplore Interactive Viewer",
        summary:
          "Lightweight browser tool for high school AP Biology classes to inspect AlphaFold confidence scores and active-site residues in 3D.",
        role: "Developer",
        subject: "EdTech",
        url: "https://github.com/marcus-chen-bio/foldexplore",
        tags: ["Proteins", "WebGL", "Biology Education"],
        isBuildemicsResearch: false,
      },
    ],
    links: [
      { label: "GitHub", url: "https://github.com/marcus-chen-bio" },
      { label: "Lab Notebook", url: "https://marcuschen.bio.example.org" },
    ],
    privacySettings: { hideSchool: false, hideEmail: true, hideGrade: false },
    isFeaturedResearcher: true,
    researchMentorTopic:
      "PhD-Mentored CRISPR-Cas9 Off-Target Cleavage Prediction with Transformer Attention",
  },
  {
    email: "sofia.rodriguez@students.buildemics.org",
    password: "Buildemics2026!",
    slug: "sofia-rodriguez",
    name: "Sofia Rodriguez",
    school: "Thomas Jefferson High School for Science and Technology",
    grade: "Grade 12",
    headline:
      "Building spatio-temporal graph neural networks for emergency vehicle dispatch and urban mobility",
    bio: "I study how graph representations of city road networks can cut emergency response times during peak congestion. I also build transit reliability tools for students commuting across Northern Virginia.",
    skills: [
      "TypeScript",
      "PyTorch Geometric",
      "Graph Neural Networks",
      "PostGIS",
      "PostgreSQL",
      "Docker",
    ],
    subjects: ["Computer Science", "Mathematics", "Urban Systems"],
    projects: [
      {
        title: "PulseRoute: Spatio-Temporal GNN Ambulance Dispatch",
        summary:
          "Modeled intersection-level travel variance using graph attention networks and historical EMS logs, reducing simulated dispatch latency by 14% under storm-hour bottlenecks.",
        role: "Lead Researcher",
        subject: "AI/ML & Civic Systems",
        url: "https://github.com/sofia-rodriguez-ml/pulseroute",
        tags: ["GNN", "Traffic Modeling", "PyTorch Geometric", "EMS"],
        isBuildemicsResearch: true,
      },
      {
        title: "MetroBus Delay Radar",
        summary:
          "Real-time GTFS-RT commuter tracker predicting missed bus-to-rail transfers for local high schoolers.",
        role: "Builder",
        subject: "Civic Tech",
        url: "https://github.com/sofia-rodriguez-ml/metrobus-radar",
        tags: ["GTFS", "TypeScript", "Transit"],
        isBuildemicsResearch: false,
      },
    ],
    links: [{ label: "GitHub", url: "https://github.com/sofia-rodriguez-ml" }],
    privacySettings: { hideSchool: false, hideEmail: true, hideGrade: false },
    isFeaturedResearcher: true,
    researchMentorTopic:
      "PhD-Mentored Spatio-Temporal Graph Neural Networks for Emergency Ambulance Routing",
  },
  {
    email: "liam.oconnor@students.buildemics.org",
    password: "Buildemics2026!",
    slug: "liam-oconnor",
    name: "Liam O'Connor",
    school: "Phillips Academy Andover",
    grade: "Grade 11",
    headline:
      "Materials informatics researcher screening lead-free halide perovskites for next-gen solar cells",
    bio: "Combining density functional theory calculations with surrogate machine learning models to identify stable, non-toxic photovoltaic absorber candidates. Captain of the Andover Science Bowl team.",
    skills: [
      "Python",
      "Materials Informatics",
      "DFT Simulation",
      "MATLAB",
      "Scikit-learn",
      "Data Visualization",
    ],
    subjects: ["Chemistry", "Physics", "Materials Science", "Calculus"],
    projects: [
      {
        title: "PerovScreen: Bandgap & Stability Screening for Sn-Bi Perovskites",
        summary:
          "Evaluated 1,400 double-perovskite compositions using crystal graph features and thermodynamic hull distances to shortlist 18 moisture-resilient, lead-free candidates.",
        role: "Student Researcher",
        subject: "Clean Energy Materials",
        url: "https://github.com/liam-oconnor-chem/perovscreen",
        tags: ["Perovskites", "Solar Energy", "Materials ML", "DFT"],
        isBuildemicsResearch: true,
      },
      {
        title: "Microgrid Battery Sizer",
        summary:
          "Interactive Python notebook for estimating rooftop solar and LiFePO4 storage sizing for rural community clinics.",
        role: "Author",
        subject: "Energy Engineering",
        url: "https://github.com/liam-oconnor-chem/microgrid-sizer",
        tags: ["Solar", "Battery Storage", "Simulation"],
        isBuildemicsResearch: false,
      },
    ],
    links: [{ label: "GitHub", url: "https://github.com/liam-oconnor-chem" }],
    privacySettings: { hideSchool: false, hideEmail: true, hideGrade: false },
    isFeaturedResearcher: true,
    researchMentorTopic:
      "PhD-Mentored Lead-Free Halide Perovskite Solar Cell Stability Simulation",
  },
  {
    email: "zara.almansoor@students.buildemics.org",
    password: "Buildemics2026!",
    slug: "zara-al-mansoor",
    name: "Zara Al-Mansoor",
    school: "Dubai International Academy",
    grade: "Grade 11",
    headline:
      "Robotics builder designing autonomous underwater ROVs and assistive LiDAR hardware",
    bio: "I build embedded robotics systems that operate in challenging real-world environments, from coral reef turbidity monitoring in the Arabian Gulf to low-cost ultrasonic navigation wearables.",
    skills: ["C++", "ROS2", "Embedded Systems", "SolidWorks", "OpenCV", "Arduino"],
    subjects: ["Robotics", "Physics", "Engineering", "Computer Science"],
    projects: [
      {
        title: "CoralPulse Autonomous Underwater ROV",
        summary:
          "Built a 6-thruster tethered ROV with onboard stereo vision and temperature logging to map bleaching stress indicators along shallow coastal reefs.",
        role: "Hardware & Controls Lead",
        subject: "Marine Robotics",
        url: "https://github.com/zara-robotics/coralpulse-rov",
        tags: ["ROS2", "ROV", "Computer Vision", "Marine"],
        isBuildemicsResearch: false,
      },
      {
        title: "EchoStride Haptic Navigation Cane",
        summary:
          "3D-printed cane attachment using ToF LiDAR and vibration motors to alert visually impaired walkers of overhead obstacles.",
        role: "Creator",
        subject: "Assistive Technology",
        url: "https://github.com/zara-robotics/echostride",
        tags: ["Hardware", "LiDAR", "Accessibility"],
        isBuildemicsResearch: false,
      },
    ],
    links: [{ label: "GitHub", url: "https://github.com/zara-robotics" }],
    privacySettings: { hideSchool: false, hideEmail: true, hideGrade: false },
    isFeaturedResearcher: false,
    researchMentorTopic: null,
  },
  {
    email: "devon.brooks@students.buildemics.org",
    password: "Buildemics2026!",
    slug: "devon-brooks",
    name: "Devon Brooks",
    school: "North Carolina School of Science and Mathematics",
    grade: "Grade 10",
    headline:
      "Systems and cybersecurity student crafting privacy-preserving tools in Rust and WebAssembly",
    bio: "Interested in applied cryptography, browser security, and memory-safe systems programming. Competes in picoCTF and maintains open-source security checklists for school journalism websites.",
    skills: [
      "Rust",
      "Go",
      "Cryptography",
      "Network Security",
      "WebAssembly",
      "Linux",
    ],
    subjects: ["Computer Science", "Mathematics", "Information Security"],
    projects: [
      {
        title: "HomographGuard Browser Extension",
        summary:
          "Client-side WebAssembly extension that inspects Punycode URLs in real time and warns students before credential entry on lookalike phishing domains.",
        role: "Lead Developer",
        subject: "Cybersecurity",
        url: "https://github.com/devon-sec/homograph-guard",
        tags: ["Rust", "WebAssembly", "Phishing Defense", "Security"],
        isBuildemicsResearch: false,
      },
      {
        title: "ZK-ClubCheck Attendance Proof",
        summary:
          "Experimental Merkle-tree membership proof allowing students to verify club eligibility without exposing their full roster ID.",
        role: "Author",
        subject: "Applied Cryptography",
        url: "https://github.com/devon-sec/zk-clubcheck",
        tags: ["Privacy", "Cryptography", "Rust"],
        isBuildemicsResearch: false,
      },
    ],
    links: [{ label: "GitHub", url: "https://github.com/devon-sec" }],
    privacySettings: { hideSchool: false, hideEmail: true, hideGrade: false },
    isFeaturedResearcher: false,
    researchMentorTopic: null,
  },
  {
    email: "priya.nair@students.buildemics.org",
    password: "Buildemics2026!",
    slug: "priya-nair",
    name: "Priya Nair",
    school: "National Public School, Indiranagar",
    grade: "Grade 12",
    headline:
      "Quantitative economics student studying rural microfinance resilience and agricultural yield data",
    bio: "I use econometrics and causal inference methods to evaluate how digital credit and weather-indexed insurance affect smallholder household stability.",
    skills: ["R", "Python", "Econometrics", "Causal Inference", "SQL", "Tableau"],
    subjects: ["Economics", "Statistics", "Public Policy", "Mathematics"],
    projects: [
      {
        title: "Weather-Indexed Insurance Uptake Analysis",
        summary:
          "Applied difference-in-differences regression on public district-level survey panels to measure crop diversification shifts following subsidized rainfall insurance rollouts.",
        role: "Independent Analyst",
        subject: "Development Economics",
        url: "https://github.com/priya-econ/weather-insurance-did",
        tags: ["Econometrics", "R", "Causal Inference", "Policy"],
        isBuildemicsResearch: false,
      },
      {
        title: "MandiPrice Open Explorer",
        summary:
          "Clean interactive portal tracking seasonal wholesale price volatility across 14 staple crops in Karnataka.",
        role: "Builder",
        subject: "Data Journalism",
        url: "https://github.com/priya-econ/mandiprice-explorer",
        tags: ["Agriculture", "Data Viz", "Python"],
        isBuildemicsResearch: false,
      },
    ],
    links: [{ label: "GitHub", url: "https://github.com/priya-econ" }],
    privacySettings: { hideSchool: false, hideEmail: true, hideGrade: false },
    isFeaturedResearcher: false,
    researchMentorTopic: null,
  },
  {
    email: "mateo.silva@students.buildemics.org",
    password: "Buildemics2026!",
    slug: "mateo-silva",
    name: "Mateo Silva",
    school: "Colegio San Ignacio",
    grade: "Grade 11",
    headline:
      "EdTech full-stack builder creating bilingual accessibility tools for neurodiverse readers",
    bio: "Inspired by tutoring middle schoolers with dyslexia, I design calm, customizable reading interfaces and bilingual STEM study aids using Next.js and Web Speech APIs.",
    skills: [
      "TypeScript",
      "Next.js",
      "React",
      "Tailwind CSS",
      "PostgreSQL",
      "Accessibility",
    ],
    subjects: ["Computer Science", "Linguistics", "Design", "Psychology"],
    projects: [
      {
        title: "ClaraRead Bilingual Dyslexia Companion",
        summary:
          "Web reader with syllable-paced highlighting, OpenDyslexic typography toggles, and synchronized Spanish-English glossary tooltips.",
        role: "Founder & Developer",
        subject: "EdTech",
        url: "https://github.com/mateo-edtech/clararead",
        tags: ["EdTech", "Accessibility", "Next.js", "Bilingual"],
        isBuildemicsResearch: false,
      },
      {
        title: "StemVoice Peer Flashcards",
        summary:
          "Audio-first revision deck platform where student tutors record 45-second concept explanations for physics and chemistry.",
        role: "Developer",
        subject: "EdTech",
        url: "https://github.com/mateo-edtech/stemvoice",
        tags: ["Audio", "React", "Peer Learning"],
        isBuildemicsResearch: false,
      },
    ],
    links: [{ label: "GitHub", url: "https://github.com/mateo-edtech" }],
    privacySettings: { hideSchool: false, hideEmail: true, hideGrade: false },
    isFeaturedResearcher: false,
    researchMentorTopic: null,
  },
  {
    email: "hannah.kim@students.buildemics.org",
    password: "Buildemics2026!",
    slug: "hannah-kim",
    name: "Hannah Kim",
    school: "Palo Alto High School",
    grade: "Grade 10",
    headline:
      "Civic tech & sustainability builder connecting soil-moisture IoT sensors to campus water budgets",
    bio: "Focused on practical climate adaptation in California schools. I wire low-power ESP32 moisture probes and build transparent dashboards for facilities teams and student sustainability clubs.",
    skills: ["JavaScript", "React", "IoT Sensors", "SQL", "GIS", "Data Analysis"],
    subjects: ["Environmental Science", "Computer Science", "Civics"],
    projects: [
      {
        title: "TurfSmart Campus Irrigation Monitor",
        summary:
          "Deployed 12 LoRaWAN soil moisture nodes across athletic fields and built an alert dashboard that helped cut sprinkler runtime by 18% during spring.",
        role: "Project Lead",
        subject: "Climate & Civic Tech",
        url: "https://github.com/hannah-civic/turfsmart",
        tags: ["IoT", "Water Conservation", "Sensors", "Sustainability"],
        isBuildemicsResearch: false,
      },
      {
        title: "DroughtRebate Finder",
        summary:
          "Searchable civic directory matching Bay Area homeowners and schools with municipal greywater and native-plant rebates.",
        role: "Creator",
        subject: "Civic Tech",
        url: "https://github.com/hannah-civic/drought-rebates",
        tags: ["Civic Tech", "React", "Policy"],
        isBuildemicsResearch: false,
      },
    ],
    links: [{ label: "GitHub", url: "https://github.com/hannah-civic" }],
    privacySettings: { hideSchool: false, hideEmail: true, hideGrade: false },
    isFeaturedResearcher: false,
    researchMentorTopic: null,
  },
  {
    email: "noah.patel@students.buildemics.org",
    password: "Buildemics2026!",
    slug: "noah-patel",
    name: "Noah Patel",
    school: "Illinois Mathematics and Science Academy",
    grade: "Grade 12",
    headline:
      "Exploring algorithmic fairness, Monte Carlo risk modeling, and quantitative financial literacy",
    bio: "Senior at IMSA fascinated by how statistical assumptions shape lending and municipal resource allocation. I build interactive probability simulators and audit credit-scoring models for demographic parity.",
    skills: [
      "Python",
      "Monte Carlo Simulation",
      "Linear Algebra",
      "Pandas",
      "SQL",
      "LaTeX",
    ],
    subjects: ["Mathematics", "Economics", "Computer Science", "Ethics"],
    projects: [
      {
        title: "FairCredit Audit Toolkit",
        summary:
          "Open Python benchmark evaluating equalized odds and calibration drift across synthetic small-business microloan scoring pipelines.",
        role: "Researcher & Author",
        subject: "Algorithmic Fairness",
        url: "https://github.com/noah-quant/faircredit-audit",
        tags: ["Fairness", "Credit Risk", "Python", "Statistics"],
        isBuildemicsResearch: false,
      },
      {
        title: "MarkovLab Visual Simulator",
        summary:
          "Browser-based transition matrix sandbox helping AP Statistics students visualize stationary distributions and absorption times.",
        role: "Creator",
        subject: "Mathematics",
        url: "https://github.com/noah-quant/markovlab",
        tags: ["Probability", "Simulation", "Education"],
        isBuildemicsResearch: false,
      },
    ],
    links: [{ label: "GitHub", url: "https://github.com/noah-quant" }],
    privacySettings: { hideSchool: false, hideEmail: true, hideGrade: false },
    isFeaturedResearcher: false,
    researchMentorTopic: null,
  },
];

async function main(): Promise<void> {
  console.log("Seeding Buildemics Student Directory...");

  const adminPasswordHash = await bcrypt.hash("BuildemicsAdmin2026!", 10);
  await prisma.user.upsert({
    where: { email: "admin@buildemics.org" },
    update: {
      name: "Buildemics Admin",
      passwordHash: adminPasswordHash,
      role: UserRole.ADMIN,
    },
    create: {
      email: "admin@buildemics.org",
      name: "Buildemics Admin",
      passwordHash: adminPasswordHash,
      role: UserRole.ADMIN,
    },
  });

  for (const student of SEED_STUDENTS) {
    const passwordHash = await bcrypt.hash(student.password, 10);
    const user = await prisma.user.upsert({
      where: { email: student.email },
      update: {
        name: student.name,
        passwordHash,
        role: UserRole.STUDENT,
      },
      create: {
        email: student.email,
        name: student.name,
        passwordHash,
        role: UserRole.STUDENT,
      },
    });

    const rawSourceText = buildRawSourceText(student);
    const embeddingVector = computeFallbackEmbedding(rawSourceText);

    await prisma.studentProfile.upsert({
      where: { userId: user.id },
      update: {
        slug: student.slug,
        name: student.name,
        email: student.email,
        school: student.school,
        grade: student.grade,
        headline: student.headline,
        bio: student.bio,
        skills: student.skills,
        subjects: student.subjects,
        projects: student.projects,
        links: student.links,
        privacySettings: student.privacySettings,
        isPublic: true,
        isPublished: true,
        isFeaturedResearcher: student.isFeaturedResearcher,
        researchMentorTopic: student.researchMentorTopic,
        rawSourceText,
        embeddingVector,
      },
      create: {
        userId: user.id,
        slug: student.slug,
        name: student.name,
        email: student.email,
        school: student.school,
        grade: student.grade,
        headline: student.headline,
        bio: student.bio,
        skills: student.skills,
        subjects: student.subjects,
        projects: student.projects,
        links: student.links,
        privacySettings: student.privacySettings,
        isPublic: true,
        isPublished: true,
        isFeaturedResearcher: student.isFeaturedResearcher,
        researchMentorTopic: student.researchMentorTopic,
        rawSourceText,
        embeddingVector,
      },
    });
  }

  console.log(
    `Seeded 1 admin and ${SEED_STUDENTS.length} student profiles (4 featured researchers).`
  );
}

main()
  .catch((error) => {
    console.error("Failed to seed database:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
