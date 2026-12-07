/**
 * Live Call API & Audio Flow Verifier
 * Tests /api/practice/live-call on http://localhost:3000
 */

const BASE_URL = process.env.TEST_BASE_URL || "http://localhost:3000";

interface TestResult {
  name: string;
  passed: boolean;
  statusCode: number;
  details: string;
}

const results: TestResult[] = [];

function record(name: string, passed: boolean, statusCode: number, details: string) {
  results.push({ name, passed, statusCode, details });
  const icon = passed ? "PASS" : "FAIL";
  console.log(`\n[${icon}] ${name} (HTTP ${statusCode}) - ${details}`);
}

function validateBase64Audio(audioBase64: unknown): {
  valid: boolean;
  byteLength: number;
  base64Length: number;
  formatHint: string;
} {
  if (typeof audioBase64 !== "string" || audioBase64.trim().length === 0) {
    return { valid: false, byteLength: 0, base64Length: 0, formatHint: "missing or empty" };
  }

  // Strip optional data URI prefix if present
  const rawBase64 = audioBase64.includes(",") ? audioBase64.split(",")[1] : audioBase64;
  const base64Regex = /^[A-Za-z0-9+/]+={0,2}$/;
  const isWellFormedBase64 = rawBase64.length % 4 === 0 && base64Regex.test(rawBase64);

  const buf = Buffer.from(rawBase64, "base64");
  const firstBytesHex = buf.subarray(0, 4).toString("hex");

  // Check common MP3 signatures: ID3 tag (49 44 33) or MPEG frame sync (ff fb / ff f3 / ff f2 / ff e3)
  let formatHint = `unknown (head=0x${firstBytesHex})`;
  const isId3 = buf.length >= 3 && buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33;
  const isMpegSync = buf.length >= 2 && buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0;
  if (isId3) formatHint = "MP3 (ID3)";
  else if (isMpegSync) formatHint = `MP3 (MPEG sync 0x${firstBytesHex})`;

  const valid = isWellFormedBase64 && buf.length > 100 && (isId3 || isMpegSync);
  return {
    valid,
    byteLength: buf.length,
    base64Length: rawBase64.length,
    formatHint,
  };
}

function sanitizeForLog(payload: any) {
  if (!payload || typeof payload !== "object") return payload;
  const clone = { ...payload };
  if (typeof clone.audioBase64 === "string") {
    const info = validateBase64Audio(clone.audioBase64);
    clone.audioBase64 = `<base64 len=${info.base64Length}, bytes=${info.byteLength}, format=${info.formatHint}>`;
  }
  return clone;
}

function extractSessionCookie(res: Response): string | null {
  const getSetCookie = (res.headers as any).getSetCookie?.();
  const cookiesList: string[] = Array.isArray(getSetCookie)
    ? getSetCookie
    : res.headers.get("set-cookie")
    ? [res.headers.get("set-cookie") as string]
    : [];

  for (const cookieStr of cookiesList) {
    const match = cookieStr.match(/session_token=([^;]+)/);
    if (match) {
      return `session_token=${match[1]}`;
    }
  }
  return null;
}

async function main() {
  console.log("=================================================================");
  console.log(`Testing Live Call API at ${BASE_URL}/api/practice/live-call`);
  console.log("=================================================================");

  // 0. Sanity check: unauthenticated call returns 401
  const unauthRes = await fetch(`${BASE_URL}/api/practice/live-call`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ scenarioId: "traditional_retail", action: "pickup" }),
  });
  const unauthBody = await unauthRes.json().catch(() => ({}));
  console.log("Unauthenticated response:", unauthRes.status, JSON.stringify(unauthBody));
  record(
    "0. Unauthenticated Guard",
    unauthRes.status === 401,
    unauthRes.status,
    `Expected 401, got ${unauthRes.status}`
  );

  // 1. Candidate Authentication
  console.log("\n--- Step 1: Candidate Authentication (candidate@acme.com) ---");
  const loginRes = await fetch(`${BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "candidate@acme.com",
      password: "Password@12345",
      companySlug: "acme",
    }),
  });
  const loginBody = await loginRes.json().catch(() => ({}));
  const sessionCookie = extractSessionCookie(loginRes);
  console.log("Login Response:", loginRes.status, JSON.stringify(loginBody, null, 2));
  console.log("Session Cookie Acquired:", sessionCookie ? "YES (session_token=...)" : "NO");

  if (!loginRes.ok || !sessionCookie) {
    record(
      "1. Candidate Authentication",
      false,
      loginRes.status,
      `Login failed or session_token cookie missing`
    );
    process.exit(1);
  }
  record(
    "1. Candidate Authentication",
    loginRes.status === 200 && Boolean(sessionCookie) && loginBody?.user?.email === "candidate@acme.com",
    loginRes.status,
    `Authenticated ${loginBody?.user?.email} (DB role: ${loginBody?.user?.role})`
  );

  const authHeaders = {
    "Content-Type": "application/json",
    Cookie: sessionCookie,
  };

  // 2. Ramesh Patel Pickup
  console.log("\n--- Step 2: Ramesh Patel Pickup (traditional_retail) ---");
  const rameshPickupRes = await fetch(`${BASE_URL}/api/practice/live-call`, {
    method: "POST",
    headers: authHeaders,
    body: JSON.stringify({ scenarioId: "traditional_retail", action: "pickup" }),
  });
  const rameshPickupData = await rameshPickupRes.json().catch(() => ({}));
  const rameshPickupAudio = validateBase64Audio(rameshPickupData.audioBase64);
  console.log("Ramesh Pickup Response:", rameshPickupRes.status, JSON.stringify(sanitizeForLog(rameshPickupData), null, 2));

  const rameshPickupOk =
    rameshPickupRes.status === 200 &&
    rameshPickupData.success === true &&
    typeof rameshPickupData.reply === "string" &&
    rameshPickupData.reply.trim().length > 0 &&
    rameshPickupData.speaker === "Ramesh Patel" &&
    rameshPickupAudio.valid;

  record(
    "2. Ramesh Patel Pickup",
    rameshPickupOk,
    rameshPickupRes.status,
    `speaker="${rameshPickupData.speaker}", reply="${rameshPickupData.reply}", audio=${rameshPickupAudio.valid ? `OK (${rameshPickupAudio.byteLength}B ${rameshPickupAudio.formatHint})` : "INVALID"}`
  );

  const pickupGreeting = rameshPickupData.reply || "Hello? Patel Hardware, Ramesh speaking.";

  // 3. Ramesh Patel First Turn Refusal
  console.log("\n--- Step 3: Ramesh Patel First Turn Refusal ---");
  const rameshReplyRes = await fetch(`${BASE_URL}/api/practice/live-call`, {
    method: "POST",
    headers: authHeaders,
    body: JSON.stringify({
      scenarioId: "traditional_retail",
      action: "reply",
      history: [{ speaker: "prospect", text: pickupGreeting }],
      candidateMessage: "Hello Mr. Patel, we do Instagram social media management for local stores.",
    }),
  });
  const rameshReplyData = await rameshReplyRes.json().catch(() => ({}));
  const rameshReplyAudio = validateBase64Audio(rameshReplyData.audioBase64);
  console.log("Ramesh Refusal Response:", rameshReplyRes.status, JSON.stringify(sanitizeForLog(rameshReplyData), null, 2));

  const rameshSkepticismRegex =
    /busy|customer|25\s*years|offline|not interested|waste|nonsense|instagram|don'?t need|no time|phone|word of mouth|neighborhood|walk in|why would|don'?t use|scam|money|hearts|teenagers/i;
  const rameshHasSkepticism =
    typeof rameshReplyData.reply === "string" && rameshSkepticismRegex.test(rameshReplyData.reply);

  record(
    "3. Ramesh Patel First Turn Refusal",
    rameshReplyRes.status === 200 &&
      rameshReplyData.success === true &&
      rameshReplyData.speaker === "Ramesh Patel" &&
      rameshHasSkepticism &&
      rameshReplyAudio.valid,
    rameshReplyRes.status,
    `skepticismMatch=${rameshHasSkepticism}, audio=${rameshReplyAudio.valid ? `OK (${rameshReplyAudio.byteLength}B ${rameshReplyAudio.formatHint})` : "INVALID"}`
  );

  // 4. Ananya Sharma (Burned Bakery) Pickup & Refusal
  console.log("\n--- Step 4a: Ananya Sharma Pickup (burned_bakery) ---");
  const ananyaPickupRes = await fetch(`${BASE_URL}/api/practice/live-call`, {
    method: "POST",
    headers: authHeaders,
    body: JSON.stringify({ scenarioId: "burned_bakery", action: "pickup" }),
  });
  const ananyaPickupData = await ananyaPickupRes.json().catch(() => ({}));
  const ananyaPickupAudio = validateBase64Audio(ananyaPickupData.audioBase64);
  console.log("Ananya Pickup Response:", ananyaPickupRes.status, JSON.stringify(sanitizeForLog(ananyaPickupData), null, 2));

  const ananyaPickupOk =
    ananyaPickupRes.status === 200 &&
    ananyaPickupData.success === true &&
    typeof ananyaPickupData.reply === "string" &&
    ananyaPickupData.reply.trim().length > 0 &&
    ananyaPickupData.speaker === "Ananya Sharma" &&
    ananyaPickupAudio.valid;

  record(
    "4a. Ananya Sharma Pickup",
    ananyaPickupOk,
    ananyaPickupRes.status,
    `speaker="${ananyaPickupData.speaker}", reply="${ananyaPickupData.reply}", audio=${ananyaPickupAudio.valid ? `OK (${ananyaPickupAudio.byteLength}B ${ananyaPickupAudio.formatHint})` : "INVALID"}`
  );

  console.log("\n--- Step 4b: Ananya Sharma First Turn Refusal (burned_bakery) ---");
  const ananyaReplyRes = await fetch(`${BASE_URL}/api/practice/live-call`, {
    method: "POST",
    headers: authHeaders,
    body: JSON.stringify({
      scenarioId: "burned_bakery",
      action: "reply",
      history: [{ speaker: "prospect", text: ananyaPickupData.reply || "Hello, Artisan Crust Bakery, Ananya here." }],
      candidateMessage:
        "Hi Ananya, I'm calling from a digital marketing agency. We help bakeries grow on Instagram with social media management.",
    }),
  });
  const ananyaReplyData = await ananyaReplyRes.json().catch(() => ({}));
  const ananyaReplyAudio = validateBase64Audio(ananyaReplyData.audioBase64);
  console.log("Ananya Refusal Response:", ananyaReplyRes.status, JSON.stringify(sanitizeForLog(ananyaReplyData), null, 2));

  const ananyaBurnedRegex =
    /agency|agencies|scam|scammed|20,?000|stock|burned|waste|budget|zero|stop|disappeared|last time|before|money|not interested|another/i;
  const ananyaHasBurnedRefusal =
    typeof ananyaReplyData.reply === "string" && ananyaBurnedRegex.test(ananyaReplyData.reply);

  record(
    "4b. Ananya Sharma First Turn Refusal",
    ananyaReplyRes.status === 200 &&
      ananyaReplyData.success === true &&
      ananyaReplyData.speaker === "Ananya Sharma" &&
      ananyaHasBurnedRefusal &&
      ananyaReplyAudio.valid,
    ananyaReplyRes.status,
    `burnedAgencyMatch=${ananyaHasBurnedRefusal}, audio=${ananyaReplyAudio.valid ? `OK (${ananyaReplyAudio.byteLength}B ${ananyaReplyAudio.formatHint})` : "INVALID"}`
  );

  // 5. Live Call Debrief Scoring
  console.log("\n--- Step 5: Live Call Debrief Scoring ---");
  const sampleHistory = [
    { speaker: "prospect", text: pickupGreeting },
    {
      speaker: "candidate",
      text: "Hello Mr. Patel, I'm calling from GrowthLocal. Congratulations on 25 years of Patel Hardware—we do Instagram social media management for local stores.",
    },
    {
      speaker: "prospect",
      text: rameshReplyData.reply || "Look, I'm busy. We've been here 25 years without Instagram.",
    },
    {
      speaker: "candidate",
      text: "I completely respect your 25-year offline reputation, Mr. Patel. The only reason I called is that new apartment families in your neighborhood search Instagram and Google before walking out. We handle 100% of the setup and product reels—you don't touch a phone.",
    },
    {
      speaker: "prospect",
      text: "Look, I can't pay for promises. How does someone looking at a phone screen actually walk into my shop?",
    },
    {
      speaker: "candidate",
      text: "That's a fair question. With zero upfront payment or risk, can I send a free 2-minute visual mockup of what Patel Hardware's Instagram page would look like, or drop by Thursday at 11 AM for five minutes to show you?",
    },
  ];

  const debriefRes = await fetch(`${BASE_URL}/api/practice/live-call`, {
    method: "POST",
    headers: authHeaders,
    body: JSON.stringify({
      scenarioId: "traditional_retail",
      action: "debrief",
      history: sampleHistory,
    }),
  });
  const debriefData = await debriefRes.json().catch(() => ({}));
  console.log("Debrief Response:", debriefRes.status, JSON.stringify(debriefData, null, 2));

  const d = debriefData?.debrief;
  const debriefOk =
    debriefRes.status === 200 &&
    debriefData?.success === true &&
    d &&
    typeof d.overallScore === "number" &&
    typeof d.verdict === "string" &&
    d.verdict.length > 0 &&
    typeof d.executiveSummary === "string" &&
    d.refusalHandling &&
    typeof d.refusalHandling.score === "number" &&
    Array.isArray(d.refusalHandling.strengths) &&
    typeof d.refusalHandling.critique === "string" &&
    d.valueProposition &&
    typeof d.valueProposition.score === "number" &&
    Array.isArray(d.valueProposition.offeredSolutions) &&
    typeof d.valueProposition.critique === "string" &&
    d.poiseAndConfidence &&
    typeof d.poiseAndConfidence.score === "number" &&
    typeof d.poiseAndConfidence.critique === "string" &&
    d.closingTactics &&
    typeof d.closingTactics.score === "number" &&
    typeof d.closingTactics.critique === "string" &&
    Array.isArray(d.actionableTips) &&
    d.actionableTips.length > 0;

  record(
    "5. Live Call Debrief Scoring",
    Boolean(debriefOk),
    debriefRes.status,
    `overallScore=${d?.overallScore}, verdict="${d?.verdict}", tips=${d?.actionableTips?.length ?? 0}, isMock=${Boolean(debriefData?.isMock)}`
  );

  // Summary
  console.log("\n=================================================================");
  console.log("SUMMARY");
  console.log("=================================================================");
  const passedCount = results.filter((r) => r.passed).length;
  for (const r of results) {
    console.log(`${r.passed ? "✓" : "✗"} ${r.name} [HTTP ${r.statusCode}]: ${r.details}`);
  }
  console.log(`\nTotal: ${passedCount}/${results.length} checks passed.`);

  if (passedCount !== results.length) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("Test script crashed:", err);
  process.exit(1);
});
