import React from "react";
import { View, StyleSheet, ViewStyle } from "react-native";
import Colors from "@/constants/colors";

interface Props {
  children: React.ReactNode;
  style?: ViewStyle;
  variant?: "default" | "highlight" | "dark";
}

export function GradientCard({ children, style, variant = "default" }: Props) {
  const bg = variant === "highlight" ? Colors.primary : variant === "dark" ? Colors.cardDarker : Colors.card;
  return (
    <View style={[styles.card, { backgroundColor: bg }, style]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
  },
});
