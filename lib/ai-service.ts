export interface Enhancement {
  type: "grammar" | "clarity" | "conciseness" | "tone"
  original: string
  suggestion: string
  explanation: string
}

export interface EnhanceTextResponse {
  enhancements: Enhancement[]
}

export async function enhanceText(content: string): Promise<EnhanceTextResponse> {
  try {
    // Skip if text is too short
    if (content.trim().length < 10) {
      return { enhancements: [] }
    }

    const response = await fetch("/api/ai/enhance", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ content }),
    })

    if (!response.ok) {
      throw new Error(`API error: ${response.status}`)
    }

    const data = await response.json()
    return data
  } catch (error) {
    console.error("Error in enhanceText:", error)
    throw new Error("Failed to enhance text")
  }
}

// Helper function to strip HTML tags
function stripHtml(html: string): string {
  const tempDiv = document.createElement("div")
  tempDiv.innerHTML = html
  return tempDiv.textContent || tempDiv.innerText || ""
}
