import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import {
  transactionsTable,
  goalsTable,
  subscriptionsTable,
  budgetsTable,
  financeProfilesTable,
  monthlyPaymentsTable,
  cardsTable,
} from "@workspace/db";
import { eq, desc, and, gte } from "drizzle-orm";
import { openai } from "@workspace/integrations-openai-ai-server";

const router: IRouter = Router();

function getUserId(req: any): string {
  return req.user?.id ?? "anonymous";
}

// ─── Transactions ───────────────────────────────────────────────────────────
router.get("/transactions", async (req, res) => {
  try {
    const userId = getUserId(req);
    const limit = req.query.limit ? parseInt(req.query.limit as string) : 100;
    const txns = await db.select().from(transactionsTable)
      .where(eq(transactionsTable.userId, userId))
      .orderBy(desc(transactionsTable.date)).limit(limit);
    res.json(txns.map(t => ({ ...t, amount: parseFloat(t.amount) })));
  } catch {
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
    const userId = getUserId(req);
    const id = parseInt(req.params.id);
    await db.delete(transactionsTable).where(and(eq(transactionsTable.id, id), eq(transactionsTable.userId, userId)));
    res.status(204).end();
  } catch {
    res.status(500).json({ error: "Failed to delete transaction" });
  }
});

// ─── Reset Spending ──────────────────────────────────────────────────────────
router.delete("/reset/month", async (req, res) => {
  try {
    const userId = getUserId(req);
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    await db.delete(transactionsTable).where(
      and(eq(transactionsTable.userId, userId), gte(transactionsTable.date, startOfMonth))
    );
    res.status(204).end();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to reset month expenses" });
  }
});

router.delete("/reset/all", async (req, res) => {
  try {
    const userId = getUserId(req);
    await db.delete(transactionsTable).where(eq(transactionsTable.userId, userId));
    res.status(204).end();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to reset all expenses" });
  }
});

router.delete("/reset/card/:cardId", async (req, res) => {
  try {
    const userId = getUserId(req);
    const cardId = parseInt(req.params.cardId);
    await db.delete(transactionsTable).where(
      and(eq(transactionsTable.userId, userId), eq(transactionsTable.cardId, cardId))
    );
    res.status(204).end();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to reset card expenses" });
  }
});

// ─── Goals ───────────────────────────────────────────────────────────────────
router.get("/goals", async (req, res) => {
  try {
    const userId = getUserId(req);
    const goals = await db.select().from(goalsTable).where(eq(goalsTable.userId, userId));
    res.json(goals.map(g => {
      const target = parseFloat(g.targetAmount);
      const current = parseFloat(g.currentAmount);
      const daysLeft = Math.max(0, Math.ceil((new Date(g.targetDate).getTime() - Date.now()) / 86400000));
      const remaining = Math.max(0, target - current);
      return {
        ...g,
        targetAmount: target,
        currentAmount: current,
        weeklyTarget: daysLeft > 0 ? Math.round((remaining / (daysLeft / 7)) * 100) / 100 : 0,
        monthlyTarget: daysLeft > 0 ? Math.round((remaining / (daysLeft / 30)) * 100) / 100 : 0,
      };
    }));
  } catch {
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
  } catch {
    res.status(500).json({ error: "Failed to update goal" });
  }
});

router.delete("/goals/:id", async (req, res) => {
  try {
    await db.delete(goalsTable).where(eq(goalsTable.id, parseInt(req.params.id)));
    res.status(204).end();
  } catch {
    res.status(500).json({ error: "Failed to delete goal" });
  }
});

// ─── Subscriptions ───────────────────────────────────────────────────────────
router.get("/subscriptions", async (req, res) => {
  try {
    const userId = getUserId(req);
    const subs = await db.select().from(subscriptionsTable).where(eq(subscriptionsTable.userId, userId));
    res.json(subs.map(s => ({ ...s, amount: parseFloat(s.amount) })));
  } catch {
    res.status(500).json({ error: "Failed to fetch subscriptions" });
  }
});

// ─── Budget ───────────────────────────────────────────────────────────────────
router.get("/budget", async (req, res) => {
  try {
    const userId = getUserId(req);
    const [budget] = await db.select().from(budgetsTable).where(eq(budgetsTable.userId, userId));
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const allTxns = await db.select().from(transactionsTable)
      .where(and(eq(transactionsTable.userId, userId), gte(transactionsTable.date, startOfMonth)));
    const monthlyIncomeBudget = budget ? parseFloat(budget.monthlyIncome) : 0;
    const incomeFromTxns = allTxns.filter(t => t.type === "income").reduce((a, t) => a + parseFloat(t.amount), 0);
    const totalIncome = monthlyIncomeBudget > 0 ? monthlyIncomeBudget : incomeFromTxns;
    const totalSpending = allTxns.filter(t => t.type === "expense").reduce((a, t) => a + parseFloat(t.amount), 0);
    const categorySpending: Record<string, number> = {};
    allTxns.filter(t => t.type === "expense").forEach(t => {
      categorySpending[t.category] = (categorySpending[t.category] || 0) + parseFloat(t.amount);
    });
    const categoryBudgets: { category: string; limit: number }[] = budget?.categoryBudgetsJson
      ? JSON.parse(budget.categoryBudgetsJson)
      : [];
    const categoryBreakdown = Object.entries(categorySpending).map(([category, spent]) => ({
      category,
      spent,
      budgeted: categoryBudgets.find(cb => cb.category === category)?.limit ?? 0,
    }));
    res.json({
      totalIncome,
      totalSpending,
      remaining: totalIncome - totalSpending,
      categoryBreakdown,
      monthlyIncomeBudget,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch budget" });
  }
});

router.post("/budget", async (req, res) => {
  try {
    const userId = getUserId(req);
    const { monthlyIncome, categoryBudgets } = req.body;
    const [existing] = await db.select().from(budgetsTable).where(eq(budgetsTable.userId, userId));
    const data = { monthlyIncome: monthlyIncome.toString(), categoryBudgetsJson: JSON.stringify(categoryBudgets || []) };
    if (existing) {
      await db.update(budgetsTable).set({ ...data, updatedAt: new Date() }).where(eq(budgetsTable.userId, userId));
    } else {
      await db.insert(budgetsTable).values({ userId, ...data });
    }
    res.json({ monthlyIncome, categoryBudgets: categoryBudgets || [], totalIncome: 0, totalSpending: 0, remaining: 0, categoryBreakdown: [] });
  } catch {
    res.status(500).json({ error: "Failed to set budget" });
  }
});

// ─── Finance Profile ──────────────────────────────────────────────────────────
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
  } catch {
    res.status(500).json({ error: "Failed to fetch profile" });
  }
});

router.post("/profile", async (req, res) => {
  try {
    const userId = getUserId(req);
    const body = req.body;
    const [existing] = await db.select().from(financeProfilesTable).where(eq(financeProfilesTable.userId, userId));
    const data: any = { updatedAt: new Date() };
    if (body.monthlyIncome !== undefined) data.monthlyIncome = (body.monthlyIncome || 0).toString();
    if (body.hourlyWage !== undefined) data.hourlyWage = (body.hourlyWage || 0).toString();
    if (body.hoursPerDay !== undefined) data.hoursPerDay = (body.hoursPerDay || 8).toString();
    if (body.mode !== undefined) data.mode = body.mode;
    if (body.aiStyle !== undefined) data.aiStyle = body.aiStyle;
    if (body.currency !== undefined) data.currency = body.currency;
    if (body.onboardingComplete !== undefined) data.onboardingComplete = body.onboardingComplete;
    if (body.location !== undefined) data.location = body.location;
    if (body.bankName !== undefined) data.bankName = body.bankName;
    if (body.notificationsEnabled !== undefined) data.notificationsEnabled = body.notificationsEnabled;
    if (body.notificationToken !== undefined) data.notificationToken = body.notificationToken;
    if (body.preferredName !== undefined) data.preferredName = body.preferredName;
    let profile;
    if (existing) {
      [profile] = await db.update(financeProfilesTable).set(data).where(eq(financeProfilesTable.userId, userId)).returning();
    } else {
      const defaults = {
        monthlyIncome: "0", hourlyWage: "0", hoursPerDay: "8",
        mode: "solo", aiStyle: "supportive", currency: "USD",
      };
      [profile] = await db.insert(financeProfilesTable).values({ userId, ...defaults, ...data }).returning();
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

// ─── Monthly Payments ─────────────────────────────────────────────────────────
router.get("/monthly-payments", async (req, res) => {
  try {
    const userId = getUserId(req);
    const payments = await db.select().from(monthlyPaymentsTable)
      .where(and(eq(monthlyPaymentsTable.userId, userId), eq(monthlyPaymentsTable.isActive, true)))
      .orderBy(desc(monthlyPaymentsTable.createdAt));

    // Get current month transactions to calculate spending per category
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const txns = await db.select().from(transactionsTable)
      .where(eq(transactionsTable.userId, userId));
    const monthTxns = txns.filter(t => new Date(t.date) >= monthStart && t.type === "expense");

    const result = payments.map(p => {
      const spent = monthTxns
        .filter(t => t.category.toLowerCase() === p.category.toLowerCase() || t.merchant.toLowerCase().includes(p.name.toLowerCase()))
        .reduce((a, t) => a + parseFloat(t.amount), 0);
      const limit = parseFloat(p.budgetLimit);
      return {
        ...p,
        budgetLimit: limit,
        spentThisMonth: Math.round(spent * 100) / 100,
        remaining: Math.max(0, Math.round((limit - spent) * 100) / 100),
        percentUsed: limit > 0 ? Math.min(100, Math.round((spent / limit) * 100)) : 0,
      };
    });
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch monthly payments" });
  }
});

router.post("/monthly-payments", async (req, res) => {
  try {
    const userId = getUserId(req);
    const body = req.body;
    const [payment] = await db.insert(monthlyPaymentsTable).values({
      userId,
      name: body.name,
      emoji: body.emoji || "💳",
      category: body.category || "other",
      budgetLimit: (body.budgetLimit || 0).toString(),
      color: body.color || "#00D4A0",
    }).returning();
    res.status(201).json({ ...payment, budgetLimit: parseFloat(payment.budgetLimit), spentThisMonth: 0, remaining: parseFloat(payment.budgetLimit), percentUsed: 0 });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to create monthly payment" });
  }
});

router.put("/monthly-payments/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const body = req.body;
    const updateData: any = { updatedAt: new Date() };
    if (body.name !== undefined) updateData.name = body.name;
    if (body.emoji !== undefined) updateData.emoji = body.emoji;
    if (body.category !== undefined) updateData.category = body.category;
    if (body.budgetLimit !== undefined) updateData.budgetLimit = body.budgetLimit.toString();
    if (body.color !== undefined) updateData.color = body.color;
    const [payment] = await db.update(monthlyPaymentsTable).set(updateData).where(eq(monthlyPaymentsTable.id, id)).returning();
    res.json({ ...payment, budgetLimit: parseFloat(payment.budgetLimit), spentThisMonth: 0, remaining: parseFloat(payment.budgetLimit), percentUsed: 0 });
  } catch {
    res.status(500).json({ error: "Failed to update monthly payment" });
  }
});

router.delete("/monthly-payments/:id", async (req, res) => {
  try {
    await db.update(monthlyPaymentsTable).set({ isActive: false, updatedAt: new Date() }).where(eq(monthlyPaymentsTable.id, parseInt(req.params.id)));
    res.status(204).end();
  } catch {
    res.status(500).json({ error: "Failed to delete monthly payment" });
  }
});

// ─── Receipt Scanner ──────────────────────────────────────────────────────────
router.post("/ai/scan-receipt", async (req, res) => {
  try {
    const { image, mimeType } = req.body;
    if (!image) { res.status(400).json({ error: "No image provided" }); return; }

    const prompt = `You are a receipt scanner. Analyze this receipt image and extract the transaction details.
Respond ONLY with a valid JSON object with these exact fields:
{
  "merchant": "store or restaurant name",
  "amount": 12.99,
  "category": "one of: food, groceries, transport, entertainment, health, shopping, utilities, other",
  "date": "YYYY-MM-DD",
  "items": ["item 1", "item 2"],
  "confidence": 0.95
}
If you cannot read the receipt clearly, use your best estimate and set confidence lower.
Today's date is ${new Date().toISOString().split("T")[0]}.`;

    const completion = await openai.chat.completions.create({
      model: "gpt-5.2",
      max_completion_tokens: 500,
      messages: [{
        role: "user",
        content: [
          { type: "text", text: prompt },
          { type: "image_url", image_url: { url: `data:${mimeType || "image/jpeg"};base64,${image}`, detail: "high" } },
        ],
      }],
      response_format: { type: "json_object" },
    });

    const result = JSON.parse(completion.choices[0].message.content || "{}");
    res.json({
      merchant: result.merchant || "Unknown",
      amount: parseFloat(result.amount) || 0,
      category: result.category || "other",
      date: result.date || new Date().toISOString().split("T")[0],
      items: result.items || [],
      confidence: result.confidence || 0.8,
    });
  } catch (err) {
    console.error("Receipt scan error:", err);
    res.status(500).json({ error: "Failed to scan receipt" });
  }
});

// ─── AI Discounts Finder ──────────────────────────────────────────────────────
router.post("/ai/discounts", async (req, res) => {
  try {
    const { location, bank, cardNetwork, topCategories, monthlySpend, goals } = req.body;

    const networkGuide: Record<string, string> = {
      visa: "Visa Offers & Perks portal (offers.visa.com), Visa Checkout benefits, Visa Signature/Infinite lounge access, Visa cashback partner network (Rakuten, etc.), Visa concierge services",
      mastercard: "Mastercard Priceless Cities experiences, Mastercard Offers portal, World/World Elite benefits, Mastercard Shop & Win, identity theft resolution, price protection tools",
      amex: "Amex Offers (amexoffers.com), Membership Rewards points multipliers, Pay-Over-Time features, Amex statement credits (streaming, dining, travel), Global Lounge Collection, ShopRunner membership, Amex Platinum / Gold category benefits",
      other: "General debit/prepaid card benefits, bank loyalty programs, fee-free ATM networks, cashback debit rewards",
    };

    const networkTips = networkGuide[cardNetwork] || networkGuide["other"];

    const prompt = `You are an expert personal finance advisor specializing in finding REAL, SPECIFIC savings opportunities.

USER PROFILE:
- Location: ${location || "Not specified"}
- Bank: ${bank || "Not specified"}
- Card network: ${cardNetwork?.toUpperCase() || "Not specified"}
- Top spending categories: ${topCategories?.join(", ") || "general spending"}
- Monthly expenses: $${monthlySpend || 0}
- Financial goals: ${goals || "save money"}

YOUR TASK:
Find 8 HIGHLY SPECIFIC, ACTIONABLE deals for this EXACT user profile. Every deal must be:
1. Available in or applicable to: ${location}
2. Specific to ${cardNetwork?.toUpperCase() || "their card"} cardholders or ${bank || "their bank"} customers whenever possible
3. Based on their real spending in: ${topCategories?.join(", ") || "general"}

CARD NETWORK BENEFITS TO LEVERAGE (${cardNetwork?.toUpperCase()}):
${networkTips}

${bank && bank !== "not specified" ? `BANK-SPECIFIC FOCUS:
- Look for ${bank} loyalty programs, cashback structures, and partner merchant deals
- Include ${bank} mobile app features that save money (price alerts, round-ups, etc.)
- Mention any ${bank} co-branded credit card perks if applicable` : ""}

DEAL TYPES TO INCLUDE (mix these):
- ${cardNetwork?.toUpperCase() || "Card"}-specific cashback or offers program
- Bank loyalty/rewards program for ${bank || "their bank"}
- Local app or service available in ${location} (grocery, delivery, transport)
- Subscription optimization (cheaper alternative or bundle)
- Category-specific deal matching their top spend: ${topCategories?.[0] || "food"}
- Regional promotion or loyalty program available in ${location}
- Price comparison or coupon tool
- Hidden benefit they likely don't know about

Respond ONLY with a valid JSON object in this exact format:
{
  "discounts": [
    {
      "title": "Specific deal name (not generic)",
      "description": "2-3 sentences: what it is, exactly how to activate it, and the precise saving. Be specific with real names.",
      "category": "one of: cashback, subscription, grocery, dining, transport, shopping, utilities, entertainment, banking, travel, general",
      "estimatedSavings": "$X/month or X% back or $X one-time",
      "emoji": "single relevant emoji",
      "actionText": "Activate on [exact platform/app name]",
      "specificTo": "${cardNetwork?.toUpperCase() || "Card"}" or "${bank || "Bank"}" or "${location}" (whichever is most relevant)
    }
  ]
}`;

    const completion = await openai.chat.completions.create({
      model: "gpt-5.2",
      max_completion_tokens: 2000,
      messages: [{ role: "user", content: prompt }],
      response_format: { type: "json_object" },
    });

    const raw = JSON.parse(completion.choices[0].message.content || "{}");
    const discounts = Array.isArray(raw) ? raw : (raw.discounts || raw.items || []);
    res.json({ discounts: discounts.slice(0, 8) });
  } catch (err) {
    console.error("Discounts error:", err);
    res.status(500).json({ error: "Failed to find discounts" });
  }
});

// ─── AI Chat (text + images) ──────────────────────────────────────────────────
router.post("/ai/chat", async (req, res) => {
  const { message, context, images } = req.body;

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

    let userContent: any;
    if (images && images.length > 0) {
      userContent = [
        { type: "text", text: message },
        ...images.map((img: { base64: string; mimeType: string }) => ({
          type: "image_url",
          image_url: { url: `data:${img.mimeType};base64,${img.base64}`, detail: "auto" },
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
      if (text) res.write(`data: ${JSON.stringify({ content: text })}\n\n`);
    }
    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  } catch (err) {
    console.error("AI chat error:", err);
    res.write(`data: ${JSON.stringify({ error: "AI error" })}\n\n`);
    res.end();
  }
});

// ─── Purchase Evaluator ───────────────────────────────────────────────────────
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

// ─── Cards ────────────────────────────────────────────────────────────────────

function needsReset(resetDay: number, lastResetAt: Date): boolean {
  const now = new Date();
  const lastReset = new Date(lastResetAt);
  const thisMonthReset = new Date(now.getFullYear(), now.getMonth(), resetDay);
  if (now < thisMonthReset) return false;
  return lastReset < thisMonthReset;
}

router.get("/cards", async (req, res) => {
  try {
    const userId = getUserId(req);
    let cards = await db.select().from(cardsTable)
      .where(eq(cardsTable.userId, userId))
      .orderBy(cardsTable.createdAt);

    const resetIds: number[] = [];
    cards = cards.map(c => {
      if (needsReset(c.resetDay, c.lastResetAt)) {
        resetIds.push(c.id);
        return { ...c, currentSpending: "0" };
      }
      return c;
    });

    if (resetIds.length > 0) {
      for (const id of resetIds) {
        await db.update(cardsTable).set({ currentSpending: "0", lastResetAt: new Date(), updatedAt: new Date() }).where(and(eq(cardsTable.id, id), eq(cardsTable.userId, userId)));
      }
    }

    res.json(cards.map(c => ({
      ...c,
      currentSpending: parseFloat(c.currentSpending || "0"),
      creditLimit: c.creditLimit ? parseFloat(c.creditLimit) : null,
      income: c.income ? parseFloat(c.income) : null,
    })));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch cards" });
  }
});

router.post("/cards", async (req, res) => {
  try {
    const userId = getUserId(req);
    const b = req.body;
    const [card] = await db.insert(cardsTable).values({
      userId,
      nickname: b.nickname,
      bank: b.bank,
      type: b.type || "debit",
      last4: b.last4 || null,
      color: b.color || "#00D4A0",
      emoji: b.emoji || "💳",
      creditLimit: b.creditLimit ? b.creditLimit.toString() : null,
      currentSpending: "0",
      income: b.income ? b.income.toString() : null,
      resetDay: b.resetDay || 1,
      dueDate: b.dueDate || null,
      dueDateNotification: b.dueDateNotification ?? true,
      lastResetAt: new Date(),
    }).returning();
    res.json({ ...card, currentSpending: 0, creditLimit: card.creditLimit ? parseFloat(card.creditLimit) : null, income: card.income ? parseFloat(card.income) : null });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to create card" });
  }
});

router.put("/cards/:id", async (req, res) => {
  try {
    const userId = getUserId(req);
    const id = parseInt(req.params.id);
    const b = req.body;
    const updates: any = { updatedAt: new Date() };
    if (b.nickname !== undefined) updates.nickname = b.nickname;
    if (b.bank !== undefined) updates.bank = b.bank;
    if (b.last4 !== undefined) updates.last4 = b.last4;
    if (b.color !== undefined) updates.color = b.color;
    if (b.emoji !== undefined) updates.emoji = b.emoji;
    if (b.creditLimit !== undefined) updates.creditLimit = b.creditLimit ? b.creditLimit.toString() : null;
    if (b.income !== undefined) updates.income = b.income ? b.income.toString() : null;
    if (b.resetDay !== undefined) updates.resetDay = b.resetDay;
    if (b.dueDate !== undefined) updates.dueDate = b.dueDate;
    if (b.dueDateNotification !== undefined) updates.dueDateNotification = b.dueDateNotification;
    if (b.isActive !== undefined) updates.isActive = b.isActive;
    const [card] = await db.update(cardsTable).set(updates).where(and(eq(cardsTable.id, id), eq(cardsTable.userId, userId))).returning();
    res.json({ ...card, currentSpending: parseFloat(card.currentSpending || "0"), creditLimit: card.creditLimit ? parseFloat(card.creditLimit) : null, income: card.income ? parseFloat(card.income) : null });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to update card" });
  }
});

router.delete("/cards/:id", async (req, res) => {
  try {
    const userId = getUserId(req);
    const id = parseInt(req.params.id);
    await db.delete(cardsTable).where(and(eq(cardsTable.id, id), eq(cardsTable.userId, userId)));
    res.status(204).send();
  } catch {
    res.status(500).json({ error: "Failed to delete card" });
  }
});

router.post("/cards/:id/reset", async (req, res) => {
  try {
    const userId = getUserId(req);
    const id = parseInt(req.params.id);
    const [card] = await db.update(cardsTable)
      .set({ currentSpending: "0", lastResetAt: new Date(), updatedAt: new Date() })
      .where(and(eq(cardsTable.id, id), eq(cardsTable.userId, userId)))
      .returning();
    res.json({ ...card, currentSpending: 0, creditLimit: card.creditLimit ? parseFloat(card.creditLimit) : null, income: card.income ? parseFloat(card.income) : null });
  } catch {
    res.status(500).json({ error: "Failed to reset card" });
  }
});

router.post("/cards/:id/spending", async (req, res) => {
  try {
    const userId = getUserId(req);
    const id = parseInt(req.params.id);
    const { amount } = req.body;
    const [existing] = await db.select().from(cardsTable).where(and(eq(cardsTable.id, id), eq(cardsTable.userId, userId)));
    if (!existing) { res.status(404).json({ error: "Card not found" }); return; }
    const newSpending = parseFloat(existing.currentSpending || "0") + parseFloat(amount);
    const [card] = await db.update(cardsTable)
      .set({ currentSpending: newSpending.toString(), updatedAt: new Date() })
      .where(and(eq(cardsTable.id, id), eq(cardsTable.userId, userId)))
      .returning();
    res.json({ ...card, currentSpending: parseFloat(card.currentSpending || "0") });
  } catch {
    res.status(500).json({ error: "Failed to add spending" });
  }
});

// ─── Public Share ─────────────────────────────────────────────────────────────
router.get("/share/:userId", async (req, res) => {
  try {
    const { userId } = req.params;
    const goals = await db.select().from(goalsTable).where(eq(goalsTable.userId, userId));
    res.json({
      goals: goals.map(g => ({
        title: g.title,
        emoji: g.emoji,
        targetAmount: parseFloat(g.targetAmount),
        currentAmount: parseFloat(g.currentAmount),
        progress: Math.round((parseFloat(g.currentAmount) / Math.max(parseFloat(g.targetAmount), 1)) * 100),
      })),
    });
  } catch {
    res.status(500).json({ error: "Failed to fetch share data" });
  }
});

export default router;
