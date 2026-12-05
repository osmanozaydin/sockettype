import * as ImagePicker from "expo-image-picker";
import { api } from "@/src/api/client";
import { compressImage } from "@/src/lib/media";

/**
 * Galeriden kare kırpılmış bir profil fotoğrafı seçer ve yükler.
 * Kullanıcı vazgeçerse null döner.
 */
export async function pickAndUploadAvatar(): Promise<string | null> {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) throw new Error("Galeri izni gerekli");
  const picked = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    quality: 0.7,
    allowsEditing: true,
    aspect: [1, 1],
  });
  const asset = picked.canceled ? null : picked.assets[0];
  if (!asset) return null;
  // 640 px JPEG'e küçült (HEIC vb. de JPEG olur)
  const file = await compressImage(asset.uri, "avatar");
  const { url } = await api.uploadFile({ uri: file.uri, mimeType: file.mimeType }, "avatars");
  return url;
}
