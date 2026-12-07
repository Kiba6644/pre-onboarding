import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";

/**
 * High-fidelity neural voice generation using Microsoft Edge neural TTS.
 * Generates natural, human-sounding speech with zero robotic artifacts.
 */
export async function generateSpeechBase64(
  text: string,
  voiceType: "male_indian" | "female_indian" | "male_neutral" | "female_neutral" = "male_indian"
): Promise<string | null> {
  if (!text || !text.trim()) return null;

  try {
    const tts = new MsEdgeTTS();
    
    // Choose voice based on persona
    let voiceName = "en-IN-PrabhatNeural"; // Natural Indian male (ideal for Ramesh Patel)
    if (voiceType === "female_indian") {
      voiceName = "en-IN-NeerjaNeural"; // Natural Indian female (ideal for Ananya Sharma)
    } else if (voiceType === "male_neutral") {
      voiceName = "en-US-GuyNeural";
    } else if (voiceType === "female_neutral") {
      voiceName = "en-US-JennyNeural";
    }

    await tts.setMetadata(voiceName, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    const { audioStream } = await tts.toStream(text.trim());

    return await new Promise<string | null>((resolve) => {
      const timeout = setTimeout(() => {
        console.warn("[TTS] Stream timed out after 8000ms");
        resolve(null);
      }, 8000);

      const chunks: Buffer[] = [];
      audioStream.on("data", (chunk: Buffer) => chunks.push(chunk));
      audioStream.on("end", () => {
        clearTimeout(timeout);
        const fullBuffer = Buffer.concat(chunks);
        resolve(fullBuffer.toString("base64"));
      });
      audioStream.on("error", (err) => {
        clearTimeout(timeout);
        console.error("TTS stream error:", err);
        resolve(null);
      });
    });
  } catch (error) {
    console.error("Error in generateSpeechBase64:", error);
    return null;
  }
}
