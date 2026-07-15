export default class Anthropic {
  private apiKey: string;

  constructor(opts: { apiKey: string; dangerouslyAllowBrowser?: boolean }) {
    this.apiKey = opts.apiKey;
  }

  get messages() {
    return {
      create: async (params: {
        model: string;
        max_tokens: number;
        messages: Array<{ role: string; content: string }>;
      }) => {
        const isGemini = this.apiKey.startsWith("AIzaSy") || this.apiKey.startsWith("AQ.");

        if (isGemini) {
          const geminiModels = [
            "gemini-3.5-flash",
            "gemini-3.1-flash-lite",
            "gemini-3.1-pro-preview",
            "gemini-2.0-flash-lite",
            "gemini-2.5-flash-lite",
          ];

          const systemMessage = params.messages.find((m) => m.role === "system");
          const rawContents = params.messages
            .filter((m) => m.role !== "system")
            .map((m) => ({
              role: m.role === "assistant" ? "model" : "user",
              parts: [{ text: m.content }],
            }));

          // Merge consecutive messages with the same role to prevent Gemini API error
          const contents: Array<{ role: string; parts: Array<{ text: string }> }> = [];
          for (const msg of rawContents) {
            if (contents.length > 0 && contents[contents.length - 1].role === msg.role) {
              contents[contents.length - 1].parts[0].text += "\n\n" + msg.parts[0].text;
            } else {
              contents.push(msg);
            }
          }

          let lastError: Error | null = null;

          for (const model of geminiModels) {
            try {
              const response = await fetch(
                `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${this.apiKey}`,
                {
                  method: "POST",
                  headers: {
                    "Content-Type": "application/json",
                  },
                  body: JSON.stringify({
                    contents,
                    ...(systemMessage ? {
                      systemInstruction: {
                        parts: [{ text: systemMessage.content }],
                      },
                    } : {}),
                    generationConfig: {
                      maxOutputTokens: params.max_tokens,
                    },
                  }),
                }
              );

              if (!response.ok) {
                const errorText = await response.text();
                throw new Error(`Status ${response.status}: ${errorText}`);
              }

              const data = await response.json();

              if (data.error) {
                throw new Error(`Gemini API error: ${JSON.stringify(data.error)}`);
              }

              const text = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";

              return {
                id: `msg_gemini_${Math.random().toString(36).substring(7)}`,
                type: "message",
                role: "assistant",
                model,
                content: [
                  {
                    type: "text",
                    text,
                  },
                ],
                stop_reason: "end_turn",
                stop_sequence: null,
                usage: {
                  input_tokens: data.usageMetadata?.promptTokenCount ?? 0,
                  output_tokens: data.usageMetadata?.candidatesTokenCount ?? 0,
                },
              };
            } catch (err) {
              console.warn(`[Gemini Client] Model ${model} failed, trying next fallback...`, err);
              lastError = err as Error;
            }
          }

          throw new Error(`All Gemini models failed. Last error: ${lastError?.message}`);
        }

        // OpenRouter Logic
        const mappedModel = params.model === "claude-opus-4-5" ? "anthropic/claude-3.5-sonnet" : params.model;
        const models = [
          mappedModel,
          "meta-llama/llama-3.3-70b-instruct:free",
          "google/gemma-4-31b-it:free",
          "meta-llama/llama-3.2-3b-instruct:free",
          "qwen/qwen3-coder:free",
        ];

        let lastError: Error | null = null;

        for (const model of models) {
          try {
            const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
              method: "POST",
              headers: {
                "Authorization": `Bearer ${this.apiKey}`,
                "Content-Type": "application/json",
                "HTTP-Referer": "https://github.com/harshitduttshukla/Job-Outreach-Agent",
                "X-Title": "Job Outreach Agent",
              },
              body: JSON.stringify({
                model,
                messages: params.messages.map((m) => ({
                  role: m.role,
                  content: m.content,
                })),
                max_tokens: params.max_tokens,
              }),
            });

            if (!response.ok) {
              const errorText = await response.text();
              throw new Error(`Status ${response.status}: ${errorText}`);
            }

            const data = await response.json();
            
            // Check if OpenRouter returned an error inside the JSON response (e.g. 429 inside metadata)
            if (data.error) {
              throw new Error(`API response error: ${JSON.stringify(data.error)}`);
            }

            const text = data.choices?.[0]?.message?.content ?? "";

            return {
              id: data.id || `msg_or_${Math.random().toString(36).substring(7)}`,
              type: "message",
              role: "assistant",
              model,
              content: [
                {
                  type: "text",
                  text,
                },
              ],
              stop_reason: "end_turn",
              stop_sequence: null,
              usage: {
                input_tokens: data.usage?.prompt_tokens ?? 0,
                output_tokens: data.usage?.completion_tokens ?? 0,
              },
            };
          } catch (err) {
            console.warn(`[OpenRouter Client] Model ${model} failed, trying next fallback...`, err);
            lastError = err as Error;
          }
        }

        throw new Error(`All free OpenRouter models failed. Last error: ${lastError?.message}`);
      },
    };
  }
}
