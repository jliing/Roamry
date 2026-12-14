# Day planning and local explanations

Reviewed 14 December 2026 for the public app. Keep scheduling deterministic and explanations optional. This is a feasibility review. No model or solver was installed or benchmarked.

## Scheduling

For 1–7 days with at most three assigned visits per day, the browser can compare all six orders of a full day. Check the destination's local date, supported opening windows, suggested dwell, meals, rest and any return to the starting point. Keep infeasible visits visible for review. This optimizes within the chosen day. It offers no guarantee of the best allocation across days.

Use the [operator's Valhalla matrix](../../preview/README.md#hotel-returns-and-travel-time-ordering) for directed road times. With one common anchor and three visits there are 16 cells. The return reuses the anchor. A one-way street can make the reverse trip longer. Keep matrix estimates separate from calculated route legs and suggested activity durations. On GitHub Pages, use proximity for ordering and label missing travel times and uncertain opening-window fits. Never generate a matrix by repeatedly calling a public routing service. [Provider terms and coverage](routing-operations.md)

[OR-Tools](https://github.com/google/or-tools) ([Apache-2.0](https://github.com/google/or-tools/blob/stable/LICENSE)) becomes useful when visits compete for slots across days. In a [time-window routing model](https://developers.google.com/optimization/routing/vrptw), represent each day as a vehicle with its own start and end. Add dwell to directed travel costs for the time dimension, allow waiting, reserve breaks and penalize skipped optional visits. Report infeasible required stops explicitly. The solver still needs validated input. Test it separately on existing operator hardware with a pinned version, bounded search, reproducible inputs and a timeout. Compare feasible visits, travel time and memory against the browser baseline before adding a service.

## Explanation options

| Option                                                                                                                  | Deployment and trade-offs                                                                                                                                                                                                                                                                                                       |
| ----------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Browser LanguageModel](https://developer.chrome.com/docs/ai/prompt-api)                                                | Prefer an already available on-device model for an optional choice among approved explanation styles. Browser, language, device and model availability vary. Use the default text if a download would be required. Roamry distributes no browser model weights.                                                                 |
| [Ollama](https://github.com/ollama/ollama) ([MIT runtime](https://github.com/ollama/ollama/blob/main/LICENSE))          | A self-hosted runtime with [structured outputs](https://docs.ollama.com/capabilities/structured-outputs). A future operator pilot would require a private service, local-only inference, authentication, concurrency limits and timeouts. Keep the inference port off the public network. GitHub Pages cannot run this service. |
| [Qwen3-4B](https://huggingface.co/Qwen/Qwen3-4B) ([Apache-2.0](https://huggingface.co/Qwen/Qwen3-4B/blob/main/LICENSE)) | Candidate for multilingual testing. Use non-thinking mode for a short style choice. Four billion parameters at four bits each require roughly 2 GB for raw weights alone. Runtime, quantization metadata, context and concurrent requests require more memory.                                                                  |
| [SmolLM2-1.7B-Instruct](https://huggingface.co/HuggingFaceTB/SmolLM2-1.7B-Instruct) (Apache-2.0 per model card)         | Smaller comparison candidate, roughly 0.85 GB at four bits per parameter before overhead. Its English focus makes Chinese and Bahasa Melayu quality a release risk. Test each locale separately.                                                                                                                                |

Keep the static release independent of Ollama and downloaded weights. Check the license, revision, digest and notices of any actual quantized artifact before redistribution. Self-hosting consumes disk, memory, electricity and operator time even without a per-request charge.

## Privacy and acceptance

Only accept an allowlisted style identifier. Render reviewed, localized wording from the deterministic result. Never display raw model output or use it to select places, change constraints, or supply route, hours, prices, weather or transport facts. Keep addresses, precise coordinates, dietary notes, companion details and budgets out of model prompts and logs.

1. Replay identical source records, dates and matrix with AI absent, disabled, timed out and returning malformed or injected output. Compare stop IDs, order, times, omissions, price labels and sources. Only the wording may differ.
2. Test asymmetric times, a closed required visit, unknown hours and a missing matrix cell. Check that editing or regenerating one day leaves other days intact.
3. Before any model pilot, measure cold and warm latency, peak memory and rejection rates for all three languages. Reject a pilot that changes facts or requires a cloud fallback.
