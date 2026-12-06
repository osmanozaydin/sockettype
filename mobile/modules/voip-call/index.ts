import { requireOptionalNativeModule, type EventSubscription } from "expo";

export type VoipEvent =
  | { type: "token"; token: string }
  | { type: "incoming"; key: string; callerName: string; callerId: string }
  | { type: "answer"; key: string }
  | { type: "end"; key: string; answered: boolean; remote: boolean }
  | { type: "mute"; key: string; muted: boolean }
  | { type: "audio"; active: boolean };

type Native = {
  register(): Promise<string | null>;
  drainEvents(): Promise<VoipEvent[]>;
  activeCalls(): Promise<{ key: string; answered: boolean; outgoing: boolean; callerName: string }[]>;
  reportIncoming(key: string, name: string, handle: string): Promise<void>;
  startOutgoing(key: string, name: string, handle: string): Promise<void>;
  connected(key: string): Promise<void>;
  answer(key: string): Promise<void>;
  end(key: string, reason: string): Promise<void>;
  addListener(event: "onVoipEvent", fn: (e: VoipEvent) => void): EventSubscription;
};

/** iOS'ta PushKit + CallKit köprüsü; diğer platformlarda (ya da eski build'lerde) null. */
export const VoipCall = requireOptionalNativeModule<Native>("VoipCall");
