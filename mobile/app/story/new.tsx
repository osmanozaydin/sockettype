import { Feather } from "@expo/vector-icons";
import { compressImage, STORY_VIDEO_BITRATE } from "@/src/lib/media";
import {
  CameraView,
  useCameraPermissions,
  useMicrophonePermissions,
  type CameraType,
  type FlashMode,
} from "expo-camera";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type GestureResponderEvent,
  type PanResponderGestureState,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api } from "@/src/api/client";
import type { SocialUser, StoryOverlay } from "@/src/api/types";
import { Avatar } from "@/src/components/social/Avatar";
import {
  LocationSheet,
  MentionSheet,
  type LocationPick,
} from "@/src/components/story/StickerSheets";
import { StoryMedia } from "@/src/components/story/StoryMedia";
import { StoryOverlayView } from "@/src/components/story/StoryOverlayView";
import { StoryTextEditor, type TextDraft } from "@/src/components/story/StoryTextEditor";
import { useAuth } from "@/src/context/AuthContext";
import { colors } from "@/src/theme";

const MAX_VIDEO_SEC = 30;
const MAX_GALLERY_VIDEO_SEC = 60;
const BOTTOM_BAR = 84;

type Media = { uri: string; type: "image" | "video"; mimeType: string };

type Active = {
  id: string;
  touches: number;
  baseX: number;
  baseY: number;
  baseDx: number;
  baseDy: number;
  startDist: number;
  startAngle: number;
  startSize: number;
  startRotation: number;
  moved: boolean;
};

function mimeFromUri(uri: string, type: "image" | "video", fallback?: string | null) {
  const ext = uri.split("?")[0].split(".").pop()?.toLowerCase();
  const map: Record<string, string> = {
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
    webp: "image/webp",
    gif: "image/gif",
    mp4: "video/mp4",
    m4v: "video/mp4",
    mov: "video/quicktime",
  };
  return map[ext ?? ""] ?? fallback ?? (type === "video" ? "video/mp4" : "image/jpeg");
}

const newId = () => Math.random().toString(36).slice(2, 10);
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

function touchGeometry(e: GestureResponderEvent) {
  const [a, b] = e.nativeEvent.touches;
  const dx = b.pageX - a.pageX;
  const dy = b.pageY - a.pageY;
  return { dist: Math.hypot(dx, dy), angle: (Math.atan2(dy, dx) * 180) / Math.PI };
}

/** Instagram tarzı hikaye oluşturucu: kamera/galeri → düzenleyici (yazı, konum, etiket) → paylaş. */
export default function NewStoryScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { width, height } = useWindowDimensions();

  // 9:16 kare: ekrana sığan en büyük boy, altta paylaş çubuğu için yer kalır
  const availH = height - insets.top - insets.bottom - BOTTOM_BAR - 8;
  const frameW = Math.min(width, (availH * 9) / 16);
  const frameH = (frameW * 16) / 9;

  const [media, setMedia] = useState<Media | null>(null);
  const [overlays, setOverlays] = useState<StoryOverlay[]>([]);
  const [sizes, setSizes] = useState<Record<string, { w: number; h: number }>>({});
  const [textDraft, setTextDraft] = useState<TextDraft | null>(null);
  const [sheet, setSheet] = useState<"location" | "mention" | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overTrash, setOverTrash] = useState(false);
  const [muted, setMuted] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) router.replace("/auth");
  }, [user, router]);

  // PanResponder bir kez oluşturulur; güncel değerleri ref'lerden okur
  const overlaysRef = useRef(overlays);
  const sizesRef = useRef(sizes);
  const frameRef = useRef({ w: frameW, h: frameH });
  const activeRef = useRef<Active | null>(null);
  const overTrashRef = useRef(false);
  useEffect(() => {
    overlaysRef.current = overlays;
    sizesRef.current = sizes;
    frameRef.current = { w: frameW, h: frameH };
  }, [overlays, sizes, frameW, frameH]);

  const onMeasure = useCallback((id: string, size: { w: number; h: number }) => {
    setSizes((prev) => ({ ...prev, [id]: size }));
  }, []);

  const openTextEditor = useCallback((existing?: StoryOverlay) => {
    if (existing && existing.type === "text") {
      setTextDraft({ id: existing.id, text: existing.text, color: existing.color, style: existing.style });
    } else {
      setTextDraft({ text: "", color: "#FFFFFF", style: "plain" });
    }
  }, []);

  // Ref'ler yalnızca dokunma olaylarında okunur, render sırasında değil
  // eslint-disable-next-line react-hooks/refs
  const [responder] = useState(() => {
    const hitTest = (px: number, py: number) => {
      const { w: W, h: H } = frameRef.current;
      const list = overlaysRef.current;
      for (let i = list.length - 1; i >= 0; i--) {
        const o = list[i];
        const s = sizesRef.current[o.id];
        if (!s) continue;
        if (Math.abs(px - o.x * W) <= s.w / 2 + 14 && Math.abs(py - o.y * H) <= s.h / 2 + 14) {
          return o;
        }
      }
      return null;
    };

    const update = (id: string, patch: Partial<StoryOverlay>) =>
      setOverlays((prev) =>
        prev.map((o) => (o.id === id ? ({ ...o, ...patch } as StoryOverlay) : o)),
      );

    const rebase = (e: GestureResponderEvent, g: PanResponderGestureState) => {
      const a = activeRef.current;
      if (!a) return;
      const o = overlaysRef.current.find((x) => x.id === a.id);
      if (!o) return;
      a.touches = e.nativeEvent.touches.length;
      a.baseX = o.x;
      a.baseY = o.y;
      a.baseDx = g.dx;
      a.baseDy = g.dy;
      a.startSize = o.size;
      a.startRotation = o.rotation;
      if (a.touches >= 2) {
        const geo = touchGeometry(e);
        a.startDist = geo.dist;
        a.startAngle = geo.angle;
      }
    };

    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e, g) => {
        const { locationX, locationY } = e.nativeEvent;
        const hit = hitTest(locationX, locationY);
        if (!hit) {
          activeRef.current = null;
          return;
        }
        activeRef.current = {
          id: hit.id,
          touches: 0,
          baseX: hit.x,
          baseY: hit.y,
          baseDx: 0,
          baseDy: 0,
          startDist: 1,
          startAngle: 0,
          startSize: hit.size,
          startRotation: hit.rotation,
          moved: false,
        };
        rebase(e, g);
        // Dokunulan katmanı en üste taşı
        setOverlays((prev) => [...prev.filter((o) => o.id !== hit.id), hit]);
      },
      onPanResponderMove: (e, g) => {
        const a = activeRef.current;
        if (!a) return;
        if (e.nativeEvent.touches.length !== a.touches) rebase(e, g);
        const { w: W, h: H } = frameRef.current;
        if (Math.abs(g.dx) + Math.abs(g.dy) > 6) {
          if (!a.moved) setDragId(a.id);
          a.moved = true;
        }
        if (a.touches >= 2) {
          const geo = touchGeometry(e);
          let rotation = a.startRotation + (geo.angle - a.startAngle);
          if (rotation > 180) rotation -= 360;
          if (rotation < -180) rotation += 360;
          update(a.id, {
            size: clamp((a.startSize * geo.dist) / Math.max(a.startDist, 1), 0.03, 0.2),
            rotation,
            x: clamp(a.baseX + (g.dx - a.baseDx) / W, 0, 1),
            y: clamp(a.baseY + (g.dy - a.baseDy) / H, 0, 1),
          });
          a.moved = true;
          return;
        }
        const x = clamp(a.baseX + (g.dx - a.baseDx) / W, 0, 1);
        const y = clamp(a.baseY + (g.dy - a.baseDy) / H, 0, 1);
        update(a.id, { x, y });
        const trash = y > 0.86 && Math.abs(x - 0.5) < 0.16;
        if (trash !== overTrashRef.current) {
          overTrashRef.current = trash;
          setOverTrash(trash);
        }
      },
      onPanResponderRelease: (e) => {
        const a = activeRef.current;
        activeRef.current = null;
        setDragId(null);
        if (overTrashRef.current && a) {
          setOverlays((prev) => prev.filter((o) => o.id !== a.id));
        } else if (a && !a.moved) {
          const o = overlaysRef.current.find((x) => x.id === a.id);
          if (o?.type === "text") openTextEditor(o);
        } else if (!a) {
          // Boş alana dokunmak yeni yazı açar
          const { locationY } = e.nativeEvent;
          if (locationY > 70) openTextEditor();
        }
        overTrashRef.current = false;
        setOverTrash(false);
      },
      onPanResponderTerminate: () => {
        activeRef.current = null;
        overTrashRef.current = false;
        setDragId(null);
        setOverTrash(false);
      },
    });
  });

  function finishText(draft: TextDraft) {
    setTextDraft(null);
    if (draft.id) {
      setOverlays((prev) =>
        draft.text
          ? prev.map((o) =>
              o.id === draft.id && o.type === "text"
                ? { ...o, text: draft.text, color: draft.color, style: draft.style }
                : o,
            )
          : prev.filter((o) => o.id !== draft.id),
      );
    } else if (draft.text) {
      setOverlays((prev) => [
        ...prev,
        {
          id: newId(),
          type: "text",
          text: draft.text,
          color: draft.color,
          style: draft.style,
          x: 0.5,
          y: 0.42,
          size: 0.075,
          rotation: 0,
        },
      ]);
    }
  }

  function addLocation(place: LocationPick) {
    setSheet(null);
    setOverlays((prev) => [
      ...prev.filter((o) => o.type !== "location"),
      {
        id: newId(),
        type: "location",
        label: place.label,
        lat: place.lat,
        lng: place.lng,
        x: 0.5,
        y: 0.62,
        size: 0.06,
        rotation: 0,
      },
    ]);
  }

  function addMention(u: SocialUser) {
    setSheet(null);
    setOverlays((prev) => [
      ...prev,
      {
        id: newId(),
        type: "mention",
        username: u.username,
        userId: u.id,
        x: 0.5,
        y: 0.72,
        size: 0.06,
        rotation: 0,
      },
    ]);
  }

  function discard() {
    const reset = () => {
      setMedia(null);
      setOverlays([]);
      setSizes({});
      setError(null);
    };
    if (!overlays.length) return reset();
    Alert.alert("Hikayeden vazgeç?", "Yaptığın düzenlemeler silinecek.", [
      { text: "Devam et", style: "cancel" },
      { text: "Vazgeç", style: "destructive", onPress: reset },
    ]);
  }

  async function share() {
    if (!media || sharing) return;
    setSharing(true);
    setError(null);
    try {
      // Fotoğraflar yüklemeden önce 1920 px / JPEG'e küçültülür
      const file =
        media.type === "image"
          ? await compressImage(media.uri, "story").catch(() => ({ uri: media.uri, mimeType: media.mimeType }))
          : { uri: media.uri, mimeType: media.mimeType };
      const { url } = await api.uploadFile({ uri: file.uri, mimeType: file.mimeType }, "stories");
      await api.createStory({
        mediaUrl: url,
        mediaType: media.type,
        overlays: overlays.map((o) => ({
          ...o,
          x: Number(o.x.toFixed(4)),
          y: Number(o.y.toFixed(4)),
          size: Number(o.size.toFixed(4)),
          rotation: Math.round(o.rotation),
        })),
      });
      router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Hikaye paylaşılamadı");
    } finally {
      setSharing(false);
    }
  }

  if (!user) return <View style={styles.root} />;

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <View
        style={[
          styles.frame,
          { width: frameW, height: frameH, marginTop: insets.top + 4 },
        ]}
      >
        {media ? (
          <>
            <StoryMedia uri={media.uri} type={media.type} muted={muted} />
            <View style={StyleSheet.absoluteFill} {...responder.panHandlers}>
              {overlays.map((o) => (
                <StoryOverlayView
                  key={o.id}
                  overlay={o}
                  frameWidth={frameW}
                  frameHeight={frameH}
                  measured={sizes[o.id]}
                  onMeasure={onMeasure}
                  dimmed={dragId === o.id && overTrash}
                />
              ))}
            </View>

            {dragId ? (
              <View style={styles.trashWrap} pointerEvents="none">
                <View style={[styles.trash, overTrash && styles.trashOn]}>
                  <Feather name="trash-2" size={overTrash ? 24 : 20} color="#fff" />
                </View>
              </View>
            ) : (
              <View style={styles.editTop}>
                <Pressable style={styles.roundBtn} onPress={discard} hitSlop={8}>
                  <Feather name="chevron-left" size={22} color="#fff" />
                </Pressable>
                <View style={styles.tools}>
                  {media.type === "video" ? (
                    <Pressable style={styles.roundBtn} onPress={() => setMuted((m) => !m)} hitSlop={6}>
                      <Feather name={muted ? "volume-x" : "volume-2"} size={18} color="#fff" />
                    </Pressable>
                  ) : null}
                  <Pressable
                    style={styles.roundBtn}
                    onPress={() => openTextEditor()}
                    accessibilityLabel="Yazı ekle"
                    hitSlop={6}
                  >
                    <Text style={styles.aa}>Aa</Text>
                  </Pressable>
                  <Pressable
                    style={styles.roundBtn}
                    onPress={() => setSheet("location")}
                    accessibilityLabel="Konum ekle"
                    hitSlop={6}
                  >
                    <Feather name="map-pin" size={18} color="#fff" />
                  </Pressable>
                  <Pressable
                    style={styles.roundBtn}
                    onPress={() => setSheet("mention")}
                    accessibilityLabel="Kişi etiketle"
                    hitSlop={6}
                  >
                    <Feather name="at-sign" size={18} color="#fff" />
                  </Pressable>
                </View>
              </View>
            )}
          </>
        ) : (
          <StoryCamera
            onClose={() => router.back()}
            onCaptured={(m) => {
              setError(null);
              setMedia(m);
            }}
            onError={setError}
          />
        )}
      </View>

      <View style={[styles.bottom, { paddingBottom: insets.bottom + 8 }]}>
        {error ? (
          <Text style={styles.error} numberOfLines={2}>
            {error}
          </Text>
        ) : null}
        {media ? (
          <Pressable
            style={[styles.shareBtn, sharing && { opacity: 0.7 }]}
            onPress={() => void share()}
            disabled={sharing}
          >
            <Avatar name={user.name} src={user.avatarUrl} size={26} />
            <Text style={styles.shareText}>Hikayene ekle</Text>
            {sharing ? (
              <ActivityIndicator size="small" color={colors.ink} />
            ) : (
              <Feather name="chevron-right" size={18} color={colors.ink} />
            )}
          </Pressable>
        ) : null}
      </View>

      {textDraft ? <StoryTextEditor initial={textDraft} onDone={finishText} /> : null}

      <LocationSheet
        visible={sheet === "location"}
        onClose={() => setSheet(null)}
        onPick={addLocation}
      />
      <MentionSheet
        visible={sheet === "mention"}
        onClose={() => setSheet(null)}
        onPick={addMention}
      />
    </View>
  );
}

/** Uygulama içi kamera: fotoğraf / video modu, ön-arka kamera, flaş, galeri. */
function StoryCamera({
  onClose,
  onCaptured,
  onError,
}: {
  onClose: () => void;
  onCaptured: (media: Media) => void;
  onError: (message: string | null) => void;
}) {
  const cameraRef = useRef<CameraView>(null);
  const [camPerm, requestCam] = useCameraPermissions();
  const [micPerm, requestMic] = useMicrophonePermissions();
  const [facing, setFacing] = useState<CameraType>("back");
  const [flash, setFlash] = useState<FlashMode>("off");
  const [mode, setMode] = useState<"picture" | "video">("picture");
  const [ready, setReady] = useState(false);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!recording) return;
    const started = Date.now();
    const t = setInterval(() => setSeconds(Math.floor((Date.now() - started) / 1000)), 250);
    return () => clearInterval(t);
  }, [recording]);

  async function switchMode(next: "picture" | "video") {
    if (recording || next === mode) return;
    if (next === "video" && !micPerm?.granted) await requestMic();
    setReady(false);
    setMode(next);
  }

  async function shutter() {
    const cam = cameraRef.current;
    if (!cam || !ready || busy) return;
    onError(null);
    if (mode === "picture") {
      setBusy(true);
      try {
        const photo = await cam.takePictureAsync({ quality: 0.85 });
        if (photo?.uri) {
          onCaptured({ uri: photo.uri, type: "image", mimeType: mimeFromUri(photo.uri, "image") });
        }
      } catch {
        onError("Fotoğraf çekilemedi");
      } finally {
        setBusy(false);
      }
      return;
    }
    if (recording) {
      cam.stopRecording();
      return;
    }
    setSeconds(0);
    setRecording(true);
    try {
      // codec verilmesi iOS'ta videoBitrate'in uygulanması için gerekli
      const video = await cam.recordAsync({ maxDuration: MAX_VIDEO_SEC, codec: "avc1" });
      if (video?.uri) {
        onCaptured({ uri: video.uri, type: "video", mimeType: mimeFromUri(video.uri, "video") });
      }
    } catch {
      onError("Video kaydedilemedi");
    } finally {
      setRecording(false);
    }
  }

  async function pickFromLibrary() {
    onError(null);
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      onError("Galeri izni gerekli");
      return;
    }
    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images", "videos"],
      quality: 0.85,
      videoMaxDuration: MAX_GALLERY_VIDEO_SEC,
      // Telefon videoları (4K/HDR) sunucu sınırını aşıyor: 960x540 H.264'e dönüştür
      videoExportPreset: ImagePicker.VideoExportPreset.H264_960x540,
      videoQuality: ImagePicker.UIImagePickerControllerQualityType.Medium,
    });
    const asset = picked.canceled ? null : picked.assets[0];
    if (!asset) return;
    const type = asset.type === "video" ? "video" : "image";
    if (type === "video" && asset.duration && asset.duration / 1000 > MAX_GALLERY_VIDEO_SEC + 1) {
      onError(`Video en fazla ${MAX_GALLERY_VIDEO_SEC} saniye olabilir`);
      return;
    }
    // Görseller paylaşırken küçültülür; yalnızca dönüştürülmüş videonun boyutu kontrol edilir
    if (type === "video" && asset.fileSize && asset.fileSize > 60 * 1024 * 1024) {
      onError("Video çok büyük. Daha kısa bir video seç (en fazla 60 MB).");
      return;
    }
    onCaptured({ uri: asset.uri, type, mimeType: mimeFromUri(asset.uri, type, asset.mimeType) });
  }

  const granted = camPerm?.granted;

  return (
    <View style={StyleSheet.absoluteFill}>
      {granted ? (
        <CameraView
          ref={cameraRef}
          style={StyleSheet.absoluteFill}
          facing={facing}
          flash={flash}
          mode={mode}
          mute={mode === "video" && !micPerm?.granted}
          videoQuality="720p"
          videoBitrate={STORY_VIDEO_BITRATE}
          mirror={facing === "front"}
          onCameraReady={() => setReady(true)}
          onMountError={() => onError("Kamera açılamadı")}
        />
      ) : (
        <View style={styles.permBox}>
          <Feather name="camera" size={28} color="#fff" />
          <Text style={styles.permTitle}>Kamerayla hikaye çek</Text>
          <Text style={styles.permCopy}>
            Fotoğraf ve video çekmek için kamera izni ver ya da galeriden seç.
          </Text>
          {camPerm && !camPerm.canAskAgain ? (
            <Text style={styles.permCopy}>İzni Ayarlar uygulamasından açabilirsin.</Text>
          ) : (
            <Pressable style={styles.permBtn} onPress={() => void requestCam()}>
              <Text style={styles.permBtnText}>Kameraya izin ver</Text>
            </Pressable>
          )}
        </View>
      )}

      <View style={styles.camTop}>
        <Pressable style={styles.roundBtn} onPress={onClose} hitSlop={8} accessibilityLabel="Kapat">
          <Feather name="x" size={22} color="#fff" />
        </Pressable>
        {recording ? (
          <View style={styles.recBadge}>
            <View style={styles.recDot} />
            <Text style={styles.recText}>
              0:{String(seconds).padStart(2, "0")} / 0:{MAX_VIDEO_SEC}
            </Text>
          </View>
        ) : granted ? (
          <Pressable
            style={styles.roundBtn}
            onPress={() => setFlash((f) => (f === "off" ? "on" : f === "on" ? "auto" : "off"))}
            hitSlop={8}
            accessibilityLabel="Flaş"
          >
            <Feather name={flash === "off" ? "zap-off" : "zap"} size={18} color="#fff" />
            {flash === "auto" ? <Text style={styles.flashAuto}>A</Text> : null}
          </Pressable>
        ) : (
          <View style={{ width: 38 }} />
        )}
      </View>

      <View style={styles.camBottom}>
        <View style={styles.modes}>
          {(
            [
              ["picture", "FOTOĞRAF"],
              ["video", "VİDEO"],
            ] as const
          ).map(([id, label]) => (
            <Pressable key={id} onPress={() => void switchMode(id)} hitSlop={8} disabled={!granted}>
              <Text style={[styles.mode, mode === id && styles.modeOn]}>{label}</Text>
            </Pressable>
          ))}
        </View>
        <View style={styles.shutterRow}>
          <Pressable
            style={styles.sideBtn}
            onPress={() => void pickFromLibrary()}
            disabled={recording}
            accessibilityLabel="Galeriden seç"
          >
            <Feather name="image" size={22} color="#fff" />
          </Pressable>
          <Pressable
            onPress={() => void shutter()}
            disabled={!granted || !ready || busy}
            style={[styles.shutter, (!granted || !ready) && { opacity: 0.45 }]}
            accessibilityLabel={mode === "picture" ? "Fotoğraf çek" : recording ? "Kaydı durdur" : "Video kaydet"}
          >
            <View
              style={[
                styles.shutterInner,
                mode === "video" && { backgroundColor: "#F2545B" },
                recording && styles.shutterRec,
              ]}
            />
          </Pressable>
          <Pressable
            style={styles.sideBtn}
            onPress={() => {
              setReady(false);
              setFacing((f) => (f === "back" ? "front" : "back"));
            }}
            disabled={recording || !granted}
            accessibilityLabel="Kamerayı çevir"
          >
            <Feather name="refresh-cw" size={20} color="#fff" />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#000", alignItems: "center" },
  frame: { borderRadius: 16, overflow: "hidden", backgroundColor: "#111" },
  editTop: {
    position: "absolute",
    top: 12,
    left: 12,
    right: 12,
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },
  tools: { gap: 10, alignItems: "center", flexDirection: "row" },
  roundBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.38)",
  },
  aa: { color: "#fff", fontWeight: "800", fontSize: 16 },
  trashWrap: { position: "absolute", left: 0, right: 0, bottom: 26, alignItems: "center" },
  trash: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.8)",
    backgroundColor: "rgba(0,0,0,0.35)",
  },
  trashOn: { width: 64, height: 64, borderRadius: 32, backgroundColor: "#CF3D36", borderColor: "#CF3D36" },
  bottom: {
    width: "100%",
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 10,
    alignItems: "flex-end",
    justifyContent: "flex-start",
    gap: 8,
  },
  error: { alignSelf: "stretch", color: "#FF8A8A", fontWeight: "600", textAlign: "center" },
  shareBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    height: 46,
    paddingLeft: 8,
    paddingRight: 14,
    borderRadius: 23,
    backgroundColor: "#fff",
  },
  shareText: { color: colors.ink, fontWeight: "700", fontSize: 15 },
  camTop: {
    position: "absolute",
    top: 12,
    left: 12,
    right: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  flashAuto: { position: "absolute", right: 7, bottom: 6, color: "#fff", fontSize: 9, fontWeight: "800" },
  recBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 30,
    paddingHorizontal: 12,
    borderRadius: 15,
    backgroundColor: "rgba(0,0,0,0.45)",
  },
  recDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "#F2545B" },
  recText: { color: "#fff", fontWeight: "700", fontVariant: ["tabular-nums"] },
  camBottom: { position: "absolute", left: 0, right: 0, bottom: 18, alignItems: "center", gap: 14 },
  modes: { flexDirection: "row", gap: 22 },
  mode: { color: "rgba(255,255,255,0.6)", fontWeight: "700", fontSize: 12.5, letterSpacing: 0.8 },
  modeOn: { color: "#fff" },
  shutterRow: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 28,
  },
  sideBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.38)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.35)",
  },
  shutter: {
    width: 78,
    height: 78,
    borderRadius: 39,
    borderWidth: 4,
    borderColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
  },
  shutterInner: { width: 62, height: 62, borderRadius: 31, backgroundColor: "#fff" },
  shutterRec: { width: 30, height: 30, borderRadius: 7 },
  permBox: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
    padding: 28,
    gap: 10,
  },
  permTitle: { color: "#fff", fontWeight: "700", fontSize: 18 },
  permCopy: { color: "rgba(255,255,255,0.7)", textAlign: "center", lineHeight: 20 },
  permBtn: {
    marginTop: 6,
    height: 42,
    paddingHorizontal: 18,
    borderRadius: 21,
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
  },
  permBtnText: { color: colors.ink, fontWeight: "700" },
});
