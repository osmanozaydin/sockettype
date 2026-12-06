import ExpoModulesCore

public class VoipCallModule: Module {
  public func definition() -> ModuleDefinition {
    Name("VoipCall")

    Events("onVoipEvent")

    OnStartObserving("onVoipEvent") {
      VoipCallCenter.shared.listener = { [weak self] body in
        self?.sendEvent("onVoipEvent", body.mapValues { $0 as Any? })
      }
    }

    OnStopObserving("onVoipEvent") {
      VoipCallCenter.shared.listener = nil
    }

    AsyncFunction("register") { () -> String? in
      VoipCallCenter.shared.registerVoip()
      return VoipCallCenter.shared.token
    }.runOnQueue(.main)

    AsyncFunction("drainEvents") { () -> [[String: Any]] in
      VoipCallCenter.shared.drain()
    }.runOnQueue(.main)

    AsyncFunction("activeCalls") { () -> [[String: Any]] in
      VoipCallCenter.shared.activeCalls()
    }.runOnQueue(.main)

    AsyncFunction("reportIncoming") { (key: String, name: String, handle: String) in
      VoipCallCenter.shared.reportIncoming(key: key, name: name, handle: handle)
    }.runOnQueue(.main)

    AsyncFunction("startOutgoing") { (key: String, name: String, handle: String) in
      VoipCallCenter.shared.startOutgoing(key: key, name: name, handle: handle)
    }.runOnQueue(.main)

    AsyncFunction("connected") { (key: String) in
      VoipCallCenter.shared.connected(key: key)
    }.runOnQueue(.main)

    AsyncFunction("answer") { (key: String) in
      VoipCallCenter.shared.answer(key: key)
    }.runOnQueue(.main)

    AsyncFunction("end") { (key: String, reason: String) in
      VoipCallCenter.shared.end(key: key, reason: reason)
    }.runOnQueue(.main)
  }
}
