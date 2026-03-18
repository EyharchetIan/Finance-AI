import React, { createContext, useContext, useState, ReactNode } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";

interface Transaction {
  id: number;
  userId: string;
  merchant: string;
  amount: number;
  category: string;
  date: string;
  type: "expense" | "income";
  note?: string | null;
  isRecurring?: boolean;
  tags?: string | null;
  cardId?: number | null;
}

interface Goal {
  id: number;
  title: string;
  targetAmount: number;
  currentAmount: number;
  targetDate: string;
  priority: "low" | "medium" | "high";
  emoji: string;
  color?: string | null;
  weeklyTarget: number;
  monthlyTarget: number;
}

interface BudgetSummary {
  totalIncome: number;
  totalSpending: number;
  remaining: number;
  categoryBreakdown: Array<{ category: string; budgeted: number; spent: number }>;
  monthlyIncomeBudget: number;
}

interface FinanceContextValue {
  transactions: Transaction[];
  goals: Goal[];
  budget: BudgetSummary | null;
  isLoading: boolean;
  addTransaction: (data: any) => Promise<void>;
  deleteTransaction: (id: number) => Promise<void>;
  addGoal: (data: any) => Promise<void>;
  updateGoal: (id: number, data: any) => Promise<void>;
  deleteGoal: (id: number) => Promise<void>;
  refetchAll: () => void;
  healthScore: number;
  totalNetWorth: number;
  monthlySpending: number;
  topCategories: Array<{ category: string; amount: number; percent: number }>;
  activeCardId: number | null;
  setActiveCardId: (id: number | null) => void;
  filteredTransactions: Transaction[];
}

const FinanceContext = createContext<FinanceContextValue>({} as FinanceContextValue);

export function FinanceProvider({ children }: { children: ReactNode }) {
  const { token } = useAuth();
  const qc = useQueryClient();
  const [activeCardId, setActiveCardId] = useState<number | null>(null);

  const { data: transactions = [], isLoading: txnLoading, refetch: refetchTxns } = useQuery({
    queryKey: ["transactions", token],
    queryFn: () => api.transactions.list(token),
    enabled: true,
  });

  const { data: goals = [], isLoading: goalsLoading, refetch: refetchGoals } = useQuery({
    queryKey: ["goals", token],
    queryFn: () => api.goals.list(token),
  });

  const { data: budget, isLoading: budgetLoading, refetch: refetchBudget } = useQuery({
    queryKey: ["budget", token],
    queryFn: () => api.budget.get(token),
  });

  const addTxnMutation = useMutation({
    mutationFn: (data: any) => api.transactions.create(data, token),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["transactions"] });
      qc.invalidateQueries({ queryKey: ["budget"] });
    },
  });

  const deleteTxnMutation = useMutation({
    mutationFn: (id: number) => api.transactions.delete(id, token),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["transactions"] });
      qc.invalidateQueries({ queryKey: ["budget"] });
    },
  });

  const addGoalMutation = useMutation({
    mutationFn: (data: any) => api.goals.create(data, token),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["goals"] }),
  });

  const updateGoalMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: any }) => api.goals.update(id, data, token),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["goals"] }),
  });

  const deleteGoalMutation = useMutation({
    mutationFn: (id: number) => api.goals.delete(id, token),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["goals"] }),
  });

  const allTxns = transactions as Transaction[];

  const filteredTransactions = activeCardId
    ? allTxns.filter(t => t.cardId === activeCardId)
    : allTxns;

  const now = new Date();
  const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();

  const currentMonthTxns = filteredTransactions.filter(t => t.date >= currentMonthStart);

  const monthlySpending = currentMonthTxns
    .filter(t => t.type === "expense")
    .reduce((a, t) => a + t.amount, 0);

  const totalNetWorth = allTxns
    .filter(t => t.type === "income")
    .reduce((a, t) => a + t.amount, 0) - allTxns.filter(t => t.type === "expense").reduce((a, t) => a + t.amount, 0);

  const categoryMap: Record<string, number> = {};
  currentMonthTxns.filter(t => t.type === "expense").forEach(t => {
    categoryMap[t.category] = (categoryMap[t.category] || 0) + t.amount;
  });
  const topCategories = Object.entries(categoryMap)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 5)
    .map(([category, amount]) => ({
      category,
      amount,
      percent: monthlySpending > 0 ? (amount / monthlySpending) * 100 : 0,
    }));

  const totalGoalProgress = goals.length > 0
    ? (goals as Goal[]).reduce((a, g) => a + (g.currentAmount / Math.max(g.targetAmount, 1)), 0) / goals.length
    : 0;

  const healthScore = Math.min(100, Math.round(
    (budget?.remaining ?? 0) > 0 ? 60 + totalGoalProgress * 40 : 30 + totalGoalProgress * 30
  ));

  function refetchAll() {
    refetchTxns();
    refetchGoals();
    refetchBudget();
  }

  return (
    <FinanceContext.Provider value={{
      transactions: allTxns,
      goals: goals as Goal[],
      budget: budget ?? null,
      isLoading: txnLoading || goalsLoading,
      addTransaction: async (data) => { await addTxnMutation.mutateAsync(data); },
      deleteTransaction: async (id) => { await deleteTxnMutation.mutateAsync(id); },
      addGoal: async (data) => { await addGoalMutation.mutateAsync(data); },
      updateGoal: async (id, data) => { await updateGoalMutation.mutateAsync({ id, data }); },
      deleteGoal: async (id) => { await deleteGoalMutation.mutateAsync(id); },
      refetchAll,
      healthScore,
      totalNetWorth,
      monthlySpending,
      topCategories,
      activeCardId,
      setActiveCardId,
      filteredTransactions,
    }}>
      {children}
    </FinanceContext.Provider>
  );
}

export function useFinance() {
  return useContext(FinanceContext);
}
