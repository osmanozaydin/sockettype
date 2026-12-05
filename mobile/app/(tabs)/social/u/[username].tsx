import { useLocalSearchParams } from "expo-router";
import { ProfileView } from "@/src/components/social/ProfileView";

export default function SocialUserProfileScreen() {
  const { username } = useLocalSearchParams<{ username: string }>();
  return <ProfileView username={String(username ?? "")} showBack />;
}
