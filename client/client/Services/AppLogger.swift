import Foundation
import OSLog

enum AppLogger {
    private static let subsystem = Bundle.main.bundleIdentifier ?? "com.catchme.client"
    
    static let network = Logger(subsystem: subsystem, category: "network")
    static let auth = Logger(subsystem: subsystem, category: "auth")
    static let cache = Logger(subsystem: subsystem, category: "cache")
    static let ui = Logger(subsystem: subsystem, category: "ui")
}
