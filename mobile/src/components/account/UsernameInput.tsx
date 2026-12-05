import { Feather } from "@expo/vector-icons";
import { ActivityIndicator, StyleSheet, Text, TextInput, View } from "react-native";
import { colors, mono, radius } from "@/src/theme";
import { cleanUsername, type UsernameStatus } from "./useUsernameCheck";

export function UsernameInput({
  value,
  onChange,
  status,
  inputStyle,
}: {
  value: string;
  onChange: (v: string) => void;
  status: UsernameStatus;
  inputStyle?: object;
}) {
  return (
    <View>
      <View style={styles.wrap}>
        <Text style={styles.at}>@</Text>
        <TextInput
          value={value}
          onChangeText={(v) => onChange(cleanUsername(v))}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="username-new"
          textContentType="username"
          maxLength={24}
          placeholder="kullaniciadi"
          placeholderTextColor={colors.faint}
          style={[styles.input, inputStyle]}
        />
        <View style={styles.state}>
          {status.state === "checking" ? (
            <ActivityIndicator size="small" color={colors.faint} />
          ) : status.state === "ok" ? (
            <Feather name="check-circle" size={17} color={colors.teal} />
          ) : status.state === "error" ? (
            <Feather name="alert-circle" size={17} color={colors.danger} />
          ) : null}
        </View>
      </View>
      {status.state === "error" ? (
        <Text style={styles.error}>
          {status.message}
          {status.suggestion ? (
            <>
              {" · "}
              <Text style={styles.suggest} onPress={() => onChange(status.suggestion!)}>
                @{status.suggestion}
              </Text>{" "}
              uygun
            </>
          ) : null}
        </Text>
      ) : (
        <Text style={styles.hint}>ST Sosyal’de görünen adın · harf, rakam ve _</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    paddingLeft: 12,
  },
  at: { fontSize: 15, color: colors.faint, fontFamily: mono },
  input: {
    flex: 1,
    minHeight: 46,
    paddingHorizontal: 4,
    color: colors.ink,
    fontSize: 15,
    fontFamily: mono,
  },
  state: { width: 36, alignItems: "center" },
  hint: { marginTop: 5, fontSize: 12, color: colors.faint },
  error: { marginTop: 5, fontSize: 12.5, color: colors.danger },
  suggest: { fontWeight: "700", textDecorationLine: "underline" },
});
