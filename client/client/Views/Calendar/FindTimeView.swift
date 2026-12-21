import SwiftUI

struct FindTimeView: View {
    let groupName: String
    
    @State private var selectedRangeIndex = 0
    @State private var proposedSlots: [MatchedSlotModel] = []
    @State private var totalMembers = 1
    @State private var isMatching = false
    @State private var matchError: String?
    
    private var selectedRangeType: String {
        selectedRangeIndex == 0 ? "weekend" : "week"
    }
    
    private var weekendRangeText: String {
            Self.formatUpcomingRange(startWeekday: 6, spanDays: 2) // 6 = Piątek w Calendar
    }
        
    private var weekRangeText: String {
            Self.formatUpcomingRange(startWeekday: 3, spanDays: 2) // 3 = Wtorek w Calendar
    }
        
    private static func formatUpcomingRange(startWeekday: Int, spanDays: Int) -> String {
            let cal = Calendar(identifier: .gregorian)
            let today = cal.startOfDay(for: Date())
            let currentWeekday = cal.component(.weekday, from: today)
            let diff = (startWeekday - currentWeekday + 7) % 7
            let daysToAdd = diff == 0 ? 7 : diff
            
            guard let start = cal.date(byAdding: .day, value: daysToAdd, to: today),
                  let end = cal.date(byAdding: .day, value: spanDays, to: start) else {
                return "Najbliższe dni"
            }
            
            let shortMonths = ["sty", "lut", "mar", "kwi", "maj", "cze", "lip", "sie", "wrz", "paź", "lis", "gru"]
            let d1 = cal.component(.day, from: start)
            let d2 = cal.component(.day, from: end)
            let m2 = shortMonths[cal.component(.month, from: end) - 1]
            return "\(d1)–\(d2) \(m2)"
    }
    
    var body: some View {
        ScrollView(showsIndicators: false) {
            VStack(alignment: .leading, spacing: 20) {
                CatchMeBackHeader(title: "Szukaj terminu")
                
                VStack(alignment: .leading, spacing: 4) {
                    Text("Kiedy się widzimy?")
                        .font(.system(size: 26, weight: .bold))
                        .foregroundColor(CatchMeTheme.textPrimary)
                    
                    Text("Znajdź termin, który pasuje ekipie \(groupName).")
                        .font(.system(size: 14))
                        .foregroundColor(CatchMeTheme.textSecondary)
                }
                
                VStack(alignment: .leading, spacing: 10) {
                    Text("Wybierz przedział czasowy")
                        .font(.system(size: 13, weight: .semibold))
                        .foregroundColor(CatchMeTheme.textPrimary)
                    
                    HStack(spacing: 12) {
                        TimeRangeCard(
                            dates: weekendRangeText,
                            label: "Najbliższy weekend",
                            isSelected: selectedRangeIndex == 0
                        ) {
                            selectedRangeIndex = 0
                        }
                        .accessibilityIdentifier("range_weekend_button")
                        
                        TimeRangeCard(
                            dates: weekRangeText,
                            label: "Ten tydzień",
                            isSelected: selectedRangeIndex == 1
                        ) {
                            selectedRangeIndex = 1
                        }
                        .accessibilityIdentifier("range_week_button")
                    }
                }
                
                if isMatching {
                    HStack {
                        Spacer()
                        ProgressView("Dopasowywanie terminów...")
                            .tint(CatchMeTheme.primaryGreen)
                        Spacer()
                    }
                    .frame(height: 52)
                } else {
                    PrimaryButton(title: "Dopasuj wspólny czas") {
                        Task { await fetchMatchedSlots() }
                    }
                    .accessibilityIdentifier("match_slots_button")
                }
                
                if let matchError {
                    ErrorStateCard(message: matchError) {
                        Task { await fetchMatchedSlots() }
                    }
                } else {
                    VStack(alignment: .leading, spacing: 12) {
                        HStack {
                            Text("Zaproponowane terminy")
                                .font(.system(size: 16, weight: .semibold))
                                .foregroundColor(CatchMeTheme.textPrimary)
                            
                            Spacer()
                            
                            Text("\(proposedSlots.count)")
                                .font(.system(size: 13, weight: .semibold))
                                .foregroundColor(CatchMeTheme.primaryGreen)
                        }
                        
                        if proposedSlots.isEmpty {
                            EmptyStateCard(
                                icon: "clock",
                                title: "Brak dopasowanych terminów",
                                subtitle: "Wybierz przedział i kliknij „Dopasuj wspólny czas”."
                            )
                        } else {
                            VStack(spacing: 10) {
                                ForEach(proposedSlots) { slot in
                                    NavigationLink {
                                        LocationVoteView(
                                            slotTitle: slot.title,
                                            dateShort: slot.dateShort,
                                            groupName: groupName
                                        )
                                    } label: {
                                        ProposedSlotRow(slot: slot)
                                    }
                                    .buttonStyle(.plain)
                                    .accessibilityIdentifier("slot_row_\(slot.id)")
                                }
                            }
                            
                            Text("Na podstawie dostępności \(totalMembers) osób z grupy.")
                                .font(.system(size: 12))
                                .foregroundColor(CatchMeTheme.textSecondary)
                                .padding(.top, 2)
                        }
                    }
                }
            }
            .padding(.horizontal, 20)
            .padding(.top, 12)
            .padding(.bottom, 24)
        }
        .background(CatchMeTheme.background)
        .toolbar(.hidden, for: .navigationBar)
        .task {
            await fetchMatchedSlots()
        }
    }
    
    private func fetchMatchedSlots() async {
        isMatching = true
        matchError = nil
        defer { isMatching = false }
        
        do {
            let response = try await APIService.shared.matchSlots(
                groupName: groupName,
                rangeType: selectedRangeType
            )
            proposedSlots = response.slots
            totalMembers = response.totalMembers
        } catch {
            matchError = error.localizedDescription
        }
    }
}

struct TimeRangeCard: View {
    let dates: String
    let label: String
    let isSelected: Bool
    let action: () -> Void
    
    var body: some View {
        Button(action: action) {
            VStack(alignment: .leading, spacing: 10) {
                HStack {
                    Text(dates)
                        .font(.system(size: 12))
                        .foregroundColor(CatchMeTheme.textSecondary)
                    
                    Spacer()
                    
                    Image(systemName: isSelected ? "checkmark.circle.fill" : "circle")
                        .font(.system(size: 16))
                        .foregroundColor(isSelected ? CatchMeTheme.primaryGreen : CatchMeTheme.borderGray)
                }
                
                Text(label)
                    .font(.system(size: 14, weight: .semibold))
                    .foregroundColor(isSelected ? CatchMeTheme.primaryGreen : CatchMeTheme.textPrimary)
                    .lineLimit(1)
            }
            .padding(14)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(isSelected ? CatchMeTheme.softGreen : Color.white)
            .overlay(
                RoundedRectangle(cornerRadius: 14)
                    .stroke(isSelected ? CatchMeTheme.primaryGreen : CatchMeTheme.borderGray, lineWidth: 1)
            )
            .cornerRadius(14)
        }
        .buttonStyle(.plain)
    }
}

struct ProposedSlotRow: View {
    let slot: MatchedSlotModel
    
    var body: some View {
        HStack(spacing: 12) {
            Image(systemName: "clock")
                .font(.system(size: 16))
                .foregroundColor(slot.isBest ? CatchMeTheme.primaryGreen : CatchMeTheme.textSecondary)
                .frame(width: 40, height: 40)
                .background(slot.isBest ? CatchMeTheme.softGreen : CatchMeTheme.surfaceGray)
                .cornerRadius(10)
            
            VStack(alignment: .leading, spacing: 3) {
                Text(slot.title)
                    .font(.system(size: 15, weight: .semibold))
                    .foregroundColor(CatchMeTheme.textPrimary)
                
                Text(slot.dateSubtitle)
                    .font(.system(size: 12))
                    .foregroundColor(CatchMeTheme.textSecondary)
            }
            
            Spacer()
            
            VStack(alignment: .trailing, spacing: 3) {
                if slot.isBest {
                    Text("Najlepszy termin")
                        .font(.system(size: 11, weight: .medium))
                        .foregroundColor(CatchMeTheme.primaryGreen)
                }
                Text(slot.attendanceLabel)
                    .font(.system(size: 13, weight: .semibold))
                    .foregroundColor(slot.isBest ? CatchMeTheme.primaryGreen : CatchMeTheme.textSecondary)
            }
        }
        .padding(14)
        .background(Color.white)
        .overlay(
            RoundedRectangle(cornerRadius: 16)
                .stroke(slot.isBest ? CatchMeTheme.softGreenBorder : CatchMeTheme.borderGray, lineWidth: 1)
        )
        .cornerRadius(16)
    }
}
