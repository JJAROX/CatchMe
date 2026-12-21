import Foundation
import AuthenticationServices
import UIKit

enum OAuthError: LocalizedError {
    case invalidURL
    case cancelled
    case providerError(String)
    case missingToken
    
    var errorDescription: String? {
        switch self {
        case .invalidURL:
            return "Nieprawidłowy adres logowania OAuth."
        case .cancelled:
            return "Logowanie przez GitHub zostało anulowane."
        case .providerError(let message):
            return message
        case .missingToken:
            return "Nie otrzymano tokenu sesji z serwera."
        }
    }
}

@MainActor
final class OAuthManager: NSObject, ASWebAuthenticationPresentationContextProviding {
    static let shared = OAuthManager()
    private var activeSession: ASWebAuthenticationSession?
    
    private override init() {
        super.init()
    }
    
    func authenticateWithGitHub() async throws -> String {
        guard let authURL = URL(string: "http://localhost:3000/api/auth/oauth/github") else {
            throw OAuthError.invalidURL
        }
        
        return try await withCheckedThrowingContinuation { continuation in
            let session = ASWebAuthenticationSession(
                url: authURL,
                callbackURLScheme: "catchme"
            ) { [weak self] callbackURL, error in
                self?.activeSession = nil
                
                if let asError = error as? ASWebAuthenticationSessionError,
                   asError.code == .canceledLogin {
                    continuation.resume(throwing: OAuthError.cancelled)
                    return
                }
                
                if let error {
                    continuation.resume(throwing: error)
                    return
                }
                
                guard let callbackURL,
                      let components = URLComponents(url: callbackURL, resolvingAgainstBaseURL: false),
                      let items = components.queryItems else {
                    continuation.resume(throwing: OAuthError.missingToken)
                    return
                }
                
                if let errorMsg = items.first(where: { $0.name == "message" })?.value {
                    continuation.resume(throwing: OAuthError.providerError(errorMsg))
                    return
                }
                
                guard let token = items.first(where: { $0.name == "token" })?.value, !token.isEmpty else {
                    continuation.resume(throwing: OAuthError.missingToken)
                    return
                }
                
                continuation.resume(returning: token)
            }
            
            session.presentationContextProvider = self
            // true = czyste okno przy każdym logowaniu (świetne do prezentacji demo różnych kont)
            session.prefersEphemeralWebBrowserSession = true
            self.activeSession = session
            session.start()
        }
    }
    
    func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor {
        let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
        if let keyWindow = scenes.flatMap(\.windows).first(where: { $0.isKeyWindow }) {
            return keyWindow
        }
        return scenes.first?.windows.first ?? ASPresentationAnchor()
    }
}
