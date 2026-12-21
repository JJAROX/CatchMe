import SwiftUI
import Combine

enum AuthValidator {
    static func isValidEmail(_ email: String) -> Bool {
        let trimmed = email.trimmingCharacters(in: .whitespacesAndNewlines)
        let pattern = #"^[^\s@]+@[^\s@]+\.[^\s@]+$"#
        return trimmed.range(of: pattern, options: .regularExpression) != nil
    }
    
    static func validateLogin(email: String, password: String) -> String? {
        guard isValidEmail(email) else { return "Podaj poprawny adres e-mail." }
        guard !password.isEmpty else { return "Wpisz hasło." }
        return nil
    }
    
    static func validateRegistration(fullName: String, email: String, password: String) -> String? {
        guard !fullName.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else {
            return "Podaj swoje imię."
        }
        guard isValidEmail(email) else { return "Podaj poprawny adres e-mail." }
        guard password.count >= 8 else { return "Hasło musi mieć co najmniej 8 znaków." }
        return nil
    }
}

@MainActor
final class AuthViewModel: ObservableObject {
    @Published var currentUser: UserModel?
    @Published var isAuthenticated = false
    @Published var isCheckingSession = true
    @Published var isLoading = false
    @Published var errorMessage: String?
    
    func restoreSession() async {
        isCheckingSession = true
        defer { isCheckingSession = false }
        
        guard APIService.shared.authToken != nil else {
            isAuthenticated = false
            return
        }
        
        do {
            let user = try await APIService.shared.fetchCurrentUser()
            self.currentUser = user
            self.isAuthenticated = true
        } catch {
            APIService.shared.authToken = nil
            self.currentUser = nil
            self.isAuthenticated = false
        }
    }
    
    func login(email: String, password: String) async {
        errorMessage = nil
        if let validationError = AuthValidator.validateLogin(email: email, password: password) {
            errorMessage = validationError
            return
        }
        
        isLoading = true
        defer { isLoading = false }
        
        do {
            let response = try await APIService.shared.login(email: email, password: password)
            APIService.shared.authToken = response.token
            self.currentUser = response.user
            withAnimation { self.isAuthenticated = true }
        } catch {
            errorMessage = error.localizedDescription
        }
    }
    
    func register(fullName: String, email: String, password: String) async -> Bool {
        errorMessage = nil
        if let validationError = AuthValidator.validateRegistration(fullName: fullName, email: email, password: password) {
            errorMessage = validationError
            return false
        }
        
        isLoading = true
        defer { isLoading = false }
        
        do {
            let response = try await APIService.shared.register(
                fullName: fullName,
                email: email,
                password: password
            )
            APIService.shared.authToken = response.token
            self.currentUser = response.user
            withAnimation { self.isAuthenticated = true }
            return true
        } catch {
            errorMessage = error.localizedDescription
            return false
        }
    }
    
    func logout() {
            APIService.shared.authToken = nil
            OfflineCacheManager.shared.clear()
            AppLogger.auth.info("Użytkownik wylogował się z aplikacji.")
            currentUser = nil
            errorMessage = nil
            withAnimation { isAuthenticated = false }
    }
    
    func loginWithGitHub() async {
            errorMessage = nil
            isLoading = true
            defer { isLoading = false }
            
            do {
                let token = try await OAuthManager.shared.authenticateWithGitHub()
                APIService.shared.authToken = token
                let user = try await APIService.shared.fetchCurrentUser()
                self.currentUser = user
                withAnimation { self.isAuthenticated = true }
            } catch {
                APIService.shared.authToken = nil
                errorMessage = error.localizedDescription
            }
    }
}
