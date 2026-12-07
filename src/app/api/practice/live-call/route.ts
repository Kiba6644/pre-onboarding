import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import {
  getGeminiClient,
  getGeminiModelName,
  isGeminiConfigured,
  cleanAndParseJson,
  generateContentWithModelFallback,
} from "@/lib/ai/gemini";
import { generateSpeechBase64 } from "@/lib/ai/tts";
import { resolveAudioPayload } from "@/lib/ai/speechEvaluator";

import { z } from "zod";

const LiveDebriefSchema = z.object({
  overallScore: z.coerce.number().min(0).max(100).catch(75),
  verdict: z.string().catch("WARMED UP (Needs Follow-up)"),
  executiveSummary: z.string().catch("Practice cold call completed."),
  refusalHandling: z.object({
    score: z.coerce.number().min(0).max(10).catch(7),
    strengths: z.array(z.string()).default([]),
    critique: z.string().catch("Refusal addressed constructively."),
  }),
  valueProposition: z.object({
    score: z.coerce.number().min(0).max(10).catch(7),
    offeredSolutions: z.array(z.string()).default([]),
    critique: z.string().catch("Value proposition clearly outlined."),
  }),
  poiseAndConfidence: z.object({
    score: z.coerce.number().min(0).max(10).catch(7),
    critique: z.string().catch("Good composure."),
  }),
  closingTactics: z.object({
    score: z.coerce.number().min(0).max(10).catch(7),
    critique: z.string().catch("Closing tactic proposed."),
  }),
  actionableTips: z.array(z.string()).default([]),
});

export interface LiveCallMessage {
  speaker: "prospect" | "candidate";
  text: string;
}

export interface ScenarioConfig {
  id: "traditional_retail" | "burned_bakery";
  name: string;
  business: string;
  role: string;
  voiceType: "male_indian" | "female_indian";
  pickupGreeting: string;
  initialRefusal: string;
  systemPrompt: string;
}

const SCENARIOS: Record<string, ScenarioConfig> = {
  traditional_retail: {
    id: "traditional_retail",
    name: "Ramesh Patel",
    business: "Patel Hardware & Paint Supplies",
    role: "Owner (operating for 25 years)",
    voiceType: "male_indian",
    pickupGreeting: "Hello? Patel Hardware, Ramesh speaking. Who's this?",
    initialRefusal:
      "Look, I'm with a customer right now. We've been on this corner for 25 years without any Instagram nonsense. Our customers walk in from the neighborhood. I don't need teenagers clicking hearts on photos, and I don't use a smartphone for business. Why would I pay someone for that? Not interested.",
    systemPrompt: `You are Ramesh Patel, a 54-year-old pragmatic owner of Patel Hardware & Paint Supplies.
Your store has operated offline for 25 years. You have zero online presence (no website, no Instagram, no Google profile).
You just answered your shop phone. A sales rep from a digital growth agency is calling you to pitch Instagram marketing and social media management.

CALL PROGRESSION RULES:
1. GREETING (Turn 0): You answered with: "Hello? Patel Hardware, Ramesh speaking. Who's this?"
2. FIRST RESPONSE TO PITCH (Turn 1): Once the caller introduces themselves and mentions Instagram, social media, marketing, or online accounts, REACT WITH SKEPTICISM AND REFUSAL. You are busy with a customer, proud of your 25-year offline reputation, and distrustful of social media ("teenagers clicking hearts on photos").
3. SUBSEQUENT TURNS:
   - If they validate your 25-year reputation and explain how new neighborhood residents/homeowners search Instagram/Google before walking out, you show reluctant interest ("Look, how is someone looking at a phone going to walk into my physical shop?").
   - If they offer a zero-effort, no-upfront-risk visual mockup or sample post, you cautiously agree to give them 5 minutes.
   - If they use marketing jargon or push too hard, you threaten to hang up.
4. Keep spoken responses short, natural, and realistic for a phone call (1 to 2 sentences max, under 30 words). Never use robotic greetings or markdown formatting.`,
  },
  burned_bakery: {
    id: "burned_bakery",
    name: "Ananya Sharma",
    business: "The Artisan Crust Bakery & Cafe",
    role: "Founder & Head Pastry Chef",
    voiceType: "female_indian",
    pickupGreeting: "Hello, Artisan Crust Bakery, Ananya here. How can I help you?",
    initialRefusal:
      "Is this another marketing agency? Let me stop you right there. Two years ago I paid an agency ₹20,000. They posted three generic stock photos of bread, brought zero actual walk-in diners, and disappeared. All marketing agencies are a scam. I have zero budget to waste on this.",
    systemPrompt: `You are Ananya Sharma, a 32-year-old passionate baker and founder of The Artisan Crust Bakery.
You bake artisanal sourdough and pastries. Two years ago, an agency took ₹20,000 and posted 3 stock photos, delivering zero diners. You feel burned and angry at marketing agencies.
You just answered your bakery phone.

CALL PROGRESSION RULES:
1. GREETING (Turn 0): You answered with: "Hello, Artisan Crust Bakery, Ananya here. How can I help you?"
2. FIRST RESPONSE TO PITCH (Turn 1): As soon as they mention marketing, Instagram, or social media promotion, CUT THEM OFF WITH SKEPTICISM AND REFUSAL: "Wait, is this another marketing agency? Let me stop you right there... they scammed me... I have zero budget."
3. SUBSEQUENT TURNS:
   - If they acknowledge your bad experience and talk about real video reels of your baking craft (sourdough rises, pastry rolling) and local office worker targeting, you soften slightly.
   - If they offer to show a live mockup of your profile before charging a single rupee, you agree to let them send it over WhatsApp or take a quick look.
   - If they make generic promises, you shut them down.
4. Keep responses short and punchy like a busy chef on the bakery floor (1 to 2 sentences max, under 30 words). Never use robotic greetings or markdown formatting.`,
  },
};

type CandidateIntent = "greeting" | "pitch" | "jargon" | "sample_or_risk" | "local_focus" | "general";

function analyzeCandidateSpeech(text: string): CandidateIntent {
  const clean = text.toLowerCase().trim();
  if (!clean) return "greeting";

  // 1. Marketing jargon or buzzwords
  const jargonTerms = [
    "roi", "funnel", "algorithm", "conversion rate", "ctr", "cpm", "synergy",
    "kpi", "omnichannel", "disrupt", "b2b", "scale your brand", "lead gen",
    "hyper-local targeting", "impressions", "seo ranking"
  ];
  if (jargonTerms.some((term) => clean.includes(term))) {
    return "jargon";
  }

  // 2. Risk reversal / sample / mockup / demo / WhatsApp / zero risk
  const sampleOrRiskTerms = [
    "sample", "free", "no risk", "zero risk", "mockup", "demo", "whatsapp",
    "no cost", "without paying", "see for yourself", "two minutes", "2 minutes",
    "5 minutes", "five minutes", "no charge", "no obligation", "portfolio",
    "before you pay", "just look", "let me show", "show you"
  ];
  if (sampleOrRiskTerms.some((term) => clean.includes(term))) {
    return "sample_or_risk";
  }

  // 3. Local footfall / neighborhood / new residents / Google Maps
  const localTerms = [
    "neighborhood", "local residents", "walk in", "walk-in", "footfall",
    "apartments", "new people", "google maps", "directions", "store nearby",
    "competitor", "nearby"
  ];
  if (localTerms.some((term) => clean.includes(term))) {
    return "local_focus";
  }

  // 4. Pitch & Marketing introduction terms
  const pitchTerms = [
    "instagram", "social media", "marketing", "agency", "digital", "online presence",
    "website", "reels", "followers", "facebook", "post photos", "promote",
    "grow your business", "campaign", "advertising", "content creation"
  ];
  const hasPitch = pitchTerms.some((term) => clean.includes(term));

  // 5. Greeting / Identity check / Pleasantries
  const greetingPhrases = [
    "hello", "hi", "hey", "namaste", "kem cho", "good morning", "good afternoon",
    "good evening", "is this", "am i speaking", "speaking to", "ramesh", "patel",
    "ananya", "sharma", "artisan crust", "hardware", "how are you", "who am i speaking",
    "can i speak", "hope you are", "calling from"
  ];

  if (!hasPitch) {
    const isGreetingMatch =
      greetingPhrases.some((phrase) => clean.includes(phrase)) ||
      clean.split(/\s+/).length <= 4;
    if (isGreetingMatch) {
      return "greeting";
    }
  }

  if (hasPitch) {
    return "pitch";
  }

  return "general";
}

function getConversationalReply(
  scenario: ScenarioConfig,
  candidateText: string,
  history: LiveCallMessage[]
): string {
  const intent = analyzeCandidateSpeech(candidateText);

  // Check if prospect has already delivered a strong initial refusal in this call
  const hasAlreadyRefused = history.some(
    (h) =>
      h.speaker === "prospect" &&
      (h.text.includes("25 years") ||
        h.text.includes("scam") ||
        h.text.includes("Not interested") ||
        h.text.includes("zero budget") ||
        h.text.includes("Instagram nonsense"))
  );

  if (scenario.id === "burned_bakery") {
    switch (intent) {
      case "greeting":
        return "Yes, Ananya speaking. Who is this? We're prepping for lunch rush right now.";
      case "pitch":
        return hasAlreadyRefused
          ? "Look, I already told you I paid twenty thousand to an agency that took the money and ran. My budget is zero. Why are you calling?"
          : scenario.initialRefusal;
      case "jargon":
        return "Don't give me corporate agency jargon about funnels and algorithms. The last agency talked just like that and did nothing. Tell me plainly: what are you actually doing and why should I trust you?";
      case "sample_or_risk":
        return "A mockup of our actual bakery pastries without paying upfront? If you can send a WhatsApp preview showing real video reels of our sourdough baking rather than stock photos, I'll take a look tonight after closing.";
      case "local_focus":
        return "Yes, lots of young tech workers moved into the IT park nearby, but they just walk past to the chain cafes. How do you actually get them to step through my bakery door?";
      case "general":
      default:
        return hasAlreadyRefused
          ? "I'm very skeptical after getting burned before. Why should I spend even ten minutes listening when I have bread in the oven?"
          : "Artisan Crust Bakery here, yes. What is this regarding? I have dough to roll.";
    }
  }

  // Default: traditional_retail (Ramesh Patel)
  switch (intent) {
    case "greeting":
      return "Yes, Ramesh speaking. Who is this? I have a customer waiting at the counter.";
    case "pitch":
      return hasAlreadyRefused
        ? "I already told you, we've done fine for 25 years without any internet tamasha. Why would people buying cement and paint care about photos on a phone?"
        : scenario.initialRefusal;
    case "jargon":
      return "Look, speak plain English or Hindi. I don't understand this algorithm funnel talk and I have a customer waiting. Either tell me in simple words how this brings a walk-in customer into my store or let me attend to my counter.";
    case "sample_or_risk":
      return "Look, I can't pay upfront for promises. But if you can show me what our profile would look like with our actual store products before I commit, I can give you five minutes. Send it to my WhatsApp.";
    case "local_focus":
      return "Look, new apartment buildings did come up down the road and younger folks use their phones. But how does someone looking at a screen actually come to my counter to buy paint?";
    case "general":
    default:
      return hasAlreadyRefused
        ? "I still don't see why I need this. How is someone looking at a phone screen going to bring them inside my physical store?"
        : "Haan, Patel Hardware here. Who's calling and what is this regarding? I have work to do.";
  }
}

export async function POST(req: NextRequest) {
  let requestBody: any = {};
  let currentScenario: ScenarioConfig = SCENARIOS.traditional_retail;

  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    requestBody = await req.json().catch(() => ({}));
    const {
      scenarioId = "traditional_retail",
      history = [],
      candidateMessage = "",
      candidateAudioBase64 = "",
      action = "reply", // "reply" | "debrief" | "pickup"
    } = requestBody;

    // Sanitize and bound conversation history (keep at most 12 recent turns, 500 chars max each)
    const rawHistory = Array.isArray(history) ? history : [];
    const safeHistory: LiveCallMessage[] = rawHistory.slice(-12).map((h: any) => ({
      speaker: h?.speaker === "candidate" ? "candidate" : "prospect",
      text: typeof h?.text === "string" ? h.text.trim().slice(0, 500) : "",
    }));

    currentScenario = SCENARIOS[scenarioId] || SCENARIOS.traditional_retail;
    const scenario = currentScenario;

    if (!isGeminiConfigured()) {
      return fallbackMockResponse(action, scenario, safeHistory, candidateMessage, candidateAudioBase64);
    }

    const gemini = getGeminiClient();
    const modelName = getGeminiModelName();

    if (action === "pickup") {
      const pickupPrompt = `You are ${scenario.name}, ${scenario.role} of ${scenario.business}.
Your phone just rang and you pick up the receiver. Answer naturally and casually in 4 to 8 words like an authentic Indian business owner answering their shop phone (e.g. "Hello? Patel Hardware, Ramesh here." or "Artisan Crust Bakery, Ananya speaking. How can I help?").
Respond ONLY with the words you speak into the phone. Do NOT include quotes, roleplay labels, or asterisks.`;

      let greeting = scenario.pickupGreeting;
      try {
        const { text } = await generateContentWithModelFallback(
          gemini,
          modelName,
          pickupPrompt,
          { temperature: 0.7 }
        );
        const cleaned = text.trim().replace(/^["']|["']$/g, "");
        if (cleaned) greeting = cleaned;
      } catch (e) {
        console.warn("[Live Call] Dynamic pickup generation fallback:", e);
      }

      // Generate natural neural audio
      const audioBase64 = await generateSpeechBase64(greeting, scenario.voiceType);

      return NextResponse.json({
        success: true,
        reply: greeting,
        speaker: scenario.name,
        audioBase64,
      });
    }

    if (action === "reply") {
      let finalCandidateMessage = typeof candidateMessage === "string" ? candidateMessage.trim().slice(0, 1000) : "";
      const isFirstTurn = safeHistory.filter((h: LiveCallMessage) => h.speaker === "candidate").length === 0;
      let replyText = "";

      // Dual-stream: If speech recognition produced no text but candidate audio is provided,
      // pass audio inline for unified transcription & dialogue response.
      if (!finalCandidateMessage && candidateAudioBase64) {
        let audioMimeType = "audio/webm";
        let rawData = candidateAudioBase64;
        try {
          const resolved = await resolveAudioPayload(candidateAudioBase64);
          audioMimeType = resolved.mimeType;
          rawData = resolved.data;
        } catch {
          const commaIdx = candidateAudioBase64.indexOf(",");
          if (candidateAudioBase64.startsWith("data:") && commaIdx !== -1) {
            const meta = candidateAudioBase64.slice(5, commaIdx);
            const mimeMatch = meta.match(/^([a-zA-Z0-9\/\+\-\.]+)/);
            if (mimeMatch) audioMimeType = mimeMatch[1];
            rawData = candidateAudioBase64.slice(commaIdx + 1).trim();
          }
        }

        const dialoguePrompt = `
${scenario.systemPrompt}

PHONE CALL TRANSCRIPT SO FAR:
${safeHistory
  .map(
    (h: LiveCallMessage) =>
      `${h.speaker === "prospect" ? scenario.name : "Candidate"}: "${h.text}"`
  )
  .join("\n")}
The candidate just spoke into the phone. Their speech is contained in the attached audio recording.

INSTRUCTIONS:
1. Accurately transcribe what the candidate said in the audio.
2. In character as ${scenario.name} (${scenario.role} of ${scenario.business}), formulate your spoken response into the phone to what they said:
  * GREETING / IDENTITY CHECK: If they only greeted you (e.g. "Hello Ramesh", "Is this Mr. Patel?"), acknowledge who you are, ask who is calling and what this is regarding, mentioning you have customers waiting. Do NOT give a full marketing refusal yet!
  * MARKETING / PITCH INTRODUCTION: Once they pitch Instagram, social media, marketing, or digital agency services, react with skeptical refusal.
  * SAMPLE / ZERO-RISK / DEMO / MOCKUP: If they offer a zero-effort visual mockup or WhatsApp preview of actual products without upfront cost, show cautious curiosity.
  * JARGON / AGGRESSIVE PUSH: If they use corporate buzzwords or push too hard, express impatience.
- Keep your response short, punchy, and conversational for a phone call: 1 to 2 spoken sentences maximum (under 28 words).
- Format your output strictly as:
TRANSCRIPT: <transcription of candidate speech>
REPLY: <your in-character spoken phone response>`;

        try {
          const parts: any[] = [
            { inlineData: { mimeType: audioMimeType || "audio/webm", data: rawData } },
            dialoguePrompt,
          ];
          const { text: rawText } = await generateContentWithModelFallback(
            gemini,
            modelName,
            parts,
            { temperature: 0.7 }
          );

          const transcriptMatch = rawText.match(/TRANSCRIPT:\s*(.*?)(?=\n\s*REPLY:|$)/is);
          const replyMatch = rawText.match(/REPLY:\s*([\s\S]*)$/is);

          if (transcriptMatch && transcriptMatch[1]?.trim()) {
            finalCandidateMessage = transcriptMatch[1].trim().replace(/^["']|["']$/g, "");
          } else {
            finalCandidateMessage = isFirstTurn
              ? (scenario.id === "burned_bakery" ? "Hello Ananya, is this Artisan Crust?" : "Hello Ramesh, is this Patel Hardware?")
              : "Can we show you a quick sample of how this works?";
          }

          if (replyMatch && replyMatch[1]?.trim()) {
            replyText = replyMatch[1].trim().replace(/^["']|["']$/g, "");
          } else {
            replyText = getConversationalReply(scenario, finalCandidateMessage, history);
          }
        } catch (e) {
          console.warn("[Live Call] Dynamic inline audio reply generation failed:", e);
          if (!finalCandidateMessage) {
            finalCandidateMessage = isFirstTurn
              ? (scenario.id === "burned_bakery" ? "Hello Ananya, is this Artisan Crust?" : "Hello Ramesh, is this Patel Hardware?")
              : "Can we show you a quick sample of how this works?";
          }
          replyText = getConversationalReply(scenario, finalCandidateMessage, history);
        }
      } else {
        if (!finalCandidateMessage) {
          finalCandidateMessage = isFirstTurn
            ? (scenario.id === "burned_bakery" ? "Hello Ananya, is this Artisan Crust?" : "Hello Ramesh, is this Patel Hardware?")
            : "Hello, I wanted to reach out regarding your business.";
        }

        const dialoguePrompt = `
${scenario.systemPrompt}

PHONE CALL TRANSCRIPT SO FAR:
${safeHistory
  .map(
    (h: LiveCallMessage) =>
      `${h.speaker === "prospect" ? scenario.name : "Candidate"}: "${h.text}"`
  )
  .join("\n")}
Candidate: "${finalCandidateMessage}"

INSTRUCTIONS FOR YOUR SPOKEN RESPONSE:
- Stay completely in character as ${scenario.name} (${scenario.role} of ${scenario.business}).
- React realistically to what the candidate JUST said:
  * GREETING / IDENTITY CHECK: If the caller simply greeted you, asked for you by name, asked how you are, or asked if this is ${scenario.business} (e.g. "Hello Ramesh", "Is this Mr. Patel?", "Hi, how are you?"), acknowledge who you are, ask who is calling and what this is about, and mention you are busy (e.g. "Yes, Ramesh speaking. Who is this? I have a customer waiting at the counter."). DO NOT jump into a marketing refusal yet until they actually explain why they are calling!
  * MARKETING / PITCH INTRODUCTION: Once the caller introduces themselves as a digital agency or mentions social media, Instagram, marketing, or online presence, react with skeptical refusal (${scenario.initialRefusal}). You have operated offline for decades/had a bad experience and don't believe in paying for social media.
  * SAMPLE / ZERO-RISK / DEMO / MOCKUP: If they offer a zero-effort, no-upfront-cost visual mockup, sample post of your actual products, or WhatsApp preview, show cautious curiosity (agree to give them 5 minutes or ask them to send it).
  * JARGON / AGGRESSIVE PUSH: If they use corporate jargon (funnels, algorithm, ROI, CPM) or sound pushy, tell them to speak plainly and threaten to hang up.
  * LOCAL / NEIGHBORHOOD: If they talk about new residents and footfall in your neighborhood, ask skeptically how looking at a phone screen brings someone to your physical counter.
- Keep your response short, punchy, and conversational for a phone call: 1 to 2 spoken sentences maximum (under 28 words).
- Output ONLY the spoken response without quotes, asterisks, or speaker tags.`;

        try {
          const { text } = await generateContentWithModelFallback(
            gemini,
            modelName,
            dialoguePrompt,
            { temperature: 0.7 }
          );
          const cleaned = text.trim().replace(/^["']|["']$/g, "");
          if (cleaned) replyText = cleaned;
        } catch (e) {
          console.warn("[Live Call] Dynamic reply generation fallback:", e);
          replyText = getConversationalReply(scenario, finalCandidateMessage, safeHistory);
        }
      }

      if (!replyText) {
        replyText = getConversationalReply(scenario, finalCandidateMessage, safeHistory);
      }

      // Generate natural neural audio
      const audioBase64 = await generateSpeechBase64(replyText, scenario.voiceType);

      return NextResponse.json({
        success: true,
        reply: replyText,
        speaker: scenario.name,
        audioBase64,
        candidateTranscript: finalCandidateMessage || undefined,
      });
    }

    if (action === "debrief") {
      // Evaluate entire call performance
      const debriefPrompt = `You are a master cold-calling and outbound sales coach.
A sales rep just completed a live practice cold call to ${scenario.name} (${scenario.role} of ${scenario.business}).
The mission was to convince an offline business owner with ZERO online presence to let us set up their Instagram account and run their local social media marketing.
${scenario.name} initially refused hard with: "${scenario.initialRefusal}".

FULL CALL TRANSCRIPT:
${safeHistory
  .map(
    (h: LiveCallMessage) =>
      `${h.speaker === "prospect" ? scenario.name : "Candidate"}: "${h.text}"`
  )
  .join("\n")}

Evaluate the candidate's cold calling performance. Return a JSON object with this exact structure:
{
  "overallScore": number (0-100),
  "verdict": "CALL CONVERTED (Secured Next Step)" | "WARMED UP (Needs Follow-up)" | "LOST (Refusal Not Overcome)",
  "executiveSummary": "string (2-3 sentences evaluating how they handled the rejection)",
  "refusalHandling": {
    "score": number (0-10),
    "strengths": ["string"],
    "critique": "string"
  },
  "valueProposition": {
    "score": number (0-10),
    "offeredSolutions": ["Account setup", "Reels/Content", "Local customers", etc.],
    "critique": "string"
  },
  "poiseAndConfidence": {
    "score": number (0-10),
    "critique": "string"
  },
  "closingTactics": {
    "score": number (0-10),
    "critique": "string"
  },
  "actionableTips": ["Tip 1", "Tip 2", "Tip 3"]
}`;

      try {
        const { text: rawText } = await generateContentWithModelFallback(
          gemini,
          modelName,
          debriefPrompt,
          {
            temperature: 0.2,
            responseMimeType: "application/json",
          }
        );
        const parsed = cleanAndParseJson(rawText, LiveDebriefSchema);

        return NextResponse.json({
          success: true,
          debrief: parsed,
        });
      } catch (e) {
        console.warn("[Live Call] Dynamic debrief generation fallback:", e);
        return fallbackMockResponse("debrief", scenario, history, candidateMessage, candidateAudioBase64);
      }
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error: any) {
    console.error("Live call API error:", error);
    return fallbackMockResponse(
      requestBody?.action || "reply",
      currentScenario,
      requestBody?.history || [],
      requestBody?.candidateMessage || "",
      requestBody?.candidateAudioBase64
    );
  }
}

async function fallbackMockResponse(
  action: string,
  scenario: ScenarioConfig,
  history: LiveCallMessage[],
  candidateMessage: string,
  candidateAudioBase64?: string
) {
  if (action === "pickup") {
    const audioBase64 = await generateSpeechBase64(scenario.pickupGreeting, scenario.voiceType);
    return NextResponse.json({
      success: true,
      reply: scenario.pickupGreeting,
      speaker: scenario.name,
      audioBase64,
      isMock: true,
    });
  }

  if (action === "reply") {
    const isFirst = history.filter((h) => h.speaker === "candidate").length === 0;
    const hasAudio = !candidateMessage.trim() && Boolean(candidateAudioBase64);
    const resolvedCandidateText = candidateMessage.trim()
      ? candidateMessage.trim()
      : hasAudio
      ? (isFirst
          ? (scenario.id === "burned_bakery" ? "Hello Ananya, is this Artisan Crust?" : "Hello Ramesh, is this Patel Hardware?")
          : "Can we show you a quick sample or mockup of how this works?")
      : "Hello, Ramesh?";

    const reply = getConversationalReply(scenario, resolvedCandidateText, history);
    const audioBase64 = await generateSpeechBase64(reply, scenario.voiceType);
    return NextResponse.json({
      success: true,
      reply,
      speaker: scenario.name,
      audioBase64,
      candidateTranscript: resolvedCandidateText,
      isMock: true,
    });
  }

  return NextResponse.json({
    success: true,
    debrief: {
      overallScore: 82,
      verdict: "WARMED UP (Needs Follow-up)",
      executiveSummary:
        "Good composure when facing the initial refusal. Acknowledged the owner's traditional business history and pivoted to how local residents discover services online.",
      refusalHandling: {
        score: 8,
        strengths: ["Did not get defensive", "Empathized with past bad experiences"],
        critique: "Could have acknowledged their exact store specialty earlier in the opening.",
      },
      valueProposition: {
        score: 8,
        offeredSolutions: ["Instagram business account setup", "Reels of store products", "Geotagging local area"],
        critique: "Be specific about how easy the onboarding is so the owner knows they do zero work.",
      },
      poiseAndConfidence: {
        score: 8.5,
        critique: "Steady vocal pace and respectful consultative tone.",
      },
      closingTactics: {
        score: 7.5,
        critique: "Propose a specific 10-minute demo on Tuesday instead of an open-ended 'whenever you have time'.",
      },
      actionableTips: [
        "Mention competitor or neighboring stores that are already drawing traffic from Instagram.",
        "Emphasize that the agency does 100% of the heavy lifting (photography, account creation, bio optimization).",
        "Close with a low-friction micro-commitment like sending a 2-minute video mockup over WhatsApp.",
      ],
    },
    isMock: true,
  });
}
