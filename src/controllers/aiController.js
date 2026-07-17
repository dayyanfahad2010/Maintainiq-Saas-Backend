import Groq from "groq-sdk";
import successRes from "../responseHandler/successResponse.js";
import { Asset } from "../models/Asset.js";
import { Issue } from "../models/Issue.js";
import { Maintenance } from "../models/Maintenance.js";

let groq = null;
const getGroqClient = () => {
  if (!process.env.GROQ_API_KEY) return null;
  if (!groq) groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
  return groq;
};

export const issueTriage = async (req, res, next) => {
  try {
    const {
      assetName,
      category,
      location,
      condition,
      complaint,
    } = req.body;

    if (!complaint) {
      return res.status(400).json({
        success: false,
        message: "Complaint is required.",
      });
    }

    const groq = getGroqClient();
    if (!groq) {
      return res.status(503).json({
        success: false,
        message: "AI triage is temporarily unavailable. Please fill in the details manually.",
      });
    }

    const completion = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      temperature: 0.2,
      response_format: {
        type: "json_object",
      },
      messages: [
        {
          role: "system",
          content: `
You are an expert maintenance engineer.

Analyze the complaint and return ONLY valid JSON.

JSON Format:

{
  "title": "",
  "category": "",
  "priority": "Low | Medium | High | Critical",
  "possibleCauses": [],
  "initialChecks": []
}

Rules:
- Return JSON only.
- Do not include markdown.
- Do not explain anything.
- Keep causes and checks concise.
`,
        },
        {
          role: "user",
          content: `
Asset Name: ${assetName || "Unknown"}

Category: ${category || "Unknown"}

Location: ${location || "Unknown"}

Condition: ${condition || "Unknown"}

Complaint:
${complaint}
`,
        },
      ],
    });

    const result = JSON.parse(
      completion.choices[0].message.content
    );

    successRes(
      res,
      "AI issue triage generated successfully.",
      result
    );
  } catch (error) {
    next(error);
  }
};

export const maintenanceSummary = async (req, res, next) => {
  try {
    const {
      assetName,
      technician,
      inspectionNotes,
      workPerformed,
      parts,
    } = req.body;

    if (!inspectionNotes || !workPerformed) {
      return res.status(400).json({
        success: false,
        message:
          "Inspection notes and work performed are required.",
      });
    }

    const groq = getGroqClient();
    if (!groq) {
      return res.status(503).json({
        success: false,
        message: "AI summary is temporarily unavailable. You can save the record without it.",
      });
    }

    const completion = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      temperature: 0.2,
      messages: [
        {
          role: "system",
          content: `
You are an expert maintenance engineer.

Generate a short professional maintenance report.

Include:

• Problem Summary
• Inspection Findings
• Work Performed
• Parts Replaced
• Final Recommendation

Return plain text only.
`,
        },
        {
          role: "user",
          content: `
Asset:
${assetName || "Unknown"}

Technician:
${technician || "Unknown"}

Inspection Notes:
${inspectionNotes}

Work Performed:
${workPerformed}

Parts:
${parts || "None"}
`,
        },
      ],
    });

    successRes(
      res,
      "Maintenance summary generated successfully.",
      {
        summary: completion.choices[0].message.content,
      }
    );
  } catch (error) {
    next(error);
  }
};
// GET /api/ai/asset-health/:assetId
// Analyzes an asset's full issue + maintenance history and returns a
// predictive maintenance verdict: health score, failure probability,
// remaining useful life estimate, recurring-pattern detection, and a plain
// recommendation (e.g. "repair vs replace").
export const assetHealthAnalysis = async (req, res, next) => {
  try {
    const { assetId } = req.params;

    const asset = await Asset.findOne({ _id: assetId, organization: req.user.organization });
    if (!asset) {
      return res.status(404).json({
        success: false,
        message: "Asset not found.",
      });
    }

    const issues = await Issue.find({ asset: assetId }).sort({ createdAt: -1 }).limit(50);
    const maintenanceRecords = await Maintenance.find({ asset: assetId })
      .sort({ completedAt: -1 })
      .limit(50);

    // Not enough data yet — don't waste an AI call, just say so plainly.
    if (issues.length === 0) {
      return successRes(res, "Not enough history for a health analysis yet.", {
        healthScore: 100,
        failureProbability: "Low",
        remainingUsefulLife: "Unknown — no issue history yet.",
        recurringPattern: null,
        recommendation:
          "This asset has no reported issues yet. Health analysis will improve as history builds up.",
        basedOn: { issueCount: 0, maintenanceCount: 0 },
      });
    }

    const totalCost = maintenanceRecords.reduce((sum, m) => sum + (m.cost || 0), 0);
    const first = issues[issues.length - 1]?.createdAt;
    const last = issues[0]?.createdAt;
    const spanDays = first ? Math.max(1, Math.round((new Date(last) - new Date(first)) / 86400000)) : null;

    const issueSummaryLines = issues
      .slice(0, 15)
      .map(
        (i, idx) =>
          `${idx + 1}. [${i.createdAt.toISOString().slice(0, 10)}] ${i.category} — ${i.title} (priority: ${i.priority}, status: ${i.status})`
      )
      .join("\n");

    const groq = getGroqClient();
    if (!groq) {
      return res.status(503).json({
        success: false,
        message: "AI health analysis is temporarily unavailable right now.",
      });
    }

    const completion = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      temperature: 0.2,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: `
You are a predictive maintenance engineer.

Analyze an asset's issue and maintenance history and return ONLY valid JSON:

{
  "healthScore": 0-100 (integer, 100 = perfect health),
  "failureProbability": "Low | Medium | High | Critical",
  "remainingUsefulLife": "a short plain-language estimate, e.g. '3-6 months' or '1-2 years'",
  "recurringPattern": "a short description of any repeating failure pattern, or null if none",
  "recommendation": "one or two sentences of plain advice, e.g. whether continued repair or replacement is more cost-effective. Be direct and practical, like an experienced technician would be.",
  "confidence": "Low | Medium | High"
}

Rules:
- Base the analysis on frequency of issues, recurring categories, total repair cost, and time span.
- Return JSON only, no markdown, no explanation outside the JSON.
- Do not recommend unsafe actions; if the asset appears unsafe, say so in the recommendation.
`,
        },
        {
          role: "user",
          content: `
Asset: ${asset.name} (${asset.category})
Current condition: ${asset.condition}
Current status: ${asset.status}
Location: ${asset.location}

Issue count: ${issues.length}
Time span of issues: ${spanDays ? `${spanDays} days` : "Unknown"}
Total maintenance cost so far: ${totalCost}

Recent issues:
${issueSummaryLines}
`,
        },
      ],
    });

    const result = JSON.parse(completion.choices[0].message.content);

    successRes(res, "AI health analysis generated successfully.", {
      ...result,
      basedOn: { issueCount: issues.length, maintenanceCount: maintenanceRecords.length, totalCost },
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/ai/asset-chat/:assetId
// A focused AI assistant scoped to one asset — grounded in its actual
// details, recent issues, and maintenance history, not a generic chatbot.
export const assetChat = async (req, res, next) => {
  try {
    const { assetId } = req.params;
    const { message, history = [] } = req.body;

    if (!message) {
      return res.status(400).json({
        success: false,
        message: "A message is required.",
      });
    }

    const asset = await Asset.findOne({ _id: assetId, organization: req.user.organization });
    if (!asset) {
      return res.status(404).json({
        success: false,
        message: "Asset not found.",
      });
    }

    const groq = getGroqClient();
    if (!groq) {
      return res.status(503).json({
        success: false,
        message: "The asset assistant is temporarily unavailable.",
      });
    }

    const issues = await Issue.find({ asset: assetId }).sort({ createdAt: -1 }).limit(10);
    const maintenanceRecords = await Maintenance.find({ asset: assetId })
      .sort({ completedAt: -1 })
      .limit(10);

    const issueLines = issues
      .map(
        (i) =>
          `- [${i.createdAt.toISOString().slice(0, 10)}] ${i.title} (${i.category}, priority ${i.priority}, status ${i.status})`
      )
      .join("\n") || "No issues reported yet.";

    const maintenanceLines = maintenanceRecords
      .map(
        (m) =>
          `- [${(m.completedAt || m.createdAt).toISOString().slice(0, 10)}] ${m.workPerformed} (cost: ${m.cost || 0}, condition after: ${m.finalCondition || "Unknown"})`
      )
      .join("\n") || "No maintenance records yet.";

    // Keep only the last few turns to bound the prompt size.
    const trimmedHistory = Array.isArray(history) ? history.slice(-8) : [];

    const completion = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      temperature: 0.3,
      messages: [
        {
          role: "system",
          content: `
You are MaintainIQ's asset assistant. You only answer questions about THIS specific asset, using the context below. You are talking to a facility staff member (admin or technician), not the public.

Asset: ${asset.name} (${asset.assetCode})
Category: ${asset.category}
Location: ${asset.location}
Condition: ${asset.condition}
Status: ${asset.status}
Last service: ${asset.lastServiceDate ? asset.lastServiceDate.toISOString().slice(0, 10) : "Unknown"}
Next service due: ${asset.nextServiceDate ? asset.nextServiceDate.toISOString().slice(0, 10) : "Unknown"}

Recent issues:
${issueLines}

Recent maintenance:
${maintenanceLines}

Rules:
- Be concise and practical, like an experienced maintenance engineer.
- Only use the context above and general maintenance knowledge — don't invent specific facts not in the context.
- If asked something unrelated to this asset or facility maintenance, politely redirect.
- Never give unsafe instructions for electrical, mechanical, fire, or industrial hazards — recommend a qualified technician for anything safety-critical.
- Keep responses to a few sentences unless a list is clearly more useful.
`,
        },
        ...trimmedHistory.map((h) => ({
          role: h.role === "assistant" ? "assistant" : "user",
          content: String(h.content || "").slice(0, 2000),
        })),
        { role: "user", content: message },
      ],
    });

    successRes(res, "Response generated successfully.", {
      reply: completion.choices[0].message.content,
    });
  } catch (error) {
    next(error);
  }
};
