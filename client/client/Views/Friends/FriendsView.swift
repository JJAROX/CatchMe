import SwiftUI

struct FriendsView: View {
    @State private var searchText = ""
    @State private var incomingRequests: [FriendRelationModel] = []
    @State private var friends: [FriendRelationModel] = []
    
    @State private var isLoading = false
    @State private var errorMessage: String?
    @State private var showAddFriendSheet = false
    
    var filteredFriends: [FriendRelationModel] {
        if searchText.isEmpty { return friends }
        return friends.filter {
            $0.fullName.localizedCaseInsensitiveContains(searchText) ||
            $0.email.localizedCaseInsensitiveContains(searchText)
        }
    }
    
    var body: some View {
        ScrollView(showsIndicators: false) {
            VStack(alignment: .leading, spacing: 20) {
                CatchMeTopHeader()
                
                HStack(alignment: .top) {
                    VStack(alignment: .leading, spacing: 4) {
                        Text("Znajomi")
                            .font(.system(size: 28, weight: .bold))
                            .foregroundColor(CatchMeTheme.textPrimary)
                        
                        Text("Najlepsze plany zaczynają się od ludzi.")
                            .font(.system(size: 14))
                            .foregroundColor(CatchMeTheme.textSecondary)
                    }
                    
                    Spacer()
                    
                    Button {
                        showAddFriendSheet = true
                    } label: {
                        Image(systemName: "person.badge.plus")
                            .font(.system(size: 16, weight: .medium))
                            .foregroundColor(CatchMeTheme.primaryGreen)
                            .frame(width: 38, height: 38)
                            .background(CatchMeTheme.softGreen)
                            .cornerRadius(10)
                    }
                    .accessibilityIdentifier("add_friend_button")
                }
                
                CatchMeSearchBar(placeholder: "Szukaj znajomego", text: $searchText)
                    .accessibilityIdentifier("friends_search_field")
                
                if isLoading {
                    HStack {
                        Spacer()
                        ProgressView("Ładowanie znajomych...")
                            .tint(CatchMeTheme.primaryGreen)
                        Spacer()
                    }
                    .padding(.vertical, 32)
                } else if let errorMessage {
                    ErrorStateCard(message: errorMessage) {
                        Task { await loadFriends() }
                    }
                } else {
                    // Sekcja zaproszeń z bazy
                    if !incomingRequests.isEmpty {
                        VStack(alignment: .leading, spacing: 10) {
                            HStack {
                                Text("Zaproszenia")
                                    .font(.system(size: 16, weight: .semibold))
                                    .foregroundColor(CatchMeTheme.textPrimary)
                                
                                Spacer()
                                
                                Text("\(incomingRequests.count) nowe")
                                    .font(.system(size: 13, weight: .medium))
                                    .foregroundColor(CatchMeTheme.primaryGreen)
                            }
                            
                            ForEach(incomingRequests) { invite in
                                let colors = invite.avatarColors
                                VStack(spacing: 14) {
                                    HStack(spacing: 12) {
                                        Text(invite.initials)
                                            .font(.system(size: 14, weight: .semibold))
                                            .foregroundColor(colors.fg)
                                            .frame(width: 42, height: 42)
                                            .background(colors.bg)
                                            .clipShape(Circle())
                                        
                                        VStack(alignment: .leading, spacing: 2) {
                                            Text(invite.fullName)
                                                .font(.system(size: 15, weight: .semibold))
                                                .foregroundColor(CatchMeTheme.textPrimary)
                                            
                                            Text(invite.email)
                                                .font(.system(size: 12))
                                                .foregroundColor(CatchMeTheme.textSecondary)
                                        }
                                        
                                        Spacer()
                                    }
                                    
                                    HStack(spacing: 10) {
                                        Button {
                                            Task { await handleInvite(id: invite.id, action: "accept") }
                                        } label: {
                                            Text("Akceptuj")
                                                .font(.system(size: 14, weight: .semibold))
                                                .foregroundColor(.white)
                                                .frame(maxWidth: .infinity)
                                                .frame(height: 40)
                                                .background(CatchMeTheme.primaryGreen)
                                                .cornerRadius(10)
                                        }
                                        
                                        Button {
                                            Task { await handleInvite(id: invite.id, action: "reject") }
                                        } label: {
                                            Text("Odrzuć")
                                                .font(.system(size: 14, weight: .medium))
                                                .foregroundColor(CatchMeTheme.textSecondary)
                                                .frame(maxWidth: .infinity)
                                                .frame(height: 40)
                                                .background(CatchMeTheme.surfaceGray)
                                                .cornerRadius(10)
                                        }
                                    }
                                }
                                .padding(14)
                                .background(Color.white)
                                .overlay(
                                    RoundedRectangle(cornerRadius: 16)
                                        .stroke(CatchMeTheme.softGreenBorder, lineWidth: 1)
                                )
                                .cornerRadius(16)
                            }
                        }
                    }
                    
                    // Sekcja Twoi znajomi
                    VStack(alignment: .leading, spacing: 10) {
                        HStack {
                            Text("Twoi znajomi")
                                .font(.system(size: 16, weight: .semibold))
                                .foregroundColor(CatchMeTheme.textPrimary)
                            
                            Spacer()
                            
                            Text("\(filteredFriends.count)")
                                .font(.system(size: 13, weight: .medium))
                                .foregroundColor(CatchMeTheme.primaryGreen)
                        }
                        
                        if filteredFriends.isEmpty {
                            EmptyStateCard(
                                icon: "person.2",
                                title: searchText.isEmpty ? "Brak znajomych" : "Brak wyników",
                                subtitle: searchText.isEmpty
                                    ? "Kliknij ikonę w prawym górnym rogu i wyślij zaproszenie po adresie e-mail."
                                    : "Nikt nie pasuje do frazy „\(searchText)”."
                            )
                        } else {
                            VStack(spacing: 10) {
                                ForEach(filteredFriends) { friend in
                                    let colors = friend.avatarColors
                                    HStack(spacing: 12) {
                                        Text(friend.initials)
                                            .font(.system(size: 14, weight: .semibold))
                                            .foregroundColor(colors.fg)
                                            .frame(width: 40, height: 40)
                                            .background(colors.bg)
                                            .clipShape(Circle())
                                        
                                        VStack(alignment: .leading, spacing: 2) {
                                            Text(friend.fullName)
                                                .font(.system(size: 15, weight: .semibold))
                                                .foregroundColor(CatchMeTheme.textPrimary)
                                            
                                            Text(friend.email)
                                                .font(.system(size: 12))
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
                                }
                            }
                        }
                    }
                }
            }
            .padding(.horizontal, 20)
            .padding(.top, 12)
            .padding(.bottom, 24)
        }
        .refreshable {
            await loadFriends()
        }
        .task {
            await loadFriends()
        }
        .sheet(isPresented: $showAddFriendSheet) {
            AddFriendSheet {
                Task { await loadFriends() }
            }
            .presentationDetents([.medium])
            .presentationDragIndicator(.visible)
        }
        .background(CatchMeTheme.background)
    }
    
    private func loadFriends() async {
        isLoading = true
        errorMessage = nil
        defer { isLoading = false }
        
        do {
            let response = try await APIService.shared.fetchFriends()
            incomingRequests = response.incomingRequests
            friends = response.friends
        } catch {
            errorMessage = error.localizedDescription
        }
    }
    
    private func handleInvite(id: String, action: String) async {
        do {
            _ = try await APIService.shared.respondToFriendRequest(id: id, action: action)
            await loadFriends()
        } catch {
            errorMessage = error.localizedDescription
        }
    }
}

struct AddFriendSheet: View {
    var onSent: () -> Void
    @Environment(\.dismiss) private var dismiss
    
    @State private var email = ""
    @State private var isSending = false
    @State private var statusMessage: String?
    @State private var isError = false
    
    var body: some View {
        VStack(alignment: .leading, spacing: 18) {
            Text("Zaproś znajomego")
                .font(.system(size: 22, weight: .bold))
                .foregroundColor(CatchMeTheme.textPrimary)
            
            Text("Wpisz adres e-mail osoby, która ma już konto w CatchMe.")
                .font(.system(size: 14))
                .foregroundColor(CatchMeTheme.textSecondary)
            
            CatchMeTextField(placeholder: "Adres e-mail znajomego", text: $email)
                .keyboardType(.emailAddress)
                .accessibilityIdentifier("add_friend_email_field")
            
            if let statusMessage {
                Text(statusMessage)
                    .font(.system(size: 13))
                    .foregroundColor(isError ? .red : CatchMeTheme.primaryGreen)
                    .accessibilityIdentifier("add_friend_status_text")
            }
            
            if isSending {
                HStack {
                    Spacer()
                    ProgressView().tint(CatchMeTheme.primaryGreen)
                    Spacer()
                }
                .frame(height: 52)
            } else {
                PrimaryButton(title: "Wyślij zaproszenie") {
                    Task { await sendRequest() }
                }
                .accessibilityIdentifier("add_friend_submit_button")
            }
            
            Spacer()
        }
        .padding(24)
        .background(CatchMeTheme.background)
    }
    
    private func sendRequest() async {
        isSending = true
        statusMessage = nil
        defer { isSending = false }
        
        do {
            let res = try await APIService.shared.sendFriendRequest(email: email)
            isError = false
            statusMessage = res.message
            email = ""
            onSent()
        } catch {
            isError = true
            statusMessage = error.localizedDescription
        }
    }
}
