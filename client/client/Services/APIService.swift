import Foundation
import OSLog

enum APIError: LocalizedError {
    case invalidURL
    case serverError(String)
    case decodingError
    
    var errorDescription: String? {
        switch self {
        case .invalidURL:
            return "Nieprawidłowy adres serwera API."
        case .serverError(let message):
            return message
        case .decodingError:
            return "Błąd odczytu danych z serwera."
        }
    }
}

struct CreateMeetingRequest: Encodable {
    let dayLabel: String
    let monthLabel: String
    let slotTitle: String
    let groupName: String
    let locationChoice: String
    let placeName: String
    let address: String
    let latitude: Double
    let longitude: Double
    
    enum CodingKeys: String, CodingKey {
        case address, latitude, longitude
        case dayLabel = "day_label"
        case monthLabel = "month_label"
        case slotTitle = "slot_title"
        case groupName = "group_name"
        case locationChoice = "location_choice"
        case placeName = "place_name"
    }
}

final class APIService {
    static let shared = APIService()
    private let baseURL = "http://localhost:3000/api"
    private let tokenKey = "catchme_jwt_token"
    
    var authToken: String? {
        get { UserDefaults.standard.string(forKey: tokenKey) }
        set {
            if let value = newValue {
                UserDefaults.standard.set(value, forKey: tokenKey)
            } else {
                UserDefaults.standard.removeObject(forKey: tokenKey)
            }
        }
    }
    
    private init() {}
    
    // MARK: - Autoryzacja
    func register(fullName: String, email: String, password: String) async throws -> AuthResponse {
        let body = [
            "full_name": fullName,
            "email": email,
            "password": password
        ]
        return try await postRequest(endpoint: "/auth/register", body: body, requiresAuth: false)
    }
    
    func login(email: String, password: String) async throws -> AuthResponse {
        let body = [
            "email": email,
            "password": password
        ]
        return try await postRequest(endpoint: "/auth/login", body: body, requiresAuth: false)
    }
    
    func fetchCurrentUser() async throws -> UserModel {
        try await getRequest(endpoint: "/auth/me", requiresAuth: true)
    }
    
    func changePassword(currentPassword: String, newPassword: String) async throws -> MessageResponse {
        let body = [
            "current_password": currentPassword,
            "new_password": newPassword
        ]
        return try await postRequest(endpoint: "/auth/change-password", body: body, requiresAuth: true)
    }
    
    // MARK: - Grupy i spotkania
    func fetchGroups() async throws -> [GroupModel] {
        try await getRequest(endpoint: "/groups", requiresAuth: true)
    }
    
    func createGroup(name: String) async throws -> GroupModel {
        let body = ["name": name]
        return try await postRequest(endpoint: "/groups", body: body, requiresAuth: true)
    }
    
    func fetchMeetings() async throws -> [MeetingModel] {
        try await getRequest(endpoint: "/meetings", requiresAuth: true)
    }
    
    func joinGroup(inviteCode: String) async throws -> GroupModel {
        let body = ["invite_code": inviteCode]
        return try await postRequest(endpoint: "/groups/join", body: body, requiresAuth: true)
    }
        
    func deleteMeeting(id: Int) async throws -> MessageResponse {
        try await deleteRequest(endpoint: "/meetings/\(id)", requiresAuth: true)
    }
    
    func createMeetingVote(
        dayLabel: String,
        monthLabel: String,
        slotTitle: String,
        groupName: String,
        locationChoice: String,
        placeName: String,
        address: String,
        latitude: Double,
        longitude: Double
    ) async throws -> MeetingModel {
        let body = CreateMeetingRequest(
            dayLabel: dayLabel,
            monthLabel: monthLabel,
            slotTitle: slotTitle,
            groupName: groupName,
            locationChoice: locationChoice,
            placeName: placeName,
            address: address,
            latitude: latitude,
            longitude: longitude
        )
        return try await postRequest(endpoint: "/meetings", body: body, requiresAuth: true)
    }
    
    func matchSlots(groupName: String, rangeType: String) async throws -> MatchSlotsResponse {
        let body = [
            "group_name": groupName,
            "range_type": rangeType
        ]
        return try await postRequest(endpoint: "/meetings/match-slots", body: body, requiresAuth: true)
    }
    
    func voteForMeeting(meetingId: Int) async throws -> VoteCountResponse {
        let emptyBody: [String: String] = [:]
        return try await postRequest(endpoint: "/meetings/\(meetingId)/vote", body: emptyBody, requiresAuth: true)
    }
    
    // MARK: - Znajomi
    func fetchFriends() async throws -> FriendsResponse {
        try await getRequest(endpoint: "/friends", requiresAuth: true)
    }
    
    func sendFriendRequest(email: String) async throws -> MessageResponse {
        try await postRequest(endpoint: "/friends/request", body: ["email": email], requiresAuth: true)
    }
    
    func respondToFriendRequest(id: String, action: String) async throws -> MessageResponse {
        try await patchRequest(endpoint: "/friends/\(id)", body: ["action": action], requiresAuth: true)
    }
    
    // MARK: - Metody pomocnicze (Retry + Exponential Backoff + OSLog)
    private func getRequest<T: Decodable>(endpoint: String, requiresAuth: Bool) async throws -> T {
        guard let url = URL(string: baseURL + endpoint) else { throw APIError.invalidURL }
        var request = URLRequest(url: url)
        request.httpMethod = "GET"
        request.timeoutInterval = 8
        
        if requiresAuth, let token = authToken {
            request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        }
        
        return try await performRequest(request, endpoint: endpoint, allowRetry: true)
    }
    
    private func postRequest<T: Decodable, U: Encodable>(endpoint: String, body: U, requiresAuth: Bool) async throws -> T {
        guard let url = URL(string: baseURL + endpoint) else { throw APIError.invalidURL }
        var request = URLRequest(url: url)
        request.httpMethod = "POST"
        request.timeoutInterval = 10
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        
        if requiresAuth, let token = authToken {
            request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        }
        
        request.httpBody = try JSONEncoder().encode(body)
        return try await performRequest(request, endpoint: endpoint, allowRetry: false)
    }
    
    private func patchRequest<T: Decodable, U: Encodable>(endpoint: String, body: U, requiresAuth: Bool) async throws -> T {
        guard let url = URL(string: baseURL + endpoint) else { throw APIError.invalidURL }
        var request = URLRequest(url: url)
        request.httpMethod = "PATCH"
        request.timeoutInterval = 10
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        
        if requiresAuth, let token = authToken {
            request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        }
        
        request.httpBody = try JSONEncoder().encode(body)
        return try await performRequest(request, endpoint: endpoint, allowRetry: false)
    }
    
    private func performRequest<T: Decodable>(
        _ request: URLRequest,
        endpoint: String,
        allowRetry: Bool,
        maxRetries: Int = 3
    ) async throws -> T {
        let method = request.httpMethod ?? "GET"
        let attempts = allowRetry ? maxRetries : 1
        var lastError: Error = APIError.serverError("Nieznany błąd sieci.")
        
        for attempt in 1...attempts {
            do {
                let (data, response) = try await URLSession.shared.data(for: request)
                
                if let http = response as? HTTPURLResponse {
                    let reqId = http.value(forHTTPHeaderField: "X-Request-Id") ?? "-"
                    AppLogger.network.info("\(method, privacy: .public) \(endpoint, privacy: .public) -> HTTP \(http.statusCode) [reqId: \(reqId, privacy: .public)]")
                    
                    if allowRetry && [502, 503, 504].contains(http.statusCode) && attempt < attempts {
                        let delay = 0.4 * Double(1 << (attempt - 1))
                        AppLogger.network.warning("Przejściowy błąd HTTP \(http.statusCode) na \(endpoint, privacy: .public) — ponawiam próbę \(attempt + 1)/\(attempts) za \(delay, format: .fixed(precision: 1))s")
                        try await Task.sleep(nanoseconds: UInt64(delay * 1_000_000_000))
                        continue
                    }
                }
                
                return try handleResponse(data: data, response: response)
            } catch {
                lastError = error
                let isRetryableNetworkError = isTransientNetworkError(error)
                
                if allowRetry && isRetryableNetworkError && attempt < attempts {
                    let delay = 0.4 * Double(1 << (attempt - 1))
                    AppLogger.network.warning("Błąd sieci dla \(method, privacy: .public) \(endpoint, privacy: .public): \(error.localizedDescription, privacy: .public). Próba \(attempt + 1)/\(attempts) za \(delay, format: .fixed(precision: 1))s")
                    try? await Task.sleep(nanoseconds: UInt64(delay * 1_000_000_000))
                    continue
                }
                
                AppLogger.network.error("Żądanie nie powiodło się (\(method, privacy: .public) \(endpoint, privacy: .public)): \(error.localizedDescription, privacy: .public)")
                throw error
            }
        }
        
        throw lastError
    }
    
    private func isTransientNetworkError(_ error: Error) -> Bool {
        guard let urlError = error as? URLError else { return false }
        switch urlError.code {
        case .timedOut, .cannotConnectToHost, .networkConnectionLost, .notConnectedToInternet, .cannotFindHost:
            return true
        default:
            return false
        }
    }
    
    private func handleResponse<T: Decodable>(data: Data, response: URLResponse) throws -> T {
        guard let httpResponse = response as? HTTPURLResponse else {
            throw APIError.serverError("Brak odpowiedzi z serwera.")
        }
        
        if !(200...299).contains(httpResponse.statusCode) {
            if let errorPayload = try? JSONDecoder().decode([String: String].self, from: data),
               let msg = errorPayload["error"] {
                throw APIError.serverError(msg)
            }
            throw APIError.serverError("Błąd serwera (kod \(httpResponse.statusCode)).")
        }
        
        do {
            return try JSONDecoder().decode(T.self, from: data)
        } catch {
            AppLogger.network.error("Błąd dekodowania JSON dla typu \(String(describing: T.self), privacy: .public): \(error.localizedDescription, privacy: .public)")
            throw APIError.decodingError
        }
    }
    
    private func deleteRequest<T: Decodable>(endpoint: String, requiresAuth: Bool) async throws -> T {
            guard let url = URL(string: baseURL + endpoint) else { throw APIError.invalidURL }
            var request = URLRequest(url: url)
            request.httpMethod = "DELETE"
            request.timeoutInterval = 10
            
            if requiresAuth, let token = authToken {
                request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
            }
            
            return try await performRequest(request, endpoint: endpoint, allowRetry: false)
    }
}
