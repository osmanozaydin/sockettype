import type { ReactNode } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors } from "@/src/theme";
import { glassTabClearance } from "@/src/theme/layout";

type Props = {
  children: ReactNode;
  scroll?: boolean;
};

/** Shared padding so settings content clears the stack header + glass tab bar. */
export function SettingsScreen({ children, scroll = true }: Props) {
  const insets = useSafeAreaInsets();
  const padBottom = glassTabClearance(insets, 16);

  if (!scroll) {
    return (
      <View
        style={[
          styles.root,
          { paddingTop: 12, paddingBottom: padBottom },
        ]}
      >
        {children}
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={{
        paddingHorizontal: 16,
        paddingTop: 12,
        paddingBottom: padBottom,
      }}
      keyboardShouldPersistTaps="handled"
      contentInsetAdjustmentBehavior="automatic"
      automaticallyAdjustKeyboardInsets
    >
      {children}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
});
