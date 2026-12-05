import { ProfileForm } from "@/src/components/account/ProfileForm";
import { SettingsScreen } from "@/src/components/SettingsScreen";

/** Hesap ve ST Sosyal profili tek yerde: ProfileView'daki "Düzenle" de bu formu açar. */
export default function ProfileSettings() {
  return (
    <SettingsScreen>
      <ProfileForm />
    </SettingsScreen>
  );
}
