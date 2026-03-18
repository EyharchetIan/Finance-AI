import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import {
  transactionsTable,
  goalsTable,
  subscriptionsTable,
  budgetsTable,
  financeProfilesTable,
} from "@workspace/db";
import { eq, desc, and } from "drizzle-orm";
import { openai } from "@workspace/integrations-openai-ai-server";

const router: IRouter = Router();

function getUserId(req: any): string {
  return req.user?.id ?? "anonymous";
}

// Transactions
router.get("/transactions", async (req, res) => {
  try {
    const userId = getUserId(req);
    const limit = req.query.limit ? parseInt(req.query.limit as string) : 100;
    const txns = await db
      .select()
      .from(transactionsTable)
      .where(eq(transactionsTable.userId, userId))
      .orderBy(desc(transactionsTable.date))
      .limit(limit);
    res.json(txns.map(t => ({
      ...t,
      amount: parseFloat(t.amount),
    })));
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch transactions" });
  }
});

router.post("/transactions", async (req, res) => {
  try {
    const userId = getUserId(req);
    const body = req.body;
    const [txn] = await db.insert(transactionsTable).values({
      userId,
      merchant: body.merchant,
      amount: body.amount.toString(),
      category: body.category,
      date: new Date(body.date),
      type: body.type || "expense",
      note: body.note,
      isRecurring: body.isRecurring || false,
      tags: body.tags,
    }).returning();
    res.status(201).json({ ...txn, amount: parseFloat(txn.amount) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to create transaction" });
  }
});

router.delete("/transactions/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await db.delete(transactionsTable).where(eq(transactionsTable.id, id));
    res.status(204).end();
  } catch (err) {
    res.status(500).json({ error: "Failed to delete transaction" });
  }
});

// Goals
router.get("/goals", async (req, res) => {
  try {
    const userId = getUserId(req);
    const goals = await db.select().from(goalsTable).where(eq(goalsTable.userId, userId));
    res.json(goals.map(g => {
      const target = parseFloat(g.targetAmount);
      const current = parseFloat(g.currentAmount);
      const daysLeft = Math.max(0, Math.ceil((new Date(g.targetDate).getTime() - Date.now()) / 86400000));
      const remaining = Math.max(0, target - current);
      const weeklyTarget = daysLeft > 0 ? (remaining / (daysLeft / 7)) : 0;
      const monthlyTarget = daysLeft > 0 ? (remaining / (daysLeft / 30)) : 0;
      return {
        ...g,
        targetAmount: target,
        currentAmount: current,
        weeklyTarget: Math.round(weeklyTarget * 100) / 100,
        monthlyTarget: Math.round(monthlyTarget * 100) / 100,
      };
    }));
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch goals" });
  }
});

router.post("/goals", async (req, res) => {
  try {
    const userId = getUserId(req);
    const body = req.body;
    const [goal] = await db.insert(goalsTable).values({
      userId,
      title: body.title,
      targetAmount: body.targetAmount.toString(),
      currentAmount: (body.currentAmount || 0).toString(),
      targetDate: new Date(body.targetDate),
      priority: body.priority || "medium",
      emoji: body.emoji || "🎯",
      color: body.color,
    }).returning();
    res.status(201).json({ ...goal, targetAmount: parseFloat(goal.targetAmount), currentAmount: parseFloat(goal.currentAmount), weeklyTarget: 0, monthlyTarget: 0 });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to create goal" });
  }
});

router.put("/goals/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const body = req.body;
    const updateData: any = {};
    if (body.title !== undefined) updateData.title = body.title;
    if (body.targetAmount !== undefined) updateData.targetAmount = body.targetAmount.toString();
    if (body.currentAmount !== undefined) updateData.currentAmount = body.currentAmount.toString();
    if (body.targetDate !== undefined) updateData.targetDate = new Date(body.targetDate);
    if (body.priority !== undefined) updateData.priority = body.priority;
    if (body.emoji !== undefined) updateData.emoji = body.emoji;
    if (body.color !== undefined) updateData.color = body.color;
    const [goal] = await db.update(goalsTable).set(updateData).where(eq(goalsTable.id, id)).returning();
    res.json({ ...goal, targetAmount: parseFloat(goal.targetAmount), currentAmount: parseFloat(goal.currentAmount), weeklyTarget: 0, monthlyTarget: 0 });
  } catch (err) {
    res.status(500).json({ error: "Failed to update goal" });
  }
});

router.delete("/goals/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await db.delete(goalsTable).where(eq(goalsTable.id, id));
    res.status(204).end();
  } catch (err) {
    res.status(500).json({ error: "Failed to delete goal" });
  }
});

// Subscriptions - detect from recurring transactions
router.get("/subscriptions", async (req, res) => {
  try {
    const userId = getUserId(req);
    const subs = await db.select().from(subscriptionsTable).where(eq(subscriptionsTable.userId, userId));
    res.json(subs.map(s => ({ ...s, amount: parseFloat(s.amount) })));
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch subscriptions" });
  }
});

// Budget
router.get("/budget", async (req, res) => {
  try {
    const userId = getUserId(req);
    const [budget] = await db.select().from(budgetsTable).where(eq(budgetsTable.userId, userId));
    const txns = await db.select().from(transactionsTable).where(eq(transactionsTable.userId, userId));

    const totalIncome = txns.filter(t => t.type === "income").reduce((a, t) => a + parseFloat(t.amount), 0);
    const totalSpending = txns.filter(t => t.type === "expense").reduce((a, t) => a + parseFloat(t.amount), 0);
    const remaining = totalIncome - totalSpending;

    const categorySpending: Record<string, number> = {};
    txns.filter(t => t.type === "expense").forEach(t => {
      categorySpending[t.category] = (categorySpending[t.category] || 0) + parseFloat(t.amount);
    });

    const categoryBreakdown = Object.entries(categorySpending).map(([category, spent]) => ({
      category,
      budgeted: 0,
      spent,
    }));

    res.json({
      totalIncome,
      totalSpending,
      remaining,
      categoryBreakdown,
      monthlyIncomeBudget: budget ? parseFloat(budget.monthlyIncome) : 0,
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch budget" });
  }
});

router.post("/budget", async (req, res) => {
  try {
    const userId = getUserId(req);
    const { monthlyIncome, categoryBudgets } = req.body;
    const [existing] = await db.select().from(budgetsTable).where(eq(budgetsTable.userId, userId));
    const data = {
      monthlyIncome: monthlyIncome.toString(),
      categoryBudgetsJson: JSON.stringify(categoryBudgets || []),
    };
    if (existing) {
      await db.update(budgetsTable).set({ ...data, updatedAt: new Date() }).where(eq(budgetsTable.userId, userId));
    } else {
      await db.insert(budgetsTable).values({ userId, ...data });
    }
    res.json({ monthlyIncome, categoryBudgets: categoryBudgets || [], totalIncome: 0, totalSpending: 0, remaining: 0, categoryBreakdown: [] });
  } catch (err) {
    res.status(500).json({ error: "Failed to set budget" });
  }
});

// Finance Profile
router.get("/profile", async (req, res) => {
  try {
    const userId = getUserId(req);
    const [profile] = await db.select().from(financeProfilesTable).where(eq(financeProfilesTable.userId, userId));
    if (!profile) {
      res.json({ userId, monthlyIncome: 0, hourlyWage: 0, hoursPerDay: 8, mode: "solo", aiStyle: "supportive", onboardingComplete: false, currency: "USD" });
      return;
    }
    res.json({
      ...profile,
      monthlyIncome: parseFloat(profile.monthlyIncome || "0"),
      hourlyWage: parseFloat(profile.hourlyWage || "0"),
      hoursPerDay: parseFloat(profile.hoursPerDay || "8"),
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch profile" });
  }
});

router.post("/profile", async (req, res) => {
  try {
    const userId = getUserId(req);
    const body = req.body;
    const [existing] = await db.select().from(financeProfilesTable).where(eq(financeProfilesTable.userId, userId));
    const data = {
      monthlyIncome: (body.monthlyIncome || 0).toString(),
      hourlyWage: (body.hourlyWage || 0).toString(),
      hoursPerDay: (body.hoursPerDay || 8).toString(),
      mode: body.mode || "solo",
      aiStyle: body.aiStyle || "supportive",
      currency: body.currency || "USD",
      onboardingComplete: body.onboardingComplete ?? true,
      updatedAt: new Date(),
    };
    let profile;
    if (existing) {
      [profile] = await db.update(financeProfilesTable).set(data).where(eq(financeProfilesTable.userId, userId)).returning();
    } else {
      [profile] = await db.insert(financeProfilesTable).values({ userId, ...data }).returning();
    }
    res.json({
      ...profile,
      monthlyIncome: parseFloat(profile.monthlyIncome || "0"),
      hourlyWage: parseFloat(profile.hourlyWage || "0"),
      hoursPerDay: parseFloat(profile.hoursPerDay || "8"),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to save profile" });
  }
});

// AI Chat (supports text + optional images via base64)
router.post("/ai/chat", async (req, res) => {
  const { message, context, images } = req.body;
  // images: Array<{ base64: string; mimeType: string }>

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders();

  try {
    const systemPrompt = `You are SmartMoney's AI financial assistant. You are helpful, practical, honest, and non-judgmental.
You help users understand their spending, make smart financial decisions, and achieve their savings goals.
If the user sends a photo of a receipt or transaction, analyze it and extract the merchant, amount, date, and category.
You speak in simple, easy-to-understand language. You are NOT a licensed financial advisor.
${context ? `User's financial context: ${context}` : ""}`;

    // Build user message content (text + optional images)
    let userContent: any;
    if (images && images.length > 0) {
      userContent = [
        { type: "text", text: message },
        ...images.map((img: { base64: string; mimeType: string }) => ({
          type: "image_url",
          image_url: {
            url: `data:${img.mimeType};base64,${img.base64}`,
            detail: "auto",
          },
        })),
      ];
    } else {
      userContent = message;
    }

    const stream = await openai.chat.completions.create({
      model: "gpt-5.2",
      max_completion_tokens: 8192,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userContent },
      ],
      stream: true,
    });

    for await (const chunk of stream) {
      const text = chunk.choices[0]?.delta?.content;
      if (text) {
        res.write(`data: ${JSON.stringify({ content: text })}\n\n`);
      }
    }
    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  } catch (err) {
    console.error("AI chat error:", err);
    res.write(`data: ${JSON.stringify({ error: "AI error" })}\n\n`);
    res.end();
  }
});

// Purchase Evaluator
router.post("/ai/purchase-evaluate", async (req, res) => {
  try {
    const { itemName, price, monthlyIncome, hourlyWage, activeGoals } = req.body;
    const hoursWorked = hourlyWage > 0 ? price / hourlyWage : 0;
    const daysWorked = hoursWorked / 8;
    const percentOfIncome = monthlyIncome > 0 ? (price / monthlyIncome) * 100 : 0;

    const prompt = `A user wants to buy: "${itemName}" for $${price}.
Their monthly income is $${monthlyIncome}. Hourly wage: $${hourlyWage}/hr.
This costs them ${hoursWorked.toFixed(1)} hours of work (${daysWorked.toFixed(1)} work days), or ${percentOfIncome.toFixed(1)}% of monthly income.
Active savings goals: ${activeGoals?.join(", ") || "none"}.

Give a brief, practical evaluation. Respond in JSON with these exact fields:
{
  "recommendation": "buy_now" | "wait_24h" | "wait_7days" | "cheaper_alternative" | "avoid",
  "reasoning": "2-3 sentence honest assessment",
  "goalImpact": "how this affects their savings goals or null",
  "alternativeSuggestion": "cheaper alternative if applicable or null"
}`;

    const completion = await openai.chat.completions.create({
      model: "gpt-5.2",
      max_completion_tokens: 500,
      messages: [{ role: "user", content: prompt }],
      response_format: { type: "json_object" },
    });

    const result = JSON.parse(completion.choices[0].message.content || "{}");
    res.json({
      recommendation: result.recommendation || "wait_24h",
      reasoning: result.reasoning || "Consider waiting before purchasing.",
      hoursWorked: Math.round(hoursWorked * 10) / 10,
      daysWorked: Math.round(daysWorked * 10) / 10,
      percentOfIncome: Math.round(percentOfIncome * 10) / 10,
      goalImpact: result.goalImpact || null,
      alternativeSuggestion: result.alternativeSuggestion || null,
    });
  } catch (err) {
    console.error("Purchase eval error:", err);
    res.status(500).json({ error: "Failed to evaluate purchase" });
  }
});

export default router;
