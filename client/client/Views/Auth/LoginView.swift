import SwiftUI

struct LoginView: View {
    @EnvironmentObject var authVM: AuthViewModel
    
    @State private var email = ""
    @State private var password = ""
    @State private var showRegister = false
    @State private var showForgotPassword = false
    
    var body: some View {
        VStack(spacing: 0) {
            Text("CatchMe")
                .font(.system(size: 26, weight: .regular))
                .foregroundColor(CatchMeTheme.primaryGreen)
                .padding(.top, 60)
            
            Spacer()
            
            VStack(alignment: .leading, spacing: 20) {
                VStack(alignment: .leading, spacing: 6) {
                    Text("Dobrze Cię widzieć")
                        .font(.system(size: 26, weight: .bold))
                        .foregroundColor(CatchMeTheme.textPrimary)
                    
                    Text("Zaloguj się i wróć do swoich ludzi.")
                        .font(.system(size: 14))
                        .foregroundColor(CatchMeTheme.textSecondary)
                }
                
                VStack(spacing: 12) {
                    CatchMeTextField(placeholder: "E-mail", text: $email)
                        .keyboardType(.emailAddress)
                        .accessibilityIdentifier("login_email_field")
                    
                    CatchMeTextField(placeholder: "Hasło", text: $password, isSecure: true)
                        .accessibilityIdentifier("login_password_field")
                }
                
                if let error = authVM.errorMessage {
                    Text(error)
                        .font(.system(size: 13))
                        .foregroundColor(.red)
                        .accessibilityIdentifier("login_error_text")
                }
                
                HStack {
                    Spacer()
                    Button("Zapomniałem hasła") {
                        showForgotPassword = true
                    }
                    .font(.system(size: 13, weight: .medium))
                    .foregroundColor(CatchMeTheme.primaryGreen)
                    .accessibilityIdentifier("forgot_password_button")
                }
                .padding(.top, -4)
                
                if authVM.isLoading {
                    HStack {
                        Spacer()
                        ProgressView("Logowanie...")
                            .tint(CatchMeTheme.primaryGreen)
                        Spacer()
                    }
                    .frame(height: 52)
                } else {
                    PrimaryButton(title: "Zaloguj się") {
                        Task {
                            await authVM.login(email: email, password: password)
                        }
                    }
                    .accessibilityIdentifier("login_submit_button")
                    .padding(.top, 8)
                }
            }
            .padding(.horizontal, 24)
            
            Spacer()
            
            HStack(spacing: 4) {
                Text("Nie masz konta?")
                    .foregroundColor(CatchMeTheme.textSecondary)
                Button("Załóż konto") {
                    authVM.errorMessage = nil
                    showRegister = true
                }
                .fontWeight(.semibold)
                .foregroundColor(CatchMeTheme.primaryGreen)
                .accessibilityIdentifier("go_to_register_button")
            }
            .font(.system(size: 14))
            .padding(.bottom, 24)
        }
        .background(CatchMeTheme.background.ignoresSafeArea())
        .fullScreenCover(isPresented: $showRegister) {
            RegisterView()
                .environmentObject(authVM)
        }
        .sheet(isPresented: $showForgotPassword) {
            ForgotPasswordView()
                .presentationDragIndicator(.visible)
        }
    }
}
