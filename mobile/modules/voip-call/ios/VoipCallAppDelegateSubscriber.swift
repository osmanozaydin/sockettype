import ExpoModulesCore
import UIKit

/// Uygulama bir VoIP push ile (kapalıyken) başlatıldığında PushKit kaydı hemen
/// yapılmalı; aksi halde push teslim edilmez ve iOS uygulamayı sonlandırır.
public class VoipCallAppDelegateSubscriber: ExpoAppDelegateSubscriber {
  public func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    VoipCallCenter.shared.registerVoip()
    return true
  }
}
