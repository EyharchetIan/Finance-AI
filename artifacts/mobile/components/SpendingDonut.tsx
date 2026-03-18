import React from "react";
import { View, Text, StyleSheet } from "react-native";
import Svg, { Path, Circle, G } from "react-native-svg";
import Colors from "@/constants/colors";

interface Slice {
  label: string;
  value: number;
  color: string;
}

function polar(cx: number, cy: number, r: number, deg: number) {
  const rad = ((deg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function arcPath(cx: number, cy: number, r: number, startDeg: number, endDeg: number) {
  const s = polar(cx, cy, r, startDeg);
  const e = polar(cx, cy, r, endDeg);
  const large = endDeg - startDeg > 180 ? 1 : 0;
  return `M ${cx} ${cy} L ${s.x} ${s.y} A ${r} ${r} 0 ${large} 1 ${e.x} ${e.y} Z`;
}

interface Props {
  data: Slice[];
  total: number;
  size?: number;
}

export function SpendingDonut({ data, total, size = 170 }: Props) {
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.41;
  const innerR = size * 0.26;
  const filtered = data.filter(s => s.value > 0);

  if (!filtered.length || total <= 0) {
    return (
      <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
        <Svg width={size} height={size}>
          <Circle cx={cx} cy={cy} r={r} fill={Colors.border} />
          <Circle cx={cx} cy={cy} r={innerR} fill={Colors.card} />
        </Svg>
        <View style={[StyleSheet.absoluteFill, { alignItems: "center", justifyContent: "center" }]}>
          <Text style={{ fontFamily: "Inter_700Bold", fontSize: 13, color: Colors.textMuted, textAlign: "center" }}>No data{"\n"}yet</Text>
        </View>
      </View>
    );
  }

  let angle = -90;
  const slices = filtered.map(s => {
    const sweep = (s.value / total) * 360;
    const path = arcPath(cx, cy, r, angle, angle + (sweep < 360 ? sweep : 359.99));
    angle += sweep;
    return { ...s, path };
  });

  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        <G>
          {slices.map((s, i) => <Path key={i} d={s.path} fill={s.color} />)}
          <Circle cx={cx} cy={cy} r={innerR} fill={Colors.card} />
        </G>
      </Svg>
    </View>
  );
}

export function SpendingDonutLegend({ data, total }: { data: Slice[]; total: number }) {
  return (
    <View style={legendStyles.wrap}>
      {data.slice(0, 5).map(s => (
        <View key={s.label} style={legendStyles.row}>
          <View style={[legendStyles.dot, { backgroundColor: s.color }]} />
          <Text style={legendStyles.label} numberOfLines={1}>{s.label}</Text>
          <Text style={legendStyles.pct}>{total > 0 ? Math.round((s.value / total) * 100) : 0}%</Text>
        </View>
      ))}
    </View>
  );
}

const legendStyles = StyleSheet.create({
  wrap: { flex: 1, gap: 8, justifyContent: "center" },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  label: { flex: 1, fontFamily: "Inter_400Regular", fontSize: 12, color: Colors.textSecondary },
  pct: { fontFamily: "Inter_600SemiBold", fontSize: 12, color: Colors.text },
});
