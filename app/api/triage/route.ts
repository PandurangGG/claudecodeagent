import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const tools: Anthropic.Tool[] = [
  {
    name: "assess_vitals",
    description:
      "Assess a patient's vital signs and return a severity score (1-10) based on how critical they are.",
    input_schema: {
      type: "object",
      properties: {
        patient_id: { type: "string", description: "Patient identifier" },
        blood_pressure: {
          type: "string",
          description: "Blood pressure reading e.g. 120/80",
        },
        heart_rate: { type: "number", description: "Heart rate in bpm" },
        oxygen_saturation: {
          type: "number",
          description: "SpO2 percentage (0-100)",
        },
        temperature: {
          type: "number",
          description: "Body temperature in Celsius",
        },
        pain_level: {
          type: "number",
          description: "Self-reported pain level 0-10",
        },
      },
      required: [
        "patient_id",
        "blood_pressure",
        "heart_rate",
        "oxygen_saturation",
        "temperature",
        "pain_level",
      ],
    },
  },
  {
    name: "evaluate_condition",
    description:
      "Evaluate a patient's medical condition and comorbidities to determine surgical urgency.",
    input_schema: {
      type: "object",
      properties: {
        patient_id: { type: "string" },
        diagnosis: {
          type: "string",
          description: "Primary diagnosis requiring operation",
        },
        comorbidities: {
          type: "array",
          items: { type: "string" },
          description: "List of comorbid conditions",
        },
        waiting_days: {
          type: "number",
          description: "Number of days patient has been waiting",
        },
        age: { type: "number", description: "Patient age in years" },
      },
      required: [
        "patient_id",
        "diagnosis",
        "comorbidities",
        "waiting_days",
        "age",
      ],
    },
  },
  {
    name: "calculate_priority_score",
    description:
      "Calculate the final priority score for a patient combining vitals severity, condition urgency, and wait time.",
    input_schema: {
      type: "object",
      properties: {
        patient_id: { type: "string" },
        vitals_severity: {
          type: "number",
          description: "Score from assess_vitals (1-10)",
        },
        condition_urgency: {
          type: "number",
          description: "Urgency score from evaluate_condition (1-10)",
        },
        wait_penalty: {
          type: "number",
          description: "Additional score for long wait times (0-3)",
        },
      },
      required: [
        "patient_id",
        "vitals_severity",
        "condition_urgency",
        "wait_penalty",
      ],
    },
  },
];

function runTool(
  toolName: string,
  toolInput: Record<string, unknown>
): unknown {
  if (toolName === "assess_vitals") {
    const { heart_rate, oxygen_saturation, temperature, pain_level } =
      toolInput as {
        patient_id: string;
        blood_pressure: string;
        heart_rate: number;
        oxygen_saturation: number;
        temperature: number;
        pain_level: number;
      };

    let severity = 1;
    if (oxygen_saturation < 90) severity += 4;
    else if (oxygen_saturation < 95) severity += 2;
    if (heart_rate > 120 || heart_rate < 50) severity += 2;
    else if (heart_rate > 100 || heart_rate < 60) severity += 1;
    if (temperature > 39 || temperature < 35) severity += 2;
    else if (temperature > 38) severity += 1;
    severity += Math.round(pain_level / 3);
    severity = Math.min(10, severity);

    return { vitals_severity: severity };
  }

  if (toolName === "evaluate_condition") {
    const { diagnosis, comorbidities, waiting_days, age } = toolInput as {
      patient_id: string;
      diagnosis: string;
      comorbidities: string[];
      waiting_days: number;
      age: number;
    };

    const urgentConditions = [
      "appendicitis",
      "bowel obstruction",
      "aortic aneurysm",
      "cardiac",
      "fracture",
      "cancer",
      "tumor",
      "ischemia",
      "perforation",
    ];
    let urgency = 3;
    if (
      urgentConditions.some((c) => diagnosis.toLowerCase().includes(c))
    )
      urgency = 7;
    urgency += Math.min(3, comorbidities.length);
    if (age > 70) urgency += 1;
    const wait_penalty = Math.min(3, Math.floor(waiting_days / 14));
    urgency = Math.min(10, urgency);

    return {
      condition_urgency: urgency,
      wait_penalty,
      recommendation: urgency >= 8 ? "URGENT" : urgency >= 5 ? "MODERATE" : "ROUTINE",
    };
  }

  if (toolName === "calculate_priority_score") {
    const { vitals_severity, condition_urgency, wait_penalty } =
      toolInput as {
        patient_id: string;
        vitals_severity: number;
        condition_urgency: number;
        wait_penalty: number;
      };

    const score =
      vitals_severity * 0.4 + condition_urgency * 0.5 + wait_penalty * 0.1;
    const final = Math.round(score * 10) / 10;

    return {
      final_priority_score: final,
      priority_level:
        final >= 7 ? "CRITICAL" : final >= 5 ? "HIGH" : final >= 3 ? "MEDIUM" : "LOW",
    };
  }

  return { error: "Unknown tool" };
}

export interface Patient {
  id: string;
  name: string;
  age: number;
  diagnosis: string;
  comorbidities: string[];
  bloodPressure: string;
  heartRate: number;
  oxygenSaturation: number;
  temperature: number;
  painLevel: number;
  waitingDays: number;
}

interface TriageResult {
  patientId: string;
  name: string;
  priorityScore: number;
  priorityLevel: string;
  assessment: string;
  recommendation: string;
}

async function triagePatient(patient: Patient): Promise<TriageResult> {
  const messages: Anthropic.MessageParam[] = [
    {
      role: "user",
      content: `You are a medical triage agent. Assess and prioritize this patient for surgical operation scheduling.

Patient: ${patient.name} (ID: ${patient.id})
Age: ${patient.age}
Diagnosis: ${patient.diagnosis}
Comorbidities: ${patient.comorbidities.join(", ") || "None"}
Vitals: BP ${patient.bloodPressure}, HR ${patient.heartRate} bpm, SpO2 ${patient.oxygenSaturation}%, Temp ${patient.temperature}°C
Pain Level: ${patient.painLevel}/10
Days Waiting: ${patient.waitingDays}

Use the available tools to:
1. Assess their vitals severity
2. Evaluate their condition urgency
3. Calculate their final priority score
Then provide a brief clinical recommendation.`,
    },
  ];

  let vitalsResult: Record<string, unknown> = {};
  let conditionResult: Record<string, unknown> = {};
  let priorityResult: Record<string, unknown> = {};

  while (true) {
    const response = await client.messages.create({
      model: "claude-opus-4-8",
      max_tokens: 1024,
      thinking: { type: "adaptive" },
      tools,
      messages,
    });

    messages.push({ role: "assistant", content: response.content });

    if (response.stop_reason === "end_turn") {
      const text = response.content
        .filter((b): b is Anthropic.TextBlock => b.type === "text")
        .map((b) => b.text)
        .join("\n");

      return {
        patientId: patient.id,
        name: patient.name,
        priorityScore: (priorityResult.final_priority_score as number) ?? 0,
        priorityLevel: (priorityResult.priority_level as string) ?? "UNKNOWN",
        assessment: text,
        recommendation: (conditionResult.recommendation as string) ?? "",
      };
    }

    if (response.stop_reason === "tool_use") {
      const toolResults: Anthropic.ToolResultBlockParam[] = [];

      for (const block of response.content) {
        if (block.type === "tool_use") {
          const result = runTool(block.name, block.input as Record<string, unknown>);
          if (block.name === "assess_vitals")
            vitalsResult = result as Record<string, unknown>;
          if (block.name === "evaluate_condition")
            conditionResult = result as Record<string, unknown>;
          if (block.name === "calculate_priority_score")
            priorityResult = result as Record<string, unknown>;

          toolResults.push({
            type: "tool_result",
            tool_use_id: block.id,
            content: JSON.stringify(result),
          });
        }
      }

      messages.push({ role: "user", content: toolResults });
    }
  }
}

export async function POST(request: Request) {
  try {
    const { patients }: { patients: Patient[] } = await request.json();

    if (!patients || patients.length === 0) {
      return Response.json({ error: "No patients provided" }, { status: 400 });
    }

    const results = await Promise.all(patients.map(triagePatient));
    results.sort((a, b) => b.priorityScore - a.priorityScore);

    return Response.json({ results });
  } catch (err) {
    console.error(err);
    return Response.json({ error: "Triage failed" }, { status: 500 });
  }
}
