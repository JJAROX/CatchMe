import SwiftUI

struct RegisterView: View {
    @Environment(\.dismiss) private var dismiss
    @EnvironmentObject var authVM: AuthViewModel
    
    @State private var name = ""
    @State private var email = ""
    @State private var password = ""
    
    var body: some View {
        VStack(spacing: 0) {
            Text("CatchMe")
                .font(.system(size: 26, weight: .regular))
                .foregroundColor(CatchMeTheme.primaryGreen)
                .padding(.top, 60)
            Image("CatchMeLogo").resizable().scaledToFit().frame(height: 64)
            
            Spacer()
            
            VStack(alignment: .leading, spacing: 18) {
                VStack(alignment: .leading, spacing: 6) {
                    Text("Poznaj swoich ludzi")
                        .font(.system(size: 26, weight: .bold))
                        .foregroundColor(CatchMeTheme.textPrimary)
                    
                    Text("Załóż konto i planujcie wspólny czas.")
                        .font(.system(size: 14))
                        .foregroundColor(CatchMeTheme.textSecondary)
                }
                
                VStack(spacing: 12) {
                    CatchMeTextField(placeholder: "Imię i nazwisko", text: $name)
                        .accessibilityIdentifier("register_name_field")
                    
                    CatchMeTextField(placeholder: "Adres e-mail", text: $email)
                        .keyboardType(.emailAddress)
                        .accessibilityIdentifier("register_email_field")
                    
                    CatchMeTextField(placeholder: "Hasło", text: $password, isSecure: true)
                        .accessibilityIdentifier("register_password_field")
                }
                
                Text("Użyj co najmniej 8 znaków.")
                    .font(.system(size: 12))
                    .foregroundColor(CatchMeTheme.textSecondary)
                    .padding(.top, -6)
                
                if let error = authVM.errorMessage {
                    Text(error)
                        .font(.system(size: 13))
                        .foregroundColor(.red)
                        .accessibilityIdentifier("register_error_text")
                }
                
                Text("Tworząc konto, akceptujesz **Regulamin** i **Politykę prywatności**.")
                    .font(.system(size: 12))
                    .foregroundColor(CatchMeTheme.textSecondary)
                    .tint(CatchMeTheme.primaryGreen)
                
                if authVM.isLoading {
                    HStack {
                        Spacer()
                        ProgressView("Tworzenie konta...")
                            .tint(CatchMeTheme.primaryGreen)
                        Spacer()
                    }
                    .frame(height: 52)
                } else {
                    PrimaryButton(title: "Utwórz konto") {
                        Task {
                            let success = await authVM.register(
                                fullName: name,
                                email: email,
                                password: password
                            )
                            if success {
                                dismiss()
                            }
                        }
                    }
                    .accessibilityIdentifier("register_submit_button")
                    .padding(.top, 4)
                }
            }
            .padding(.horizontal, 24)
            
            Spacer()
            
            HStack(spacing: 4) {
                Text("Masz już konto?")
                    .foregroundColor(CatchMeTheme.textSecondary)
                Button("Zaloguj się") {
                    authVM.errorMessage = nil
                    dismiss()
                }
                .fontWeight(.semibold)
                .foregroundColor(CatchMeTheme.primaryGreen)
                .accessibilityIdentifier("back_to_login_button")
            }
            .font(.system(size: 14))
            .padding(.bottom, 24)
        }
        .background(CatchMeTheme.background.ignoresSafeArea())
    }
}
