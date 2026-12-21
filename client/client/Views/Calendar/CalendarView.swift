import SwiftUI

struct CalendarView: View {
    @EnvironmentObject var appData: AppDataViewModel
    
    @State private var displayedMonth: Date = Date()
    @State private var selectedDay: Int? = nil
    @State private var selectedMeeting: MeetingModel? = nil
    
    private let weekdayHeaders = ["Pn", "Wt", "Śr", "Cz", "Pt", "So", "Nd"]
    private let shortMonthsUpper = [
        "STY", "LUT", "MAR", "KWI", "MAJ", "CZE",
        "LIP", "SIE", "WRZ", "PAŹ", "LIS", "GRU"
    ]
    
    private var polishCalendar: Calendar {
        var cal = Calendar(identifier: .gregorian)
        cal.firstWeekday = 2 // Poniedziałek
        cal.locale = Locale(identifier: "pl_PL")
        return cal
    }
    
    private var monthTitle: String {
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "pl_PL")
        formatter.dateFormat = "LLLL yyyy"
        let raw = formatter.string(from: displayedMonth)
        return raw.prefix(1).uppercased() + raw.dropFirst()
    }
    
    private var currentMonthShortUpper: String {
        let idx = polishCalendar.component(.month, from: displayedMonth) - 1
        return shortMonthsUpper[max(0, min(11, idx))]
    }
    
    private var todayDayInDisplayedMonth: Int? {
        let now = Date()
        let sameMonth = polishCalendar.component(.month, from: now) == polishCalendar.component(.month, from: displayedMonth)
        let sameYear = polishCalendar.component(.year, from: now) == polishCalendar.component(.year, from: displayedMonth)
        return (sameMonth && sameYear) ? polishCalendar.component(.day, from: now) : nil
    }
    
    private var daysInMonthGrid: [Int?] {
        guard let monthInterval = polishCalendar.dateInterval(of: .month, for: displayedMonth),
              let daysRange = polishCalendar.range(of: .day, in: .month, for: displayedMonth) else {
            return []
        }
        
        let firstWeekdayOfMonth = polishCalendar.component(.weekday, from: monthInterval.start)
        // Zamiana niedzieli (1) na 7, żeby poniedziałek = 0 pustych pól
        let leadingEmptySlots = (firstWeekdayOfMonth - 2 + 7) % 7
        
        var grid: [Int?] = Array(repeating: nil, count: leadingEmptySlots)
        grid.append(contentsOf: daysRange.map { Optional($0) })
        return grid
    }
    
    private var daysWithMeetings: Set<Int> {
        let monthCode = currentMonthShortUpper
        let matchingDays = appData.meetings.compactMap { meeting -> Int? in
            guard meeting.monthLabel.uppercased() == monthCode else { return nil }
            return Int(meeting.dayLabel.trimmingCharacters(in: .whitespaces))
        }
        return Set(matchingDays)
    }
    
    private var filteredMeetings: [MeetingModel] {
        guard let selectedDay else { return appData.meetings }
        let monthCode = currentMonthShortUpper
        return appData.meetings.filter { meeting in
            meeting.monthLabel.uppercased() == monthCode &&
            Int(meeting.dayLabel.trimmingCharacters(in: .whitespaces)) == selectedDay
        }
    }
    
    private let columns = Array(repeating: GridItem(.flexible(), spacing: 4), count: 7)
    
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
                    
                    HStack(alignment: .top) {
                        VStack(alignment: .leading, spacing: 4) {
                            Text("Kalendarz")
                                .font(.system(size: 28, weight: .bold))
                                .foregroundColor(CatchMeTheme.textPrimary)
                            
                            Text("Zaplanuj czas dla swoich ludzi.")
                                .font(.system(size: 14))
                                .foregroundColor(CatchMeTheme.textSecondary)
                        }
                        
                        Spacer()
                        
                        NavigationLink {
                            FindTimeView(groupName: appData.groups.first?.name ?? "Moja grupa")
                        } label: {
                            Image(systemName: "plus")
                                .font(.system(size: 17, weight: .semibold))
                                .foregroundColor(CatchMeTheme.primaryGreen)
                                .frame(width: 38, height: 38)
                                .background(CatchMeTheme.softGreen)
                                .cornerRadius(10)
                        }
                        .accessibilityIdentifier("calendar_add_meeting_button")
                    }
                    
                    // Karta siatki kalendarza
                    VStack(spacing: 16) {
                        HStack {
                            Text(monthTitle)
                                .font(.system(size: 16, weight: .semibold))
                                .foregroundColor(CatchMeTheme.textPrimary)
                            
                            Spacer()
                            
                            HStack(spacing: 18) {
                                Button {
                                    shiftMonth(by: -1)
                                } label: {
                                    Image(systemName: "chevron.left")
                                        .font(.system(size: 14, weight: .semibold))
                                        .foregroundColor(CatchMeTheme.textSecondary)
                                }
                                .accessibilityIdentifier("calendar_prev_month")
                                
                                Button {
                                    shiftMonth(by: 1)
                                } label: {
                                    Image(systemName: "chevron.right")
                                        .font(.system(size: 14, weight: .semibold))
                                        .foregroundColor(CatchMeTheme.textSecondary)
                                }
                                .accessibilityIdentifier("calendar_next_month")
                            }
                        }
                        
                        // Nagłówki dni tygodnia
                        LazyVGrid(columns: columns, spacing: 8) {
                            ForEach(weekdayHeaders, id: \.self) { dayName in
                                Text(dayName)
                                    .font(.system(size: 12, weight: .medium))
                                    .foregroundColor(CatchMeTheme.textSecondary)
                            }
                        }
                        
                        // Dni miesiąca
                        LazyVGrid(columns: columns, spacing: 10) {
                            ForEach(Array(daysInMonthGrid.enumerated()), id: \.offset) { _, day in
                                if let day {
                                    let isSelected = selectedDay == day
                                    let isToday = todayDayInDisplayedMonth == day
                                    let hasEvent = daysWithMeetings.contains(day)
                                    
                                    Button {
                                        if selectedDay == day {
                                            selectedDay = nil
                                        } else {
                                            selectedDay = day
                                        }
                                    } label: {
                                        VStack(spacing: 4) {
                                            Text("\(day)")
                                                .font(.system(size: 14, weight: (isSelected || isToday) ? .semibold : .regular))
                                                .foregroundColor(
                                                    isSelected ? .white :
                                                        (isToday ? CatchMeTheme.primaryGreen : CatchMeTheme.textPrimary)
                                                )
                                                .frame(width: 34, height: 34)
                                                .background(
                                                    isSelected ? CatchMeTheme.primaryGreen :
                                                        (isToday ? CatchMeTheme.softGreen : Color.clear)
                                                )
                                                .clipShape(Circle())
                                            
                                            Circle()
                                                .fill(hasEvent ? CatchMeTheme.primaryGreen : Color.clear)
                                                .frame(width: 5, height: 5)
                                        }
                                    }
                                    .buttonStyle(.plain)
                                } else {
                                    Color.clear.frame(height: 43)
                                }
                            }
                        }
                    }
                    .padding(18)
                    .background(Color.white)
                    .overlay(
                        RoundedRectangle(cornerRadius: 18)
                            .stroke(CatchMeTheme.borderGray, lineWidth: 1)
                    )
                    .cornerRadius(18)
                    
                    // Lista spotkań (wszystkie lub przefiltrowane na wybrany dzień)
                    VStack(alignment: .leading, spacing: 12) {
                        HStack {
                            Text(selectedDay == nil ? "Nadchodzące spotkania" : "Spotkania (\(selectedDay!) \(currentMonthShortUpper.lowercased()))")
                                .font(.system(size: 16, weight: .semibold))
                                .foregroundColor(CatchMeTheme.textPrimary)
                            
                            Spacer()
                            
                            if selectedDay != nil {
                                Button("Pokaż wszystkie") {
                                    selectedDay = nil
                                }
                                .font(.system(size: 13, weight: .medium))
                                .foregroundColor(CatchMeTheme.primaryGreen)
                            } else {
                                Text("\(filteredMeetings.count)")
                                    .font(.system(size: 13, weight: .semibold))
                                    .foregroundColor(CatchMeTheme.primaryGreen)
                            }
                        }
                        
                        if filteredMeetings.isEmpty {
                            EmptyStateCard(
                                icon: "calendar",
                                title: selectedDay == nil ? "Brak spotkań" : "Brak spotkań tego dnia",
                                subtitle: selectedDay == nil
                                    ? "Kliknij „+” w prawym górnym rogu, aby zaplanować wspólny termin."
                                    : "Wybierz inny dzień z zieloną kropką lub kliknij „Pokaż wszystkie”."
                            )
                        } else {
                            VStack(spacing: 10) {
                                ForEach(filteredMeetings) { meeting in
                                    MeetingCardRow(meeting: meeting)
                                        .onTapGesture {
                                            selectedMeeting = meeting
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
                await appData.loadAll()
            }
            .background(CatchMeTheme.background)
            .toolbar(.hidden, for: .navigationBar)
            .sheet(item: $selectedMeeting) { meeting in
                MeetingMapSheet(meeting: meeting)
                    .environmentObject(appData)
                    .presentationDetents([.medium, .large])
                    .presentationDragIndicator(.visible)
            }
        }
    }
    
    private func shiftMonth(by offset: Int) {
        if let newDate = polishCalendar.date(byAdding: .month, value: offset, to: displayedMonth) {
            displayedMonth = newDate
            selectedDay = nil
        }
    }
}
