import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding Pre-Onboarding database with Marketing Pitch Model...");

  // Clear existing records in correct relation order
  await prisma.answer.deleteMany();
  await prisma.attemptQuestion.deleteMany();
  await prisma.attempt.deleteMany();
  await prisma.attemptReset.deleteMany();
  await prisma.question.deleteMany();
  await prisma.assessment.deleteMany();
  await prisma.lessonProgress.deleteMany();
  await prisma.lesson.deleteMany();
  await prisma.moduleTrack.deleteMany();
  await prisma.module.deleteMany();
  await prisma.candidateDocument.deleteMany();
  await prisma.offerLetter.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.emailLog.deleteMany();
  await prisma.session.deleteMany();
  await prisma.passwordResetToken.deleteMany();
  await prisma.user.deleteMany();
  await prisma.jobTrack.deleteMany();
  await prisma.documentType.deleteMany();
  await prisma.company.deleteMany();

  const defaultPasswordHash = await bcrypt.hash("Password@12345", 10);

  // 1. Super Admin (Platform level, companyId is null)
  const superAdmin = await prisma.user.create({
    data: {
      name: "Platform Super Admin",
      email: "superadmin@platform.com",
      role: "SUPER_ADMIN",
      passwordHash: defaultPasswordHash,
      mustChangePassword: false,
      status: "ACTIVE",
    },
  });
  console.log("Created Super Admin:", superAdmin.email);

  // 2. Company 1: Acme Global (Deep Ink-Teal #0E4E4D, Warm Amber #D97706)
  const acme = await prisma.company.create({
    data: {
      name: "Acme Global",
      slug: "acme",
      branding: JSON.stringify({
        logoUrl: "",
        darkLogoUrl: "",
        faviconUrl: "",
        primaryColor: "#0E4E4D",
        accentColor: "#D97706",
        tagline: "Equipping our Product Marketing Specialists to deliver high-impact enterprise pitches from Day One.",
      }),
      settings: JSON.stringify({
        passMark: 85,
        maxAttempts: 5,
        timeLimitSec: 3600, // 60 mins
        autoGateOfferLetterOnPass: false,
        requiredDocumentTypes: [
          "PAN_CARD",
          "AADHAAR_CARD",
          "10TH_MARKS_CARD",
          "12TH_MARKS_CARD",
          "PRESENT_ADDRESS_PROOF",
          "PERMANENT_ADDRESS_PROOF",
        ],
        optionalDocumentTypes: ["VOTER_ID", "DRIVING_LICENSE"],
        terminologyLabels: {
          candidate: "Candidate",
          candidates: "Candidates",
          jobTrack: "Job Track",
          module: "Training Module",
          assessment: "Final Assessment",
        },
      }),
    },
  });

  // Seed Acme Document Types
  const docTypes = [
    { key: "PAN_CARD", label: "PAN Card", required: true },
    { key: "AADHAAR_CARD", label: "Aadhaar Card", required: true },
    { key: "10TH_MARKS_CARD", label: "10th Marks Card", required: true },
    { key: "12TH_MARKS_CARD", label: "12th Marks Card", required: true },
    { key: "PRESENT_ADDRESS_PROOF", label: "Present Address Proof", required: true },
    { key: "PERMANENT_ADDRESS_PROOF", label: "Permanent Address Proof", required: true },
    { key: "VOTER_ID", label: "Voter ID", required: false },
    { key: "DRIVING_LICENSE", label: "Driving License", required: false },
  ];

  for (const dt of docTypes) {
    await prisma.documentType.create({
      data: {
        companyId: acme.id,
        key: dt.key,
        label: dt.label,
        required: dt.required,
      },
    });
  }

  // Acme Tracks - Primary is Product Marketing
  const acmeTrackMkt = await prisma.jobTrack.create({
    data: {
      companyId: acme.id,
      name: "Product Marketing",
      description: "Enterprise SaaS positioning, 90-second executive elevator pitch architecture, and verbal cadence mastery.",
    },
  });

  const acmeTrackEng = await prisma.jobTrack.create({
    data: {
      companyId: acme.id,
      name: "Software Development",
      description: "Cloud infrastructure, distributed microservices, and reliable telemetry systems.",
    },
  });

  // Acme Users
  const acmeAdmin = await prisma.user.create({
    data: {
      companyId: acme.id,
      name: "Acme Administrator",
      email: "admin@acme.com",
      role: "ADMIN",
      passwordHash: defaultPasswordHash,
      mustChangePassword: false,
    },
  });

  const acmeManager = await prisma.user.create({
    data: {
      companyId: acme.id,
      name: "Vikram Mehta",
      email: "manager@acme.com",
      role: "MANAGER",
      passwordHash: defaultPasswordHash,
      mustChangePassword: false,
    },
  });

  // Candidate is in Product Marketing track
  const acmeCandidate1 = await prisma.user.create({
    data: {
      companyId: acme.id,
      name: "Arjun Sharma",
      email: "candidate@acme.com",
      role: "USER",
      jobTrackId: acmeTrackMkt.id,
      candidateId: "ACM-101",
      joiningDate: new Date("2026-12-01"),
      passwordHash: defaultPasswordHash,
      mustChangePassword: false, // pre-cleared for smooth evaluation
    },
  });

  const acmeCandidate2 = await prisma.user.create({
    data: {
      companyId: acme.id,
      name: "Priya Nair",
      email: "priya@acme.com",
      role: "USER",
      jobTrackId: acmeTrackMkt.id,
      candidateId: "ACM-102",
      joiningDate: new Date("2026-12-15"),
      passwordHash: defaultPasswordHash,
      mustChangePassword: true, // test forced password change on first login
    },
  });

  // ==========================================
  // MARKETING PITCH TRAINING CURRICULUM
  // ==========================================

  // Module 1: The Product & Persona Brief
  const modProduct = await prisma.module.create({
    data: {
      companyId: acme.id,
      title: "ApexCloud AI: Product Architecture & Buyer Persona",
      description: "Master the technical core, economic impact, and target buyer profile for ApexCloud AI.",
      category: "Training Material",
      status: "PUBLISHED",
    },
  });

  await prisma.moduleTrack.create({
    data: { moduleId: modProduct.id, jobTrackId: acmeTrackMkt.id, sortOrder: 0 },
  });

  await prisma.lesson.createMany({
    data: [
      {
        moduleId: modProduct.id,
        title: "Executive Product Brief & The VP of Engineering Persona",
        type: "TEXT",
        content: `<h3>The Product: ApexCloud AI</h3>
<p>ApexCloud AI is an autonomous cloud reliability platform that ingests distributed telemetry across hybrid multi-cloud environments to predict and self-heal outages before users are impacted.</p>

<h3>Target Persona: Sarah Jenkins, VP of Engineering</h3>
<ul>
  <li><strong>Role:</strong> Oversees a 180-person engineering organization across infrastructure, core banking APIs, and security.</li>
  <li><strong>Top Priorities:</strong> Maintaining 99.999% system availability, keeping engineering velocity high, and passing strict regulatory audits.</li>
  <li><strong>Primary Frustrations:</strong> Alert fatigue (over 4,000 alerts per week from legacy APM suites like Datadog and Dynatrace), senior engineers spending 35% of their sprint cycles on troubleshooting instead of shipping features, and financial losses of $300,000 per hour during production outages.</li>
</ul>

<h3>Key Differentiators & Quantified ROI</h3>
<ul>
  <li><strong>5-Minute Zero-Agent Deployment:</strong> Ingests OpenTelemetry and Kubernetes events instantly without code rewrites.</li>
  <li><strong>Predictive Root Cause Engine:</strong> Isolates root causes in under 3 seconds using graph neural networks rather than static thresholds.</li>
  <li><strong>Autonomous Healing:</strong> Safely rolls back flawed canary deployments and scales compute automatically.</li>
  <li><strong>Enterprise Compliance:</strong> Built from the ground up to comply with SOC 2 Type II, ISO 27001, and India's Digital Personal Data Protection (DPDP) Act.</li>
  <li><strong>Proven Metric:</strong> 40% reduction in high-severity (Sev-1) incidents in the first 30 days.</li>
</ul>`,
        sortOrder: 0,
      },
      {
        moduleId: modProduct.id,
        title: "Executive Walkthrough: Framing the $300k/Hour Problem",
        type: "VIDEO",
        source: "UPLOAD",
        urlOrFileKey: "/videos/executive-pitch-walkthrough.mp4",
        durationSec: 180,
        sortOrder: 1,
      },
    ],
  });

  // Module 2: The 90-Second Pitch Architecture
  const modPitch = await prisma.module.create({
    data: {
      companyId: acme.id,
      title: "The 90-Second Enterprise Pitch Architecture",
      description: "Step-by-step structural blueprint for crafting high-conversion spoken elevator pitches.",
      category: "Pitch",
      status: "PUBLISHED",
    },
  });

  await prisma.moduleTrack.create({
    data: { moduleId: modPitch.id, jobTrackId: acmeTrackMkt.id, sortOrder: 1 },
  });

  await prisma.lesson.createMany({
    data: [
      {
        moduleId: modPitch.id,
        title: "The 4-Pillar Pitch Blueprint",
        type: "TEXT",
        content: `<h3>Structure of a High-Conversion 90-Second Pitch</h3>
<p>Every successful executive pitch follows a disciplined 4-pillar narrative arc designed to earn trust in seconds:</p>

<ol>
  <li><strong>1. The High-Stakes Hook (0–20 seconds):</strong>
    <p>Never start with company history or generic greetings. Immediately ground the conversation in their acute pain point: downtime costs and developer drain.</p>
    <em>Example:</em> "Sarah, enterprise cloud outages currently cost over $300,000 an hour, yet senior engineering teams spend over a third of their sprint cycles sifting through thousands of false-positive alerts."
  </li>
  <li><strong>2. The Solution Pivot (20–45 seconds):</strong>
    <p>Introduce ApexCloud AI as the autonomous solution that directly resolves that specific pain.</p>
    <em>Example:</em> "ApexCloud AI transforms that chaos into automated resilience. Our autonomous telemetry engine deploys across your Kubernetes clusters in five minutes, learns normal baseline behavior, and identifies root causes in under three seconds before an outage impacts your end users."
  </li>
  <li><strong>3. Tangible Proof & ROI Metrics (45–70 seconds):</strong>
    <p>Provide verified, quantified evidence that eliminates skepticism.</p>
    <em>Example:</em> "Customers in regulated fintech have slashed Sev-1 incidents by 40% in their first 30 days, while meeting full SOC 2 and DPDP Act compliance standards."
  </li>
  <li><strong>4. The Decisive Call-to-Action (70–90 seconds):</strong>
    <p>Close with a specific, low-friction next step rather than a vague open-ended question.</p>
    <em>Example:</em> "Can we schedule a 15-minute architectural demonstration this Thursday to benchmark your staging cluster?"
  </li>
</ol>`,
        sortOrder: 0,
      },
      {
        moduleId: modPitch.id,
        title: "Handling Objections & Executive Closing Techniques",
        type: "TEXT",
        content: `<h3>Handling Common Executive Objections</h3>
<ul>
  <li><strong>Objection: 'We already pay millions for Datadog or New Relic.'</strong><br/>
  <em>Response:</em> 'Traditional APM tools are excellent at showing dashboards after things break. ApexCloud works alongside them to automatically remediate issues before your engineers are woken up at 3 AM.'</li>
  <li><strong>Objection: 'We don't allow third-party AI access to our production data.'</strong><br/>
  <em>Response:</em> 'ApexCloud runs telemetry analysis in-VPC or on-premise with zero data egress, maintaining strict DPDP Act and SOC 2 Type II isolation.'</li>
</ul>`,
        sortOrder: 1,
      },
    ],
  });

  // Module 3: Vocal Cadence & Pitch Evaluation Criteria
  const modVocal = await prisma.module.create({
    data: {
      companyId: acme.id,
      title: "Vocal Delivery, Cadence & The 9 Evaluation Criteria",
      description: "Master cadence, tone, executive presence, and the exact rubric used by AI grading.",
      category: "SOP",
      status: "PUBLISHED",
    },
  });

  await prisma.moduleTrack.create({
    data: { moduleId: modVocal.id, jobTrackId: acmeTrackMkt.id, sortOrder: 2 },
  });

  await prisma.lesson.createMany({
    data: [
      {
        moduleId: modVocal.id,
        title: "The 9 Criteria Evaluated by Google Gemini",
        type: "TEXT",
        content: `<h3>How Your Pitch Will Be Graded</h3>
<p>When you record your final audio pitch, Google Gemini will transcribe and analyze your delivery across these 9 essential dimensions:</p>

<table style="width: 100%; border-collapse: collapse; margin-top: 16px;">
  <thead>
    <tr style="text-align: left; border-bottom: 2px solid #E4E0D8;">
      <th style="padding: 8px;">Criterion</th>
      <th style="padding: 8px;">What the Evaluator Measures</th>
    </tr>
  </thead>
  <tbody>
    <tr style="border-bottom: 1px solid #EFECE6;">
      <td style="padding: 8px; font-weight: bold;">1. Content Clarity</td>
      <td style="padding: 8px;">Clear explanation of ApexCloud AI's core value without technical jargon confusion.</td>
    </tr>
    <tr style="border-bottom: 1px solid #EFECE6;">
      <td style="padding: 8px; font-weight: bold;">2. Pitch Structure</td>
      <td style="padding: 8px;">Follows the 4-pillar progression: Hook → Solution → Proof → Decisive CTA.</td>
    </tr>
    <tr style="border-bottom: 1px solid #EFECE6;">
      <td style="padding: 8px; font-weight: bold;">3. Persuasiveness</td>
      <td style="padding: 8px;">Compelling urgency, clear ROI benefits, and convincing business rationale.</td>
    </tr>
    <tr style="border-bottom: 1px solid #EFECE6;">
      <td style="padding: 8px; font-weight: bold;">4. Professional Tone</td>
      <td style="padding: 8px;">Executive-level maturity: consultative, polished, and respectful of their time.</td>
    </tr>
    <tr style="border-bottom: 1px solid #EFECE6;">
      <td style="padding: 8px; font-weight: bold;">5. Confidence & Energy</td>
      <td style="padding: 8px;">Authoritative vocal projection, steady conviction, and engaging delivery.</td>
    </tr>
    <tr style="border-bottom: 1px solid #EFECE6;">
      <td style="padding: 8px; font-weight: bold;">6. Pace & Cadence</td>
      <td style="padding: 8px;">Optimal rate of <strong>130 to 160 words per minute</strong>. Neither rushed nor sluggish.</td>
    </tr>
    <tr style="border-bottom: 1px solid #EFECE6;">
      <td style="padding: 8px; font-weight: bold;">7. Diction & Pronunciation</td>
      <td style="padding: 8px;">Crisp enunciation of technical terms (Kubernetes, telemetry, autonomous, compliance).</td>
    </tr>
    <tr style="border-bottom: 1px solid #EFECE6;">
      <td style="padding: 8px; font-weight: bold;">8. Filler Words</td>
      <td style="padding: 8px;">Elimination of verbal fillers: "um", "uh", "you know", "basically", and "like".</td>
    </tr>
    <tr style="border-bottom: 1px solid #EFECE6;">
      <td style="padding: 8px; font-weight: bold;">9. Persona Relevance</td>
      <td style="padding: 8px;">Tailored specifically to the pain points and priorities of a VP of Engineering.</td>
    </tr>
  </tbody>
</table>`,
        sortOrder: 0,
      },
      {
        moduleId: modVocal.id,
        title: "Masterclass: Vocal Pauses & Eliminating Verbal Fillers",
        type: "VIDEO",
        source: "UPLOAD",
        urlOrFileKey: "/videos/executive-pitch-walkthrough.mp4",
        durationSec: 180,
        sortOrder: 1,
      },
      {
        moduleId: modVocal.id,
        title: "Cold Calling & Objection Studio: Live Call vs. Recorded Pitch",
        type: "TEXT",
        content: `<h3>Interactive Cold Calling & Outreach Studio</h3>
<p>Welcome to the Practice Studio! In this assignment, your mission is to cold call local, traditional brick-and-mortar business owners who currently have <strong>zero online presence</strong> (no Instagram, no website, no Google listing) and convince them to let our agency set up their Instagram account and create high-converting local reels.</p>

<div style="background-color: #FEF3C7; border: 1px solid #F59E0B; border-radius: 8px; padding: 16px; margin: 16px 0;">
  <strong>💡 Two Practice Modes Available:</strong>
  <ul style="margin: 8px 0 0 16px;">
    <li><strong>1. Live Interactive Call (AI Roleplay):</strong> Dial in and speak directly with realistic AI business owners (Ramesh Patel or Ananya Sharma). <em>They will initially refuse your call</em>, testing your poise, active listening, and objection handling.</li>
    <li><strong>2. Recorded Pitch Take (Diagnostic Analysis):</strong> Record a 60–90 second pitch and receive instant feedback across all 9 Google Gemini speech criteria.</li>
  </ul>
</div>

<h3>The 4-Pillar Outreach Narrative Blueprint</h3>
<ul>
  <li><strong>1. Respectful Acknowledgment:</strong> Acknowledge their offline legacy (e.g. 25 years on the corner) instead of lecturing them.</li>
  <li><strong>2. Tangible Digital Solution:</strong> Explain that our team handles 100% of the work: setting up the official Instagram business profile, filming store reels, and writing captions.</li>
  <li><strong>3. Local Customer Acquisition:</strong> Explain that younger neighborhood residents now search Instagram and Google Maps for local services rather than walking the streets.</li>
  <li><strong>4. Zero-Risk Next Step:</strong> Propose a low-friction offer, such as showing a 2-minute visual profile mockup or a free sample post before any commitment.</li>
</ul>

<p>Toggle between <strong>Live Interactive Call</strong> and <strong>Recorded Take</strong> below to start practicing!</p>`,
        sortOrder: 2,
      },
    ],
  });

  // ==========================================
  // MARKETING FINAL PITCH ASSESSMENT
  // ==========================================
  const acmeAssessment = await prisma.assessment.create({
    data: {
      companyId: acme.id,
      jobTrackId: acmeTrackMkt.id,
      title: "The ApexCloud AI Product Pitch Assignment",
      instructions: "Demonstrate your mastery of enterprise product positioning. Complete the foundational pitch structure questions, submit your written pitch outline, and record your 90-second spoken audio pitch evaluated across all 9 core criteria by Google Gemini. You need 85% to pass.",
      passMark: 85.0,
      maxAttempts: 5,
      timeLimitSec: 3600,
      drawConfig: JSON.stringify({ mcqCount: 3, writtenCount: 1, audioCount: 1 }),
      showAnswers: true,
      status: "PUBLISHED",
    },
  });

  // Question Pool for Marketing Pitch
  await prisma.question.create({
    data: {
      assessmentId: acmeAssessment.id,
      type: "MCQ",
      prompt: "When opening an enterprise sales pitch to a VP of Engineering, which hook is most effective according to the ApexCloud 4-Pillar framework?",
      options: JSON.stringify([
        { id: "opt-1", text: "Recounting the founding story and venture capital history of ApexCloud." },
        { id: "opt-2", text: "Grounding the conversation in their quantified operational crisis: $300k/hour downtime and 4,000+ weekly false-positive alerts." },
        { id: "opt-3", text: "Offering a 50% promotional discount if they sign an agreement today." },
        { id: "opt-4", text: "Listing the university credentials of the ApexCloud software development team." },
      ]),
      correctAnswer: JSON.stringify(["opt-2"]),
      maxPoints: 1.0,
      explanation: "Engineering executives prioritize immediate relief from downtime costs and engineer alert fatigue over corporate backstory or sales promotions.",
    },
  });

  await prisma.question.create({
    data: {
      assessmentId: acmeAssessment.id,
      type: "MCQ",
      prompt: "What is the optimal speaking cadence (rate) for delivering an executive spoken pitch, and why?",
      options: JSON.stringify([
        { id: "opt-1", text: "80–100 words per minute to ensure slow and methodical delivery." },
        { id: "opt-2", text: "130–160 words per minute to convey energy and executive confidence while maintaining crystal-clear comprehension." },
        { id: "opt-3", text: "Over 220 words per minute to pack maximum product specifications into 90 seconds." },
        { id: "opt-4", text: "Cadence is irrelevant as long as the volume is loud." },
      ]),
      correctAnswer: JSON.stringify(["opt-2"]),
      maxPoints: 1.0,
      explanation: "130–160 WPM conveys momentum, executive presence, and clarity without sounding sluggish or frantic.",
    },
  });

  await prisma.question.create({
    data: {
      assessmentId: acmeAssessment.id,
      type: "MCQ",
      prompt: "What is the essential characteristic of the Call-to-Action (CTA) in the final pillar of a 90-second pitch?",
      options: JSON.stringify([
        { id: "opt-1", text: "A vague suggestion to connect sometime next quarter." },
        { id: "opt-2", text: "A demanding request for an immediate signed multi-year contract." },
        { id: "opt-3", text: "A decisive, low-friction next step, such as a 15-minute architectural proof-of-concept demonstration." },
        { id: "opt-4", text: "An apology for taking up their busy schedule." },
      ]),
      correctAnswer: JSON.stringify(["opt-3"]),
      maxPoints: 1.0,
      explanation: "A high-conversion CTA is decisive and proposes a low-friction, high-value commitment (e.g. 15-minute architectural demo).",
    },
  });

  await prisma.question.create({
    data: {
      assessmentId: acmeAssessment.id,
      type: "WRITTEN",
      prompt: "Draft your complete 90-second cold outreach script pitched to Ramesh Patel, owner of Patel Hardware & Paint Supplies (25 years in business, zero online presence). Explicitly structure your script with: 1) Respectful Opening acknowledging his legacy, 2) Tangible Instagram Setup & Local Reels Offer, 3) Neighborhood Foot-Traffic Value, and 4) A zero-risk proposal to show a 2-minute visual profile mockup.",
      modelAnswer: "Hello Ramesh-ji, congratulations on 25 successful years of Patel Hardware on the main market road. Your reputation for reliable paint matching and tools is unmatched in the neighborhood. The reason I am reaching out is that over 800 new families and young homeowners moved into the apartment complexes two blocks away this year, and whenever they need plumbing tools or wall paint, they search Instagram and Google Maps on their phones rather than walking the market. Right now, Patel Hardware doesn't have an Instagram account, so those orders are going to newer chain stores. Our agency sets up your complete verified business profile, takes professional photos of your tools and paints, and creates short video reels that reach homeowners within a 3-kilometer radius—with zero effort required from your staff. You don't even need to touch the app. Can I stop by for just five minutes this Thursday at 11 AM to show you a free visual mockup of what your store's page would look like on a phone?",
      rubric: JSON.stringify({
        criteria: [
          { name: "Respectful Legacy Hook", weight: 2.5, description: "Acknowledges the owner's 25-year reputation without condescension." },
          { name: "Tangible Instagram Solution", weight: 2.5, description: "Explains setup, reels, and local discovery clearly." },
          { name: "Local Foot Traffic Acquisition", weight: 2.5, description: "Frames the influx of new neighborhood residents using smartphones." },
          { name: "Zero-Risk Visual Demo Close", weight: 2.5, description: "Proposes a low-friction 5-minute visual profile walkthrough." },
        ],
        maxScore: 10,
      }),
      maxPoints: 10.0,
    },
  });

  await prisma.question.create({
    data: {
      assessmentId: acmeAssessment.id,
      type: "AUDIO",
      prompt: "Record your 90-second spoken cold outreach pitch to an offline business owner with zero online presence (e.g. Ramesh Patel or Ananya Sharma). Address their initial skepticism, pitch setting up their Instagram account and creating local reels, and close with a zero-risk demo. Your audio recording will be evaluated by Google Gemini on all 9 criteria: Content Clarity, Structure, Persuasiveness, Tone, Confidence, Pace (130-160 WPM), Diction, Filler Words, and Persona Relevance.",
      maxDurationSec: 90,
      rubric: JSON.stringify({
        criteria: [
          { name: "Content Clarity & Value Proposition", weight: 1.5, description: "Clear articulation of Instagram account setup & local reels." },
          { name: "Pitch Structure & Logical Flow", weight: 1.5, description: "Follows Hook → Solution → Proof → CTA." },
          { name: "Persuasiveness & Objection Navigation", weight: 1.5, description: "Overcomes initial refusal with confidence." },
          { name: "Professional Tone & Consultative Presence", weight: 1.0, description: "Respectful, non-pushy, consultative." },
          { name: "Confidence & Vocal Projection", weight: 1.0, description: "Steady and composed under pressure." },
          { name: "Speaking Pace & Cadence", weight: 1.0, description: "Maintains optimal 130–160 WPM cadence." },
          { name: "Diction & Enunciation", weight: 1.0, description: "Crisp pronunciation and clarity." },
          { name: "Filler Word Elimination", weight: 0.75, description: "Minimal or zero verbal fillers (um, uh, like)." },
          { name: "Persona Relevance", weight: 0.75, description: "Directly addresses the offline owner's mindset." },
        ],
        maxScore: 10,
      }),
      maxPoints: 10.0,
    },
  });

  // 3. Company 2: Helix Technologies (Midnight Obsidian #182333, Crimson #DC2626)
  const helix = await prisma.company.create({
    data: {
      name: "Helix Technologies",
      slug: "helix",
      branding: JSON.stringify({
        logoUrl: "",
        darkLogoUrl: "",
        faviconUrl: "",
        primaryColor: "#182333",
        accentColor: "#DC2626",
        tagline: "High-assurance clinical & technical pre-onboarding training.",
      }),
      settings: JSON.stringify({
        passMark: 80,
        maxAttempts: 3,
        timeLimitSec: null,
        autoGateOfferLetterOnPass: true,
        requiredDocumentTypes: ["PAN_CARD", "AADHAAR_CARD", "10TH_MARKS_CARD", "12TH_MARKS_CARD"],
        optionalDocumentTypes: ["VOTER_ID", "DRIVING_LICENSE"],
        terminologyLabels: {
          candidate: "Trainee",
          candidates: "Trainees",
          jobTrack: "Specialization",
          module: "Curriculum Module",
          assessment: "Certification Exam",
        },
      }),
    },
  });

  for (const dt of docTypes) {
    await prisma.documentType.create({
      data: {
        companyId: helix.id,
        key: dt.key,
        label: dt.label,
        required: dt.required,
      },
    });
  }

  const helixTrack = await prisma.jobTrack.create({
    data: {
      companyId: helix.id,
      name: "Clinical Informatics",
      description: "Healthcare data standards, HL7/FHIR compliance, and EHR integration.",
    },
  });

  await prisma.user.create({
    data: {
      companyId: helix.id,
      name: "Helix Administrator",
      email: "admin@helix.com",
      role: "ADMIN",
      passwordHash: defaultPasswordHash,
      mustChangePassword: false,
    },
  });

  await prisma.user.create({
    data: {
      companyId: helix.id,
      name: "Kavita Reddy",
      email: "candidate@helix.com",
      role: "USER",
      jobTrackId: helixTrack.id,
      candidateId: "HLX-201",
      passwordHash: defaultPasswordHash,
      mustChangePassword: false,
    },
  });

  console.log("Seed completed successfully!");
  console.log("\nDemo Accounts:");
  console.log("-------------------------------------------------------------------");
  console.log("Platform Super Admin: superadmin@platform.com / Password@12345");
  console.log("Acme Admin:           admin@acme.com / Password@12345");
  console.log("Acme Manager:         manager@acme.com / Password@12345");
  console.log("Acme Candidate:       candidate@acme.com / Password@12345  (Product Marketing Pitch)");
  console.log("Helix Admin:          admin@helix.com / Password@12345");
  console.log("Helix Candidate:      candidate@helix.com / Password@12345");
  console.log("-------------------------------------------------------------------\n");
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
