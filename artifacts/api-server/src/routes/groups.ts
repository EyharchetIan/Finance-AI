import { Router } from "express";
import { db } from "@workspace/db";
import { groupsTable, groupMembersTable, transactionsTable } from "@workspace/db";
import { eq, and, inArray } from "drizzle-orm";

const router = Router();

function getUserId(req: any): string {
  const userId = req.user?.id ?? req.user?.userId ?? req.user?.sub;
  if (!userId) throw new Error("Unauthorized");
  return userId;
}

function generateCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
}

const AVATAR_COLORS = ["#00D4A0", "#818CF8", "#F59E0B", "#EF4444", "#38BDF8", "#4ADE80", "#FB923C", "#E879F9"];

router.post("/groups", async (req, res) => {
  try {
    const userId = getUserId(req);
    const { name, emoji } = req.body;
    if (!name?.trim()) {
      res.status(400).json({ error: "Group name required" });
      return;
    }

    const existing = await db.select().from(groupMembersTable).where(eq(groupMembersTable.userId, userId));
    if (existing.length > 0) {
      res.status(400).json({ error: "You are already in a group" });
      return;
    }

    let inviteCode = generateCode();
    let attempts = 0;
    while (attempts < 5) {
      const dupe = await db.select().from(groupsTable).where(eq(groupsTable.inviteCode, inviteCode));
      if (dupe.length === 0) break;
      inviteCode = generateCode();
      attempts++;
    }

    const [group] = await db.insert(groupsTable).values({
      name: name.trim(),
      inviteCode,
      ownerId: userId,
      emoji: emoji ?? "👥",
    }).returning();

    await db.insert(groupMembersTable).values({
      groupId: group.id,
      userId,
      displayName: req.user?.firstName ?? req.user?.email ?? "You",
      avatarColor: AVATAR_COLORS[0],
      role: "owner",
    });

    res.json(group);
    return;
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to create group" });
    return;
  }
});

router.post("/groups/join", async (req, res) => {
  try {
    const userId = getUserId(req);
    const { code } = req.body;
    if (!code) {
      res.status(400).json({ error: "Invite code required" });
      return;
    }

    const [group] = await db.select().from(groupsTable).where(eq(groupsTable.inviteCode, code.toUpperCase().trim()));
    if (!group) {
      res.status(404).json({ error: "Invalid invite code" });
      return;
    }

    const alreadyMember = await db.select().from(groupMembersTable)
      .where(and(eq(groupMembersTable.groupId, group.id), eq(groupMembersTable.userId, userId)));
    if (alreadyMember.length > 0) {
      res.status(400).json({ error: "Already in this group" });
      return;
    }

    const inOtherGroup = await db.select().from(groupMembersTable).where(eq(groupMembersTable.userId, userId));
    if (inOtherGroup.length > 0) {
      res.status(400).json({ error: "You are already in a group" });
      return;
    }

    const memberCount = await db.select().from(groupMembersTable).where(eq(groupMembersTable.groupId, group.id));
    const color = AVATAR_COLORS[memberCount.length % AVATAR_COLORS.length];

    await db.insert(groupMembersTable).values({
      groupId: group.id,
      userId,
      displayName: req.user?.firstName ?? req.user?.email ?? "Member",
      avatarColor: color,
      role: "member",
    });

    res.json(group);
    return;
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to join group" });
    return;
  }
});

router.get("/groups/mine", async (req, res) => {
  try {
    const userId = getUserId(req);
    const [membership] = await db.select().from(groupMembersTable).where(eq(groupMembersTable.userId, userId));
    if (!membership) {
      res.json(null);
      return;
    }

    const [group] = await db.select().from(groupsTable).where(eq(groupsTable.id, membership.groupId));
    if (!group) {
      res.json(null);
      return;
    }

    const members = await db.select().from(groupMembersTable).where(eq(groupMembersTable.groupId, group.id));
    res.json({ ...group, members, myRole: membership.role });
    return;
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch group" });
    return;
  }
});

router.get("/groups/feed", async (req, res) => {
  try {
    const userId = getUserId(req);
    const [membership] = await db.select().from(groupMembersTable).where(eq(groupMembersTable.userId, userId));
    if (!membership) {
      res.json([]);
      return;
    }

    const members = await db.select().from(groupMembersTable).where(eq(groupMembersTable.groupId, membership.groupId));
    const memberIds = members.map(m => m.userId);

    const txns = await db.select().from(transactionsTable)
      .where(and(
        inArray(transactionsTable.userId, memberIds),
        eq(transactionsTable.isShared, true),
      ));

    const memberMap = Object.fromEntries(members.map(m => [m.userId, m]));
    const enriched = txns
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 50)
      .map(t => ({
        ...t,
        memberName: memberMap[t.userId]?.displayName ?? "Member",
        memberColor: memberMap[t.userId]?.avatarColor ?? "#00D4A0",
        isOwn: t.userId === userId,
      }));

    res.json(enriched);
    return;
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch group feed" });
    return;
  }
});

router.delete("/groups/leave", async (req, res) => {
  try {
    const userId = getUserId(req);
    const [membership] = await db.select().from(groupMembersTable).where(eq(groupMembersTable.userId, userId));
    if (!membership) {
      res.status(404).json({ error: "Not in a group" });
      return;
    }

    const [group] = await db.select().from(groupsTable).where(eq(groupsTable.id, membership.groupId));
    if (group?.ownerId === userId) {
      await db.delete(groupMembersTable).where(eq(groupMembersTable.groupId, membership.groupId));
      await db.delete(groupsTable).where(eq(groupsTable.id, membership.groupId));
    } else {
      await db.delete(groupMembersTable).where(eq(groupMembersTable.id, membership.id));
    }
    res.json({ ok: true });
    return;
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to leave group" });
    return;
  }
});

export default router;
