import { ActionSheetIOS, Alert, Platform } from "react-native";
import { api } from "@/src/api/client";

/** iOS'ta ActionSheet, Android'de Alert ile seçenek listesi. */
export function showOptions(
  title: string,
  options: Array<{ label: string; destructive?: boolean; onPress: () => void }>,
) {
  if (Platform.OS === "ios") {
    const labels = [...options.map((o) => o.label), "Vazgeç"];
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title,
        options: labels,
        cancelButtonIndex: labels.length - 1,
        destructiveButtonIndex: options
          .map((o, i) => (o.destructive ? i : -1))
          .filter((i) => i >= 0),
      },
      (i) => {
        if (i < options.length) options[i].onPress();
      },
    );
    return;
  }
  Alert.alert(title, undefined, [
    ...options.map((o) => ({
      text: o.label,
      style: o.destructive ? ("destructive" as const) : ("default" as const),
      onPress: o.onPress,
    })),
    { text: "Vazgeç", style: "cancel" as const },
  ]);
}

export function confirmBlock(user: { id: string; username: string }, onDone: () => void) {
  Alert.alert(
    `@${user.username} engellensin mi?`,
    "Birbirinizin gönderilerini, hikayelerini ve mesajlarını göremezsiniz; karşılıklı takip kaldırılır.",
    [
      { text: "Vazgeç", style: "cancel" },
      {
        text: "Engelle",
        style: "destructive",
        onPress: () => {
          api
            .setBlocked(user.id, true)
            .then(onDone)
            .catch((e) => Alert.alert("Engellenemedi", e instanceof Error ? e.message : "Hata"));
        },
      },
    ],
  );
}

