import SwiftUI

struct GroupsView: View {
    @EnvironmentObject var appData: AppDataViewModel
    @State private var searchText = ""
    @State private var showJoinGroupSheet = false
    
    var filteredGroups: [GroupModel] {
        if searchText.isEmpty { return appData.groups }
        return appData.groups.filter { $0.name.localizedCaseInsensitiveContains(searchText) }
    }
    
    var body: some View {
        NavigationStack {
            ScrollView(showsIndicators: false) {
                VStack(alignment: .leading, spacing: 20) {
                    CatchMeTopHeader()
                    if appData.isOfflineMode {
                        OfflineBannerView(lastSyncDate: appData.lastSyncDate) {
                            Task { await appData.loadAll() }
                        }
                    }
                    
                    VStack(alignment: .leading, spacing: 4) {
                        Text("Grupy")
                            .font(.system(size: 28, weight: .bold))
                            .foregroundColor(CatchMeTheme.textPrimary)
                        
                        Text("Wspólne pasje. Wspólne plany.")
                            .font(.system(size: 14))
                            .foregroundColor(CatchMeTheme.textSecondary)
                    }
                    
                    CatchMeSearchBar(placeholder: "Szukaj grupy", text: $searchText)
                        .accessibilityIdentifier("groups_search_field")
                    
                    if appData.isLoading {
                        HStack {
                            Spacer()
                            ProgressView("Pobieranie grup...")
                                .tint(CatchMeTheme.primaryGreen)
                            Spacer()
                        }
                        .padding(.vertical, 30)
                    } else if let error = appData.errorMessage {
                        ErrorStateCard(message: error) {
                            Task { await appData.loadAll() }
                        }
                    } else {
                        HStack {
                            Text("Twoje grupy")
                                .font(.system(size: 16, weight: .semibold))
                                .foregroundColor(CatchMeTheme.textPrimary)
                            
                            Spacer()
                            
                            Text("\(filteredGroups.count) grupy")
                                .font(.system(size: 13, weight: .medium))
                                .foregroundColor(CatchMeTheme.primaryGreen)
                        }
                        
                        if filteredGroups.isEmpty {
                            EmptyStateCard(
                                icon: "magnifyingglass",
                                title: searchText.isEmpty ? "Brak grup" : "Nic nie znaleziono",
                                subtitle: searchText.isEmpty
                                    ? "Utwórz pierwszą grupę poniżej i wyślij link znajomym."
                                    : "Żadna grupa nie pasuje do frazy „\(searchText)”."
                            )
                        } else {
                            VStack(spacing: 12) {
                                ForEach(filteredGroups) { group in
                                    NavigationLink {
                                        FindTimeView(groupName: group.name)
                                    } label: {
                                        GroupListCard(group: group)
                                    }
                                    .buttonStyle(.plain)
                                    .accessibilityIdentifier("group_row_\(group.id)")
                                }
                            }
                        }
                    }
                    
                    NavigationLink {
                        CreateGroupView()
                    } label: {
                        Text("Utwórz grupę")
                            .font(.system(size: 15, weight: .semibold))
                            .foregroundColor(CatchMeTheme.primaryGreen)
                            .frame(maxWidth: .infinity)
                            .frame(height: 50)
                            .background(CatchMeTheme.softGreen)
                            .cornerRadius(12)
                        Button {
                            showJoinGroupSheet = true
                        } label: {
                            HStack(spacing: 8) {
                                Image(systemName: "link.badge.plus")
                                Text("Dołącz do grupy kodem")
                            }
                            .font(.system(size: 15, weight: .semibold))
                            .foregroundColor(CatchMeTheme.primaryGreen)
                            .frame(maxWidth: .infinity)
                            .frame(height: 50)
                            .background(Color.white)
                            .overlay(
                                RoundedRectangle(cornerRadius: 14)
                                    .stroke(CatchMeTheme.softGreenBorder, lineWidth: 1.5)
                            )
                            .cornerRadius(14)
                        }
                        .buttonStyle(.plain)
                        .accessibilityIdentifier("join_group_button")
                    }
                    .accessibilityIdentifier("groups_create_button")
                    .padding(.top, 4)
                }
                .padding(.horizontal, 20)
                .padding(.top, 12)
                .padding(.bottom, 24)
            }
            .sheet(isPresented: $showJoinGroupSheet) {
                JoinGroupSheet()
                    .environmentObject(appData)
                    .presentationDetents([.medium])
                    .presentationDragIndicator(.visible)
            }
            .refreshable {
                await appData.loadAll()
            }
            .background(CatchMeTheme.background)
            .toolbar(.hidden, for: .navigationBar)
            
        }
    }
    
}

struct GroupListCard: View {
    let group: GroupModel
    
    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack(spacing: 12) {
                Image(systemName: group.icon)
                    .font(.system(size: 17))
                    .foregroundColor(group.iconFg)
                    .frame(width: 40, height: 40)
                    .background(group.iconBg)
                    .cornerRadius(10)
                
                VStack(alignment: .leading, spacing: 2) {
                    Text(group.name)
                        .font(.system(size: 15, weight: .semibold))
                        .foregroundColor(CatchMeTheme.textPrimary)
                    
                    Text("\(group.membersCount) członków")
                        .font(.system(size: 12))
                        .foregroundColor(CatchMeTheme.textSecondary)
                }
                
                Spacer()
                
                Image(systemName: "chevron.right")
                    .font(.system(size: 13, weight: .medium))
                    .foregroundColor(CatchMeTheme.textSecondary)
            }
            
            Text(group.nextMeeting)
                .font(.system(size: 12, weight: .medium))
                .foregroundColor(CatchMeTheme.primaryGreen)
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

struct JoinGroupSheet: View {
    @EnvironmentObject var appData: AppDataViewModel
    @Environment(\.dismiss) private var dismiss

    @State private var inviteCode = ""
    @State private var localError: String?

    var body: some View {
        VStack(alignment: .leading, spacing: 18) {
            Text("Dołącz do grupy")
                .font(.system(size: 22, weight: .bold))
                .foregroundColor(CatchMeTheme.textPrimary)

            Text("Wklej link zaproszenia (np. catchme.app/join/a1b2c3) lub sam kod z końca linku.")
                .font(.system(size: 14))
                .foregroundColor(CatchMeTheme.textSecondary)

            CatchMeTextField(placeholder: "Kod lub link zaproszenia", text: $inviteCode)
                .accessibilityIdentifier("join_group_code_field")

            if let localError {
                Text(localError)
                    .font(.system(size: 13))
                    .foregroundColor(.red)
            }

            if appData.isSubmitting {
                HStack {
                    Spacer()
                    ProgressView("Dołączanie...")
                        .tint(CatchMeTheme.primaryGreen)
                    Spacer()
                }
                .frame(height: 52)
            } else {
                PrimaryButton(title: "Dołącz") {
                    Task {
                        localError = nil
                        let success = await appData.joinGroup(inviteCode: inviteCode)
                        if success {
                            dismiss()
                        } else {
                            localError = appData.errorMessage ?? "Nie udało się dołączyć do grupy."
                        }
                    }
                }
                .accessibilityIdentifier("join_group_submit_button")
            }

            Spacer()
        }
        .padding(24)
        .background(CatchMeTheme.background)
    }
}
