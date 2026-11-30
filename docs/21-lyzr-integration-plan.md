# 21 · Plan: Lyzr Agent Studio in NAADI, on as few credits as possible

Status: built (1 December 2026); waiting for the API key and the three agent ids. $100 of hackathon credits on [Lyzr Agent Studio](https://studio.lyzr.ai/). Setup is in section 7.

## 1. What Lyzr Studio gives us

| Studio area | What it is | Useful to NAADI? |
|---|---|---|
| **Agent** (single) | An agent with a model, instructions, tools and features, called over REST: `POST https://agent-prod.studio.lyzr.ai/v3/inference/chat/` with header `x-api-key` and body `{ user_id, agent_id, session_id, message }`; a streaming twin at `/v3/inference/stream/` ([docs](https://docs.lyzr.ai/agent-api/inferences/chat)) | **Yes.** The core of everything below |
| **Knowledge** | RAG knowledge bases attached to an agent | **Yes**, for questions about NAADI's documents only, never for numbers |
| **Safety and Evaluations** | Responsible-AI checks (toxicity, PII, groundedness and similar) and evaluations | **Yes.** Governed AI is a judging point, and it suits NAADI's "the AI only phrases computed facts" rule |
| **Monitoring** | Traces and credit use per call | **Yes**, to measure the real cost of the first ten calls before scaling |
| **Orchestrate** (Managerial, SuperFlow) | Multi-agent and multi-step flows | **Mostly no.** NAADI's seven agents are deterministic tools on purpose; an LLM orchestrator would add cost and remove the guarantee that no number is invented |
| **Voice** | Voice agents for calls and IVR, billed per minute ([pricing](https://docs.lyzr.ai/enterprise/get-started/pricing)) | **Only as a recorded demo**: the most expensive feature per use |
| **Blueprints, App Store, Architect** | Templates and a builder | Only to start the agents faster |

Credits meter model inference, indexing and orchestration. They are deducted by tokens times a per-model rate, and safety checks also consume credits ([credits](https://docs.lyzr.ai/introduction/getting-started/credits)). Lyzr's own pages and third-party listings disagree on exact rates, so the plan measures real cost in Monitoring before scaling anything.

## 2. The rule that keeps NAADI honest and cheap

NAADI's numbers come from its deterministic model in the browser. An LLM may **phrase, translate, explain and answer from facts it is given**. It never computes, and every number it writes is checked against the facts. The existing `checkNumbers` in [`src/lib/agents/facts.ts`](../src/lib/agents/facts.ts) already does this for the Claude narrator.

This also keeps it cheap:
- the inputs are few and repeat
- every answer can be cached by its input
- most answers can be made once, at build time, and committed

## 3. Where Lyzr goes, ranked by value per credit

| # | Integration | Where in the app | Lyzr feature | Credits |
|---|---|---|---|---|
| 1 | **Owner's note in Hindi, Marathi and English** | Agents page and the floor's decision panel: today's narrator, with Lyzr as a provider beside Claude | Agent + Safety (groundedness, PII) | **Very low.** Only 72 possible inputs; pre-bake all once into `public/lyzr/notes.json` and serve those |
| 2 | **Procedures in Hindi and Marathi** | `/repair`: the step text and *Read aloud* in the mistri's language | Agent (translation, strict glossary) | **Very low.** About six procedures; translate once into a committed file; "machine-drafted, needs native review" stays on |
| 3 | **Ask NAADI** | A panel on the case file and `/repair`: "Why BPFO?", "Can I regrease a 2RS bearing?", "What does the hole in Envelope mean?" | Agent + Knowledge base (the rulebook, docs 03, 05, 11, 19 and the procedures) + Safety | **Low.** Around 20 suggested questions pre-answered at build time; free questions go live, cached, capped per day; numbers checked |
| 4 | **Drafts for the outbox** | Agents page: the dealer's WhatsApp and the technician's slot, written in each recipient's language from the run's facts | Agent | **Very low.** One per scenario (about 8), pre-baked |
| 5 | **Repair debrief** | `/repair` on *Close the job*: a short plain-language note of predicted against found, for the owner | Agent | **Low.** One call per closed job, live; template fallback |
| 6 | **Voice: the owner approves by phone** | A recorded demo clip and a "Call the owner" button off by default | Voice agent | **High per minute.** Record one demo and keep the live button behind a flag |
| 7 | **Evaluations as evidence** | `/model`: "the phrasing agent: N notes checked, 0 invented numbers, groundedness X" | Safety and Evaluations | **Low.** Run once over the pre-baked set and publish the result |

Not used: Managerial and SuperFlow orchestration of the seven agents, and RAG for any number.

## 4. How to spend almost nothing

1. **Pre-bake, then serve files.** `scripts/lyzr-prebake.mjs` calls each agent once for every fixed input (notes, translations, drafts, suggested answers). It writes committed JSON and records the agent id, model and date. The demo then runs on zero credits, offline, and the UI says each text was phrased by a Lyzr agent and checked.
2. **Cache by input.** Live calls are keyed by a hash of the facts and the language; a repeat never calls twice (in memory, or Upstash when set).
3. **Small model, short answers.** A small, fast model for phrasing and translation, a low output cap and a temperature near 0. Prompts carry the facts JSON directly, which is cheaper than retrieval. Use a knowledge base only for *Ask NAADI*.
4. **A fresh session per call** (no growing chat memory that is re-sent as tokens), except inside one *Ask NAADI* thread.
5. **A budget guard on the server.** Set a daily call cap (`LYZR_DAILY_CAP`, for example 200). Past it, or on any error, refusal or unchecked number, fall back to the template and say so.
6. **Measure first.** Run ten real calls, read the credit use in Monitoring, then set the cap. Voice runs once, for the recording.

A rough budget, to be replaced by the Monitoring reading:
- the one-off pre-bake: about 72 notes, 12 translation batches, 8 drafts and 20 answers, so on the order of 110 calls
- live use behind the cap

The live demo serves pre-baked files, so judges and visitors cost nothing. Most of the $100 stays in reserve.

## 5. The shape of the code

| Piece | What |
|---|---|
| `src/lib/ai/lyzr.ts` (server only) | `lyzrChat({ agentId, message, sessionId })` over `fetch`: `x-api-key` from `LYZR_API_KEY`, a timeout, one retry, the daily cap |
| `src/lib/ai/provider.ts` | One `phrase(facts, lang)` used by `/api/narrate`, choosing Lyzr, Claude or the template from `AI_PROVIDER`; both providers pass through the same number check |
| `/api/ask` | *Ask NAADI*: pre-baked answer first, then a cached live call to the Knowledge-base agent, then the check |
| `scripts/lyzr-prebake.mjs` | Writes `public/lyzr/{notes,procedures.hi,procedures.mr,drafts,answers}.json` |
| `.env.example` | `LYZR_API_KEY`, `LYZR_AGENT_NOTE`, `LYZR_AGENT_TRANSLATE`, `LYZR_AGENT_ASK`, `LYZR_DAILY_CAP`, `AI_PROVIDER` |
| `/api/health` | Reports whether Lyzr is configured and today's calls against the cap; never the key |

The key stays on the server and never reaches the browser or the repository.

## 6. Agents to create in the Studio (by hand, once)

1. **NAADI Note Writer**: instructions as in the narrator's system prompt (copy every number exactly; no new facts; two or three sentences); small model; Safety on (PII, toxicity, groundedness).
2. **NAADI Translator**: English to Hindi or Marathi for shop-floor instructions; keeps part numbers, units and rupee figures unchanged; a glossary of terms to keep (BPFO, 6205-2RS, V-belt).
3. **Ask NAADI**: a Knowledge base built from the rulebook, docs 03, 05, 11, 19 and the procedures; instructed to answer only from the knowledge base and the facts given, and to say "NAADI's documents don't cover that" otherwise.

Copy each agent's id into `.env.local` with the API key.

## 7. Built, and how to switch it on

**What runs today, with no key:**
- the template note
- Ask NAADI answering from the most relevant passage of NAADI's own documents
- the repair steps in English, with a note that a translator would show them in Hindi or Marathi

**Every AI feature, with the order it tries things in:**

| Feature | Where | First | Then | Then | Last |
|---|---|---|---|---|---|
| Owner's note | Agents page | the saved Lyzr phrasing for these switches (`src/data/lyzr/notes.json`), no call | *Phrase live*: the Lyzr Note Writer | Claude | the template |
| Ask NAADI | the *Ask NAADI* button on the case file and `/repair` | a saved answer to a suggested question (`answers.json`) | this server's cache | the Lyzr Ask agent, with the 4 most relevant passages and the machine's facts | the best passage, said plainly |
| Steps in हिं / मरा | `/repair` with the header's language switch | saved translations (`procedures.json`) | this browser's copies | the Lyzr Translator for exactly the strings on screen | English, with a note |

**What every model answer must pass:**
- **The number check.** A number not in its facts or context sends it back to the fallback, and the UI says why.
- **Only NAADI's own text in.** `/api/translate` accepts only NAADI's procedure strings, and `/api/narrate` accepts only the four switches. `/api/ask` takes a question of at most 300 characters and answers only from retrieved passages.
- **The daily cap.** `LYZR_DAILY_CAP`, 200 by default; `/api/health` reports today's calls against it.

**To switch it on:**

1. In Lyzr Studio, create three agents with a small model and Safety on:
   - **NAADI Note Writer**: instructions from `NOTE_RULES`
   - **NAADI Translator**: instructions from `TRANSLATE_RULES`
   - **Ask NAADI**: instructions from `ASK_RULES`

   All three are in [`src/lib/ai/prompts.ts`](../src/lib/ai/prompts.ts). No knowledge base is needed: NAADI sends the right passages with each question, which costs fewer tokens.
2. Put `LYZR_API_KEY`, `LYZR_AGENT_NOTE`, `LYZR_AGENT_TRANSLATE` and `LYZR_AGENT_ASK` in `.env.local` (and in Vercel's environment for the deployed site).
3. Measure: run `npm run lyzr:prebake -- --limit 10`, then read the credit use in Studio's Monitoring.
4. Generate the rest: run `npm run lyzr:prebake`. A dry run counts **114 calls**: 72 notes, 12 translation batches and 30 suggested answers. Commit `src/data/lyzr/`.

From then on the demo shows the Lyzr texts with no calls at all. Live calls happen only for new questions, *Phrase live*, and steps not yet translated.
