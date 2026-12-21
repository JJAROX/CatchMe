import Foundation
import OSLog

struct CachedDashboardSnapshot: Codable {
    let groups: [GroupModel]
    let meetings: [MeetingModel]
    let savedAt: Date
}

final class OfflineCacheManager {
    static let shared = OfflineCacheManager()
    private let fileName = "catchme_dashboard_cache.json"
    
    private init() {}
    
    private var cacheFileURL: URL? {
        FileManager.default
            .urls(for: .cachesDirectory, in: .userDomainMask)
            .first?
            .appendingPathComponent(fileName)
    }
    
    func save(groups: [GroupModel], meetings: [MeetingModel]) {
        guard let url = cacheFileURL else { return }
        let snapshot = CachedDashboardSnapshot(
            groups: groups,
            meetings: meetings,
            savedAt: Date()
        )
        
        do {
            let encoder = JSONEncoder()
            encoder.dateEncodingStrategy = .iso8601
            let data = try encoder.encode(snapshot)
            try data.write(to: url, options: .atomic)
            AppLogger.cache.info("Zapisano migawkę offline (\(groups.count) grup, \(meetings.count) spotkań).")
        } catch {
            AppLogger.cache.error("Błąd zapisu cache offline: \(error.localizedDescription, privacy: .public)")
        }
    }
    
    func load() -> CachedDashboardSnapshot? {
        guard let url = cacheFileURL,
              FileManager.default.fileExists(atPath: url.path) else {
            return nil
        }
        
        do {
            let data = try Data(contentsOf: url)
            let decoder = JSONDecoder()
            decoder.dateDecodingStrategy = .iso8601
            let snapshot = try decoder.decode(CachedDashboardSnapshot.self, from: data)
            AppLogger.cache.info("Odczytano dane z cache offline (zapisane: \(snapshot.savedAt.ISO8601Format(), privacy: .public)).")
            return snapshot
        } catch {
            AppLogger.cache.error("Błąd odczytu cache offline: \(error.localizedDescription, privacy: .public)")
            return nil
        }
    }
    
    func clear() {
        guard let url = cacheFileURL else { return }
        try? FileManager.default.removeItem(at: url)
        AppLogger.cache.info("Wyczyszczono cache offline.")
    }
}
