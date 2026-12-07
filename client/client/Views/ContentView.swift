import SwiftUI

struct ContentView: View {
    @StateObject private var authVM = AuthViewModel()
    
    var body: some View {
        Group {
            if authVM.isCheckingSession {
                VStack(spacing: 14) {
                    Text("CatchMe")
                        .font(.system(size: 28, weight: .semibold))
                        .foregroundColor(CatchMeTheme.primaryGreen)
                    ProgressView()
                        .tint(CatchMeTheme.primaryGreen)
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .background(CatchMeTheme.background.ignoresSafeArea())
            } else if authVM.isAuthenticated {
                MainTabView(onLogout: { authVM.logout() })
            } else {
                LoginView()
            }
        }
        .environmentObject(authVM)
        .task {
            await authVM.restoreSession()
        }
    }
}
