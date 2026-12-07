import SwiftUI

struct SettingsView: View {
    @EnvironmentObject var authVM: AuthViewModel
    var onLogout: () -> Void
    
    @AppStorage("pref_notifications") private var notificationsEnabled = true
    @AppStorage("pref_reminders") private var remindersEnabled = true
    @AppStorage("pref_share_availability_only") private var shareAvailabilityOnly = true
    
    @State private var showChangePassword = false
    @State private var showPrivacySheet = false
    
    var body: some View {
        NavigationStack {
            ScrollView(showsIndicators: false) {
                VStack(alignment: .leading, spacing: 22) {
                    CatchMeTopHeader()
                    
                    VStack(alignment: .leading, spacing: 4) {
                        Text("Ustawienia")
                            .font(.system(size: 28, weight: .bold))
                            .foregroundColor(CatchMeTheme.textPrimary)
                        
                        Text("Twoje konto, na Twoich zasadach.")
                            .font(.system(size: 14))
                            .foregroundColor(CatchMeTheme.textSecondary)
                    }
                    
                    // Karta profilu
                    HStack(spacing: 12) {
                        Text(authVM.currentUser?.initials ?? "CM")
                            .font(.system(size: 15, weight: .semibold))
                            .foregroundColor(CatchMeTheme.primaryGreen)
                            .frame(width: 46, height: 46)
                            .background(CatchMeTheme.softGreen)
                            .clipShape(Circle())
                        
                        VStack(alignment: .leading, spacing: 2) {
                            Text(authVM.currentUser?.fullName ?? "Użytkownik")
                                .font(.system(size: 15, weight: .semibold))
                                .foregroundColor(CatchMeTheme.textPrimary)
                            
                            Text(authVM.currentUser?.email ?? "")
                                .font(.system(size: 13))
                                .foregroundColor(CatchMeTheme.textSecondary)
                        }
                        
                        Spacer()
                    }
                    .padding(14)
                    .background(Color.white)
                    .overlay(
                        RoundedRectangle(cornerRadius: 16)
                            .stroke(CatchMeTheme.borderGray, lineWidth: 1)
                    )
                    .cornerRadius(16)
                    
                    // Sekcja Konto
                    VStack(alignment: .leading, spacing: 10) {
                        Text("Konto")
                            .font(.system(size: 14, weight: .semibold))
                            .foregroundColor(CatchMeTheme.textPrimary)
                        
                        VStack(spacing: 0) {
                            Button {
                                showChangePassword = true
                            } label: {
                                SettingsNavRow(icon: "key", title: "Zmień hasło")
                            }
                            .buttonStyle(.plain)
                            
                            Divider().padding(.leading, 44)
                            
                            Button {
                                showPrivacySheet = true
                            } label: {
                                SettingsNavRow(icon: "shield", title: "Prywatność")
                            }
                            .buttonStyle(.plain)
                            
                            Divider().padding(.leading, 44)
                            
                            NavigationLink {
                                CalendarIntegrationsView()
                            } label: {
                                SettingsNavRow(icon: "calendar.badge.plus", title: "Integracje kalendarza")
                            }
                            .buttonStyle(.plain)
                        }
                        .background(Color.white)
                        .overlay(
                            RoundedRectangle(cornerRadius: 16)
                                .stroke(CatchMeTheme.borderGray, lineWidth: 1)
                        )
                        .cornerRadius(16)
                    }
                    
                    // Sekcja Preferencje (zapisywane trwale w @AppStorage)
                    VStack(alignment: .leading, spacing: 10) {
                        Text("Preferencje")
                            .font(.system(size: 14, weight: .semibold))
                            .foregroundColor(CatchMeTheme.textPrimary)
                        
                        VStack(spacing: 0) {
                            HStack(spacing: 12) {
                                Image(systemName: "bell")
                                    .foregroundColor(CatchMeTheme.textSecondary)
                                    .frame(width: 22)
                                Text("Powiadomienia")
                                    .font(.system(size: 14, weight: .medium))
                                    .foregroundColor(CatchMeTheme.textPrimary)
                                Spacer()
                                Toggle("", isOn: $notificationsEnabled)
                                    .labelsHidden()
                                    .tint(CatchMeTheme.primaryGreen)
                            }
                            .padding(.horizontal, 14)
                            .frame(height: 52)
                            
                            Divider().padding(.leading, 44)
                            
                            HStack(spacing: 12) {
                                Image(systemName: "calendar")
                                    .foregroundColor(CatchMeTheme.textSecondary)
                                    .frame(width: 22)
                                Text("Przypomnienia o spotkaniach")
                                    .font(.system(size: 14, weight: .medium))
                                    .foregroundColor(CatchMeTheme.textPrimary)
                                Spacer()
                                Toggle("", isOn: $remindersEnabled)
                                    .labelsHidden()
                                    .tint(CatchMeTheme.primaryGreen)
                            }
                            .padding(.horizontal, 14)
                            .frame(height: 52)
                            
                            Divider().padding(.leading, 44)
                            
                            SettingsNavRow(icon: "globe", title: "Język aplikacji", trailingText: "Polski")
                        }
                        .background(Color.white)
                        .overlay(
                            RoundedRectangle(cornerRadius: 16)
                                .stroke(CatchMeTheme.borderGray, lineWidth: 1)
                        )
                        .cornerRadius(16)
                    }
                    
                    // Wyloguj się + stopka
                    VStack(spacing: 12) {
                        Button(action: onLogout) {
                            HStack(spacing: 8) {
                                Image(systemName: "rectangle.portrait.and.arrow.right")
                                Text("Wyloguj się")
                            }
                            .font(.system(size: 15, weight: .semibold))
                            .foregroundColor(CatchMeTheme.primaryGreen)
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 8)
                        }
                        .accessibilityIdentifier("logout_button")
                        
                        Text("Pomoc · Regulamin · Wersja 1.0")
                            .font(.system(size: 12))
                            .foregroundColor(CatchMeTheme.textSecondary)
                    }
                    .padding(.top, 4)
                }
                .padding(.horizontal, 20)
                .padding(.top, 12)
                .padding(.bottom, 24)
            }
            .background(CatchMeTheme.background)
            .toolbar(.hidden, for: .navigationBar)
            .sheet(isPresented: $showChangePassword) {
                ChangePasswordSheet()
                    .presentationDetents([.medium])
                    .presentationDragIndicator(.visible)
            }
            .sheet(isPresented: $showPrivacySheet) {
                PrivacySettingsSheet(shareAvailabilityOnly: $shareAvailabilityOnly)
                    .presentationDetents([.medium])
                    .presentationDragIndicator(.visible)
            }
        }
    }
}

struct SettingsNavRow: View {
    let icon: String
    let title: String
    var trailingText: String? = nil
    
    var body: some View {
        HStack(spacing: 12) {
            Image(systemName: icon)
                .foregroundColor(CatchMeTheme.textSecondary)
                .frame(width: 22)
            
            Text(title)
                .font(.system(size: 14, weight: .medium))
                .foregroundColor(CatchMeTheme.textPrimary)
            
            Spacer()
            
            if let trailingText {
                Text(trailingText)
                    .font(.system(size: 13))
                    .foregroundColor(CatchMeTheme.textSecondary)
            }
            
            Image(systemName: "chevron.right")
                .font(.system(size: 12))
                .foregroundColor(CatchMeTheme.textSecondary)
        }
        .padding(.horizontal, 14)
        .frame(height: 52)
    }
}

struct ChangePasswordSheet: View {
    @Environment(\.dismiss) private var dismiss
    @State private var currentPassword = ""
    @State private var newPassword = ""
    @State private var isSaving = false
    @State private var statusMessage: String?
    @State private var isError = false
    
    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            Text("Zmień hasło")
                .font(.system(size: 22, weight: .bold))
                .foregroundColor(CatchMeTheme.textPrimary)
            
            CatchMeTextField(placeholder: "Obecne hasło", text: $currentPassword, isSecure: true)
            CatchMeTextField(placeholder: "Nowe hasło (min. 8 znaków)", text: $newPassword, isSecure: true)
            
            if let statusMessage {
                Text(statusMessage)
                    .font(.system(size: 13))
                    .foregroundColor(isError ? .red : CatchMeTheme.primaryGreen)
            }
            
            if isSaving {
                HStack {
                    Spacer()
                    ProgressView().tint(CatchMeTheme.primaryGreen)
                    Spacer()
                }
                .frame(height: 52)
            } else {
                PrimaryButton(title: "Zapisz nowe hasło") {
                    Task { await submit() }
                }
            }
            
            Spacer()
        }
        .padding(24)
        .background(CatchMeTheme.background)
    }
    
    private func submit() async {
        guard newPassword.count >= 8 else {
            isError = true
            statusMessage = "Nowe hasło musi mieć co najmniej 8 znaków."
            return
        }
        isSaving = true
        statusMessage = nil
        defer { isSaving = false }
        
        do {
            let res = try await APIService.shared.changePassword(
                currentPassword: currentPassword,
                newPassword: newPassword
            )
            isError = false
            statusMessage = res.message
            currentPassword = ""
            newPassword = ""
        } catch {
            isError = true
            statusMessage = error.localizedDescription
        }
    }
}

struct PrivacySettingsSheet: View {
    @Binding var shareAvailabilityOnly: Bool
    
    var body: some View {
        VStack(alignment: .leading, spacing: 18) {
            Text("Prywatność")
                .font(.system(size: 22, weight: .bold))
                .foregroundColor(CatchMeTheme.textPrimary)
            
            VStack(alignment: .leading, spacing: 12) {
                Toggle(isOn: $shareAvailabilityOnly) {
                    VStack(alignment: .leading, spacing: 3) {
                        Text("Udostępniaj tylko dostępność")
                            .font(.system(size: 15, weight: .semibold))
                            .foregroundColor(CatchMeTheme.textPrimary)
                        Text("Znajomi widzą jedynie wolne okienka, bez nazw prywatnych wydarzeń.")
                            .font(.system(size: 12))
                            .foregroundColor(CatchMeTheme.textSecondary)
                    }
                }
                .tint(CatchMeTheme.primaryGreen)
            }
            .padding(16)
            .background(CatchMeTheme.surfaceGray)
            .cornerRadius(14)
            
            Spacer()
        }
        .padding(24)
        .background(CatchMeTheme.background)
    }
}
