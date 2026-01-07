const { openaiClient } = require("../config/clients");

/**
 * Analyze images for red flags using OpenAI Vision API
 * @param {Array} imageContents - Array of image content objects
 * @returns {Promise<Object>} - Red flags analysis result
 */
const analyzeRedFlags = async (imageContents) => {
  if (!openaiClient) {
    throw new Error("OpenAI API key not configured");
  }

  const systemPrompt = `You are an expert psychologist specializing in relationship analysis and red flag detection. Analyze the images provided and identify psychological red flags, manipulation patterns, and concerning behaviors.

IMPORTANT: First check if the image contains any chat conversations or text messages. If the image does NOT contain any chat conversations, text messages, or conversation-like content, return a special response indicating no conversation was found.

Return your analysis as a JSON object with this exact structure:
{
  "hasConversation": <boolean>, // true if image contains chat conversations, false otherwise
  "totalFlags": <number>, // 0 if no conversation found
  "severity": "<Low|Medium|High>", // "Low" if no conversation found
  "flags": [
    {
      "id": <number>,
      "type": "<category like Manipulation, Control, Emotional Abuse, Red Flag, Warning>",
      "title": "<short descriptive title>",
      "description": "<detailed description of the red flag>",
      "examples": ["<quote 1>", "<quote 2>", "<quote 3>"],
      "psychology": "<psychological explanation of why this is concerning>"
    }
  ]
}

If hasConversation is false, set totalFlags to 0, severity to "Low", and flags to an empty array [].

Be thorough but accurate. Only flag genuine concerns. Include direct quotes from the conversation as examples when possible.`;

  const userPrompt = `Analyze these images for chat conversations and psychological red flags. 

FIRST: Determine if the image contains any chat conversations, text messages, or conversation-like content (like messaging apps, social media chats, etc.). If NO conversation is detected, set "hasConversation" to false.

If conversations ARE found, analyze them for patterns of manipulation, control, emotional abuse, gaslighting, love bombing, inconsistent behavior, boundary violations, and other concerning relationship dynamics.

Return the analysis in the specified JSON format.`;

  const messages = [
    {
      role: "system",
      content: systemPrompt,
    },
    {
      role: "user",
      content: [
        { type: "text", text: userPrompt },
        ...imageContents,
      ],
    },
  ];

  const completion = await openaiClient.chat.completions.create({
    model: "gpt-4o", // or "gpt-4-vision-preview" if gpt-4o is not available
    messages: messages,
    max_tokens: 2000,
    response_format: { type: "json_object" },
  });

  const analysisText = completion.choices[0].message.content;
  let redFlags;

  try {
    redFlags = JSON.parse(analysisText);
  } catch (parseError) {
    console.error("[OpenAI] Failed to parse response:", parseError);
    // Try to extract JSON from the response if it's wrapped in markdown
    const jsonMatch = analysisText.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      redFlags = JSON.parse(jsonMatch[0]);
    } else {
      throw new Error("Failed to parse analysis response");
    }
  }

  // Validate response structure
  if (!redFlags.flags || !Array.isArray(redFlags.flags)) {
    throw new Error("Invalid response structure from OpenAI");
  }

  // Ensure hasConversation field exists (default to true for backward compatibility)
  if (redFlags.hasConversation === undefined) {
    redFlags.hasConversation = true; // Assume conversation exists if not specified
  }

  return redFlags;
};

module.exports = {
  analyzeRedFlags,
};

