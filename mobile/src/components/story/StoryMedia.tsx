import { useEventListener } from "expo";
import { useVideoPlayer, VideoView } from "expo-video";
import { useEffect } from "react";
import { Image, StyleSheet } from "react-native";

/** Hikaye medyası: 9:16 kareyi tamamen dolduran (cover) görsel ya da video. */
export function StoryMedia({
  uri,
  type,
  paused = false,
  muted = false,
  loop = true,
  onReady,
  onEnd,
}: {
  uri: string;
  type: "image" | "video";
  paused?: boolean;
  muted?: boolean;
  loop?: boolean;
  /** Video için süre (sn), görsel için 0 */
  onReady?: (durationSec: number) => void;
  onEnd?: () => void;
}) {
  if (type === "video") {
    return (
      <StoryVideo
        key={uri}
        uri={uri}
        paused={paused}
        muted={muted}
        loop={loop}
        onReady={onReady}
        onEnd={onEnd}
      />
    );
  }
  return (
    <Image
      source={{ uri }}
      style={StyleSheet.absoluteFill}
      resizeMode="cover"
      onLoad={() => onReady?.(0)}
      onError={() => onReady?.(0)}
      alt=""
    />
  );
}

function StoryVideo({
  uri,
  paused,
  muted,
  loop,
  onReady,
  onEnd,
}: {
  uri: string;
  paused: boolean;
  muted: boolean;
  loop: boolean;
  onReady?: (durationSec: number) => void;
  onEnd?: () => void;
}) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = loop;
    p.muted = muted;
    p.play();
  });

  useEventListener(player, "statusChange", ({ status }) => {
    if (status === "readyToPlay") onReady?.(player.duration || 0);
    if (status === "error") onReady?.(0);
  });
  useEventListener(player, "playToEnd", () => onEnd?.());

  useEffect(() => {
    // expo-video oynatıcısı imperatif bir nesnedir; ses durumu bu şekilde güncellenir
    // eslint-disable-next-line react-hooks/immutability
    player.muted = muted;
  }, [player, muted]);

  useEffect(() => {
    if (paused) player.pause();
    else player.play();
  }, [player, paused]);

  return (
    <VideoView
      player={player}
      style={StyleSheet.absoluteFill}
      contentFit="cover"
      nativeControls={false}
    />
  );
}
