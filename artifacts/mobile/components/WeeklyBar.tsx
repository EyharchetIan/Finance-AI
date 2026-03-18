import React from "react";
import { View, Text, StyleSheet, Dimensions } from "react-native";
import Svg, { Rect, Line, Text as SvgText } from "react-native-svg";
import Colors from "@/constants/colors";

export interface DayBar {
  day: string;
  amount: number;
  isToday?: boolean;
}

interface Props {
  data: DayBar[];
  height?: number;
}

export function WeeklyBar({ data, height = 110 }: Props) {
  const containerWidth = Dimensions.get("window").width - 88;
  const barCount = data.length;
  const maxVal = Math.max(...data.map(d => d.amount), 1);
  const barW = Math.min(28, (containerWidth / barCount) - 8);
  const gap = (containerWidth - barCount * barW) / (barCount + 1);
  const chartH = height - 24;

  return (
    <View>
      <Svg width={containerWidth} height={height}>
        {data.map((d, i) => {
          const barH = Math.max(4, (d.amount / maxVal) * chartH);
          const x = gap + i * (barW + gap);
          const y = chartH - barH;
          return (
            <React.Fragment key={i}>
              <Rect
                x={x} y={y} width={barW} height={barH}
                rx={6} ry={6}
                fill={d.isToday ? Colors.primary : `${Colors.primary}55`}
              />
              <SvgText
                x={x + barW / 2} y={height - 4}
                textAnchor="middle"
                fontSize={9}
                fontFamily="Inter_500Medium"
                fill={d.isToday ? Colors.primary : Colors.textMuted}
              >
                {d.day}
              </SvgText>
            </React.Fragment>
          );
        })}
      </Svg>
    </View>
  );
}

export function buildWeeklyData(transactions: any[]): DayBar[] {
  const today = new Date();
  const days: DayBar[] = [];
  const DAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  for (let i = 6; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const isToday = i === 0;

    const dayTotal = transactions
      .filter(t => t.type !== "income" && t.date?.slice(0, 10) === key)
      .reduce((sum: number, t: any) => sum + Math.abs(Number(t.amount)), 0);

    days.push({ day: DAY_SHORT[d.getDay()], amount: dayTotal, isToday });
  }
  return days;
}
