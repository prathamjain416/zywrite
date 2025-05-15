import { openai } from "@ai-sdk/openai"
import { generateText } from "ai"
import { NextResponse } from "next/server"

export async function POST(request: Request) {
  try {
    const { content } = await request.json()

    if (!content || typeof content !== "string") {
      return NextResponse.json({ error: "Content is required and must be a string" }, { status: 400 })
    }

    // Strip HTML tags for the AI analysis
    const plainText = content.replace(/<[^>]*>/g, "")

    // Skip if text is too short
    if (plainText.trim().length < 10) {
      return NextResponse.json({ enhancements: [] })
    }

    const prompt = `
      Analyze the following text and provide suggestions to improve it. Focus on grammar, clarity, conciseness, and tone.
      For each suggestion, include:
      1. The type of suggestion (grammar, clarity, conciseness, or tone)
      2. The original text
      3. The suggested improvement
      4. A brief explanation of why this change improves the text

      Text to analyze:
      ${plainText}

      Format your response as a JSON array of objects with the following structure:
      [
        {
          "type": "grammar|clarity|conciseness|tone",
          "original": "original text",
          "suggestion": "improved text",
          "explanation": "explanation of the improvement"
        }
      ]

      Only include meaningful suggestions that significantly improve the text. If the text is already well-written in some aspects, focus on other areas for improvement. Limit to a maximum of 10 suggestions.
      Return ONLY the JSON array, nothing else.
    `

    const { text } = await generateText({
      model: openai("gpt-4o"),
      prompt,
      temperature: 0.3,
      maxTokens: 2000,
    })

    // Parse the response
    try {
      const parsedResponse = JSON.parse(text.trim())

      if (Array.isArray(parsedResponse)) {
        return NextResponse.json({ enhancements: parsedResponse })
      }

      return NextResponse.json({ enhancements: [] })
    } catch (parseError) {
      console.error("Error parsing AI response:", parseError)
      return NextResponse.json({ enhancements: [] })
    }
  } catch (error) {
    console.error("Error in AI enhance route:", error)
    return NextResponse.json({ error: "Failed to enhance text" }, { status: 500 })
  }
}
