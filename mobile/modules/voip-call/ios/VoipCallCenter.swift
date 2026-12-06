import AVFoundation
import CallKit
import CryptoKit
import Foundation
import PushKit
import UIKit

/// PushKit (VoIP push) + CallKit köprüsü.
/// Uygulama kapalıyken gelen VoIP push uygulamayı arka planda başlatır; çağrı hemen
/// CallKit'e bildirilir (iOS bunu zorunlu tutar), sistem arama ekranı görünür.
/// Kullanıcının eylemleri (cevapla / reddet / sessiz) JS tarafına olay olarak iletilir.
final class VoipCallCenter: NSObject, PKPushRegistryDelegate, CXProviderDelegate {
  static let shared = VoipCallCenter()

  private struct Entry {
    var key: String
    var outgoing: Bool
    var answered: Bool
    var callerId: String?
    var callerName: String
  }

  private let provider: CXProvider
  private let controller = CXCallController()
  private var registry: PKPushRegistry?
  private(set) var token: String?
  private var calls: [UUID: Entry] = [:]
  /// Uygulamanın kendi isteğiyle cevaplanan aramalar (olay geri yansıtılmasın)
  private var appAnswered = Set<UUID>()
  /// Yakında biten aramalar (geç gelen "cancel" push'larını tanımak için)
  private var recentlyEnded: [String: Date] = [:]
  private var queue: [[String: Any]] = []

  /// JS dinliyorsa olayları iletir; dinlemiyorsa kuyruğa alınır.
  var listener: (([String: Any]) -> Void)? {
    didSet { flush() }
  }

  private override init() {
    let config: CXProviderConfiguration
    if #available(iOS 14.0, *) {
      config = CXProviderConfiguration()
    } else {
      config = CXProviderConfiguration(localizedName: "SocketType")
    }
    config.supportsVideo = false
    config.maximumCallGroups = 1
    config.maximumCallsPerCallGroup = 1
    config.supportedHandleTypes = [.generic]
    config.includesCallsInRecents = true
    if let icon = UIImage(named: "CallKitIcon") {
      config.iconTemplateImageData = icon.pngData()
    }
    provider = CXProvider(configuration: config)
    super.init()
    provider.setDelegate(self, queue: nil)
  }

  // MARK: - Yardımcılar

  /// Aynı arama kimliği her zaman aynı UUID'yi üretir: push ve uygulama içi
  /// bildirim aynı çağrıyı iki kez göstermez.
  static func uuid(for key: String) -> UUID {
    var bytes = Array(Insecure.MD5.hash(data: Data(key.utf8)))
    bytes[6] = (bytes[6] & 0x0F) | 0x30
    bytes[8] = (bytes[8] & 0x3F) | 0x80
    let t = (bytes[0], bytes[1], bytes[2], bytes[3], bytes[4], bytes[5], bytes[6], bytes[7],
             bytes[8], bytes[9], bytes[10], bytes[11], bytes[12], bytes[13], bytes[14], bytes[15])
    return UUID(uuid: t)
  }

  private func onMain(_ block: @escaping () -> Void) {
    if Thread.isMainThread { block() } else { DispatchQueue.main.async(execute: block) }
  }

  private func emit(_ body: [String: Any]) {
    if let listener = listener {
      listener(body)
    } else {
      queue.append(body)
      if queue.count > 50 { queue.removeFirst(queue.count - 50) }
    }
  }

  private func flush() {
    guard let listener = listener, !queue.isEmpty else { return }
    let items = queue
    queue.removeAll()
    for item in items { listener(item) }
  }

  func drain() -> [[String: Any]] {
    let items = queue
    queue.removeAll()
    return items
  }

  private func markEnded(_ key: String) {
    let now = Date()
    recentlyEnded = recentlyEnded.filter { now.timeIntervalSince($0.value) < 300 }
    recentlyEnded[key] = now
  }

  private func configureAudioSession() {
    let session = AVAudioSession.sharedInstance()
    try? session.setCategory(.playAndRecord, mode: .voiceChat, options: [.allowBluetooth, .duckOthers])
  }

  /// react-native-webrtc'nin RTCAudioSession'ına CallKit ses oturumunu bildirir
  /// (bağımlılık eklemeden, çalışma zamanında).
  private func notifyWebRTC(_ selector: String, _ session: AVAudioSession) {
    guard let cls = NSClassFromString("RTCAudioSession") as? NSObject.Type else { return }
    let shared = cls.perform(NSSelectorFromString("sharedInstance"))?.takeUnretainedValue() as? NSObject
    _ = shared?.perform(NSSelectorFromString(selector), with: session)
  }

  // MARK: - PushKit

  func registerVoip() {
    onMain {
      guard self.registry == nil else {
        if let token = self.token { self.emit(["type": "token", "token": token]) }
        return
      }
      let r = PKPushRegistry(queue: .main)
      r.delegate = self
      r.desiredPushTypes = [.voIP]
      self.registry = r
    }
  }

  func pushRegistry(_ registry: PKPushRegistry, didUpdate pushCredentials: PKPushCredentials, for type: PKPushType) {
    guard type == .voIP else { return }
    let token = pushCredentials.token.map { String(format: "%02x", $0) }.joined()
    self.token = token
    emit(["type": "token", "token": token])
  }

  func pushRegistry(_ registry: PKPushRegistry, didInvalidatePushTokenFor type: PKPushType) {
    token = nil
  }

  func pushRegistry(
    _ registry: PKPushRegistry,
    didReceiveIncomingPushWith payload: PKPushPayload,
    for type: PKPushType,
    completion: @escaping () -> Void
  ) {
    let d = payload.dictionaryPayload
    let key = (d["callId"] as? String) ?? UUID().uuidString
    let kind = (d["kind"] as? String) ?? "incoming"
    let name = (d["callerName"] as? String) ?? "SocketType"
    let handle = (d["callerUsername"] as? String).map { "@\($0)" } ?? name
    let uuid = VoipCallCenter.uuid(for: key)

    // Zaten gösterilen arama: iptal ise kapat
    if calls[uuid] != nil {
      if kind == "cancel", calls[uuid]?.answered == false {
        calls.removeValue(forKey: uuid)
        markEnded(key)
        provider.reportCall(with: uuid, endedAt: nil, reason: .remoteEnded)
        emit(["type": "end", "key": key, "answered": false, "remote": true])
      }
      completion()
      return
    }

    // iOS her VoIP push için CallKit bildirimi ister; iptal geldiyse hemen kapatılır.
    let update = CXCallUpdate()
    update.remoteHandle = CXHandle(type: .generic, value: handle)
    update.localizedCallerName = name
    update.hasVideo = false
    update.supportsHolding = false
    update.supportsGrouping = false
    update.supportsUngrouping = false
    update.supportsDTMF = false
    let cancelled = kind == "cancel" || recentlyEnded[key] != nil
    if !cancelled {
      calls[uuid] = Entry(key: key, outgoing: false, answered: false, callerId: d["callerId"] as? String, callerName: name)
    }
    provider.reportNewIncomingCall(with: uuid, update: update) { error in
      self.onMain {
        if error != nil {
          self.calls.removeValue(forKey: uuid)
        } else if cancelled {
          self.provider.reportCall(with: uuid, endedAt: nil, reason: .remoteEnded)
        } else {
          self.emit(["type": "incoming", "key": key, "callerName": name, "callerId": d["callerId"] as? String ?? ""])
          self.scheduleRingTimeout(uuid)
        }
        completion()
      }
    }
  }

  private func scheduleRingTimeout(_ uuid: UUID) {
    DispatchQueue.main.asyncAfter(deadline: .now() + 50) {
      guard let entry = self.calls[uuid], !entry.answered else { return }
      self.calls.removeValue(forKey: uuid)
      self.markEnded(entry.key)
      self.provider.reportCall(with: uuid, endedAt: nil, reason: .unanswered)
    }
  }

  // MARK: - JS'den gelen istekler

  /// Uygulama açıkken gelen aramayı da sistem ekranında göster.
  func reportIncoming(key: String, name: String, handle: String) {
    onMain {
      let uuid = VoipCallCenter.uuid(for: key)
      if self.calls[uuid] != nil || self.recentlyEnded[key] != nil { return }
      let update = CXCallUpdate()
      update.remoteHandle = CXHandle(type: .generic, value: handle)
      update.localizedCallerName = name
      update.hasVideo = false
      update.supportsHolding = false
      update.supportsGrouping = false
      update.supportsUngrouping = false
      update.supportsDTMF = false
      self.calls[uuid] = Entry(key: key, outgoing: false, answered: false, callerId: nil, callerName: name)
      self.provider.reportNewIncomingCall(with: uuid, update: update) { error in
        self.onMain {
          if error != nil {
            self.calls.removeValue(forKey: uuid)
          } else {
            self.scheduleRingTimeout(uuid)
          }
        }
      }
    }
  }

  func startOutgoing(key: String, name: String, handle: String) {
    onMain {
      let uuid = VoipCallCenter.uuid(for: key)
      self.calls[uuid] = Entry(key: key, outgoing: true, answered: true, callerId: nil, callerName: name)
      let action = CXStartCallAction(call: uuid, handle: CXHandle(type: .generic, value: handle))
      action.contactIdentifier = name
      action.isVideo = false
      self.controller.request(CXTransaction(action: action)) { error in
        if error != nil {
          self.onMain { self.calls.removeValue(forKey: uuid) }
          return
        }
        let update = CXCallUpdate()
        update.remoteHandle = CXHandle(type: .generic, value: handle)
        update.localizedCallerName = name
        update.hasVideo = false
        self.provider.reportCall(with: uuid, updated: update)
      }
    }
  }

  func connected(key: String) {
    onMain {
      let uuid = VoipCallCenter.uuid(for: key)
      guard let entry = self.calls[uuid], entry.outgoing else { return }
      self.provider.reportOutgoingCall(with: uuid, connectedAt: nil)
    }
  }

  /// Uygulama içindeki "Cevapla" — sistem ekranını da cevaplanmış duruma getirir.
  func answer(key: String) {
    onMain {
      let uuid = VoipCallCenter.uuid(for: key)
      guard let entry = self.calls[uuid], !entry.answered else { return }
      self.appAnswered.insert(uuid)
      self.controller.request(CXTransaction(action: CXAnswerCallAction(call: uuid))) { error in
        if error != nil { self.onMain { _ = self.appAnswered.remove(uuid) } }
      }
    }
  }

  /// Arama bitti (uygulama içinden ya da karşı taraftan) — sistem ekranını kapat.
  func end(key: String, reason: String) {
    onMain {
      let uuid = VoipCallCenter.uuid(for: key)
      self.markEnded(key)
      guard let entry = self.calls.removeValue(forKey: uuid) else { return }
      let r: CXCallEndedReason
      switch reason {
      case "unanswered": r = .unanswered
      case "failed": r = .failed
      case "elsewhere": r = .answeredElsewhere
      case "declined": r = .declinedElsewhere
      default: r = .remoteEnded
      }
      if entry.answered || entry.outgoing {
        // Kendi bitirdiğimiz görüşmeyi sistem kaydına "bitti" olarak geç
        self.controller.request(CXTransaction(action: CXEndCallAction(call: uuid))) { error in
          if error != nil { self.provider.reportCall(with: uuid, endedAt: nil, reason: r) }
        }
      } else {
        self.provider.reportCall(with: uuid, endedAt: nil, reason: r)
      }
    }
  }

  func activeCalls() -> [[String: Any]] {
    calls.values.map { ["key": $0.key, "answered": $0.answered, "outgoing": $0.outgoing, "callerName": $0.callerName] }
  }

  // MARK: - CXProviderDelegate

  func providerDidReset(_ provider: CXProvider) {
    for entry in calls.values {
      emit(["type": "end", "key": entry.key, "answered": entry.answered, "remote": false])
    }
    calls.removeAll()
    appAnswered.removeAll()
  }

  func provider(_ provider: CXProvider, perform action: CXStartCallAction) {
    configureAudioSession()
    provider.reportOutgoingCall(with: action.callUUID, startedConnectingAt: nil)
    action.fulfill()
  }

  func provider(_ provider: CXProvider, perform action: CXAnswerCallAction) {
    configureAudioSession()
    guard var entry = calls[action.callUUID] else {
      action.fail()
      return
    }
    entry.answered = true
    calls[action.callUUID] = entry
    let fromApp = appAnswered.remove(action.callUUID) != nil
    if !fromApp {
      emit(["type": "answer", "key": entry.key])
    }
    action.fulfill()
  }

  func provider(_ provider: CXProvider, perform action: CXEndCallAction) {
    // calls'ta yoksa çağrıyı JS bitirmiştir (end(key:)); olayı geri yansıtma
    if let entry = calls.removeValue(forKey: action.callUUID) {
      markEnded(entry.key)
      emit(["type": "end", "key": entry.key, "answered": entry.answered, "remote": false])
    }
    action.fulfill()
  }

  func provider(_ provider: CXProvider, perform action: CXSetMutedCallAction) {
    if let entry = calls[action.callUUID] {
      emit(["type": "mute", "key": entry.key, "muted": action.isMuted])
    }
    action.fulfill()
  }

  func provider(_ provider: CXProvider, perform action: CXSetHeldCallAction) {
    action.fail()
  }

  func provider(_ provider: CXProvider, didActivate audioSession: AVAudioSession) {
    notifyWebRTC("audioSessionDidActivate:", audioSession)
    emit(["type": "audio", "active": true])
  }

  func provider(_ provider: CXProvider, didDeactivate audioSession: AVAudioSession) {
    notifyWebRTC("audioSessionDidDeactivate:", audioSession)
    emit(["type": "audio", "active": false])
  }
}
