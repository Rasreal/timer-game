// Adopts the iOS scene lifecycle (UIScene). Apps built with the iOS 27 SDK
// that still create their window in the app delegate are stopped at launch
// on iOS 27 (EXC_BREAKPOINT in
// _UIApplicationEvaluateRuntimeIssueForNoSceneLifecycleAdoption) — this is
// what crashed TestFlight build 13 on Ken's iPhone.
//
// 1. Info.plist declares a single-window scene manifest pointing at
//    SceneDelegate.
// 2. AppDelegate.swift no longer creates the window; it keeps the React
//    Native factory and launch options, and a SceneDelegate (added to the
//    same file, so the Xcode project needs no new file reference) creates the
//    window when the scene connects and starts React Native in it.
// 3. Links that open or reach the app (tei:// and Universal Links) now arrive
//    through the scene instead of the app delegate. SceneDelegate forwards
//    them to the app delegate's handlers, which tell Expo's linking module
//    (read by expo-router) and React Native's Linking; the launch link also
//    goes into the launch options for Linking.getInitialURL().
const { withAppDelegate, withInfoPlist } = require('expo/config-plugins');

const MARKER = '// [TEI] scene lifecycle';

const SCENE_DELEGATE = `
${MARKER}
class SceneDelegate: UIResponder, UIWindowSceneDelegate {
  var window: UIWindow?

  func scene(
    _ scene: UIScene,
    willConnectTo session: UISceneSession,
    options connectionOptions: UIScene.ConnectionOptions
  ) {
    guard let windowScene = scene as? UIWindowScene,
          let appDelegate = UIApplication.shared.delegate as? AppDelegate,
          let factory = appDelegate.reactNativeFactory else { return }

    // The link that launched the app, where Linking.getInitialURL() looks.
    var launchOptions = appDelegate.launchOptions ?? [:]
    if let url = connectionOptions.urlContexts.first?.url {
      launchOptions[.url] = url
    }
    if let activity = connectionOptions.userActivities.first(where: { $0.activityType == NSUserActivityTypeBrowsingWeb }) {
      launchOptions[.userActivityDictionary] = [
        UIApplication.LaunchOptionsKey.userActivityType: activity.activityType,
        "UIApplicationLaunchOptionsUserActivityKey": activity,
      ]
    }

    // Expo's linking module (which expo-router reads) learns about links only
    // through the app delegate, so forward the launch link there first.
    let app = UIApplication.shared
    if let url = connectionOptions.urlContexts.first?.url {
      _ = appDelegate.application(app, open: url, options: [:])
    }
    if let activity = connectionOptions.userActivities.first(where: { $0.activityType == NSUserActivityTypeBrowsingWeb }) {
      _ = appDelegate.application(app, continue: activity, restorationHandler: { _ in })
    }

    let window = UIWindow(windowScene: windowScene)
    self.window = window
    appDelegate.window = window
    factory.startReactNative(withModuleName: "main", in: window, launchOptions: launchOptions)
  }

  // tei:// links while the app is running. The app delegate's handler tells
  // both Expo's linking module and React Native's Linking.
  func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
    guard let appDelegate = UIApplication.shared.delegate as? AppDelegate else { return }
    for context in URLContexts {
      _ = appDelegate.application(UIApplication.shared, open: context.url, options: [:])
    }
  }

  // Universal Links while the app is running.
  func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
    guard let appDelegate = UIApplication.shared.delegate as? AppDelegate else { return }
    _ = appDelegate.application(UIApplication.shared, continue: userActivity, restorationHandler: { _ in })
  }
}
`;

const WINDOW_BLOCK = /#if os\(iOS\) \|\| os\(tvOS\)\n\s*window = UIWindow\(frame: UIScreen\.main\.bounds\)\n\s*factory\.startReactNative\(\n\s*withModuleName: "main",\n\s*in: window,\n\s*launchOptions: launchOptions\)\n#endif\n/;

function patchAppDelegate(src) {
  if (src.includes(MARKER)) return src;
  if (!WINDOW_BLOCK.test(src)) {
    throw new Error('withSceneDelegate: AppDelegate.swift no longer matches the expected template.');
  }
  return (
    src
      .replace(
        'var reactNativeFactory: RCTReactNativeFactory?\n',
        'var reactNativeFactory: RCTReactNativeFactory?\n' +
          '  /** Kept for SceneDelegate, which starts React Native once the window scene exists. */\n' +
          '  var launchOptions: [UIApplication.LaunchOptionsKey: Any]?\n',
      )
      .replace(
        WINDOW_BLOCK,
        '    // The window is created by SceneDelegate (scene lifecycle, required by the iOS 27 SDK).\n' +
          '    self.launchOptions = launchOptions\n',
      ) + SCENE_DELEGATE
  );
}

module.exports = function withSceneDelegate(config) {
  config = withInfoPlist(config, (cfg) => {
    cfg.modResults.UIApplicationSceneManifest = {
      UIApplicationSupportsMultipleScenes: false,
      UISceneConfigurations: {
        UIWindowSceneSessionRoleApplication: [
          {
            UISceneConfigurationName: 'Default Configuration',
            UISceneDelegateClassName: '$(PRODUCT_MODULE_NAME).SceneDelegate',
          },
        ],
      },
    };
    return cfg;
  });
  return withAppDelegate(config, (cfg) => {
    if (cfg.modResults.language !== 'swift') {
      throw new Error('withSceneDelegate expects a Swift AppDelegate.');
    }
    cfg.modResults.contents = patchAppDelegate(cfg.modResults.contents);
    return cfg;
  });
};

module.exports.patchAppDelegate = patchAppDelegate;
