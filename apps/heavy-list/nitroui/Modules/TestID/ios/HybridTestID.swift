internal import NitroModules
internal import NitroUIRenderer
import UIKit

final class HybridTestID: HybridTestIDSpec {
  func setTestID(view: (any HybridViewSpec), id: String) throws {
    view.view.accessibilityIdentifier = id
  }

  func setTabBarTestIDs(view: (any HybridViewSpec), ids: [String]) throws -> Bool {
    guard let tabBarController = HybridTestID.findTabBarController(from: view.view),
          let items = tabBarController.tabBar.items, items.count >= ids.count
    else {
      return false
    }
    for (index, id) in ids.enumerated() {
      items[index].accessibilityIdentifier = id
    }
    return true
  }

  private static func findTabBarController(from view: UIView) -> UITabBarController? {
    var responder: UIResponder? = view
    while let current = responder {
      if let controller = current as? UIViewController {
        if let tabs = controller as? UITabBarController { return tabs }
        if let tabs = controller.tabBarController { return tabs }
      }
      responder = current.next
    }
    // Not attached yet: search the window's controller tree.
    let root = view.window?.rootViewController
    return root.flatMap(search)
  }

  private static func search(_ controller: UIViewController) -> UITabBarController? {
    if let tabs = controller as? UITabBarController { return tabs }
    for child in controller.children {
      if let found = search(child) { return found }
    }
    return controller.presentedViewController.flatMap(search)
  }
}
