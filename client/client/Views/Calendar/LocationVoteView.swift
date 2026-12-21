import SwiftUI
import MapKit

struct MapPlaceOption: Identifiable, Equatable {
    let id = UUID()
    let category: String
    let name: String
    let address: String
    let icon: String
    let latitude: Double
    let longitude: Double
    
    var coordinate: CLLocationCoordinate2D {
        CLLocationCoordinate2D(latitude: latitude, longitude: longitude)
    }
}

struct LocationVoteView: View {
    let slotTitle: String
    let dateShort: String
    let groupName: String
    
    @EnvironmentObject var appData: AppDataViewModel
    @Environment(\.dismiss) private var dismiss
    
    @State private var searchQuery = ""
    @State private var isSearchingMap = false
    @State private var hasVoted = false
    @State private var voteError: String?
    
    @State private var places: [MapPlaceOption] = [
        MapPlaceOption(
            category: "Pub",
            name: "Kufle i Kapsle",
            address: "Nowogrodzka 25, Warszawa",
            icon: "wineglass",
            latitude: 52.2286,
            longitude: 21.0124
        ),
        MapPlaceOption(
            category: "Pizzeria",
            name: "Ciao a Tutti",
            address: "al. Niepodległości 217, Warszawa",
            icon: "fork.knife",
            latitude: 52.2156,
            longitude: 21.0072
        ),
        MapPlaceOption(
            category: "Plener / Park",
            name: "Bulwary Wiślane",
            address: "Wybrzeże Kościuszkowskie, Warszawa",
            icon: "leaf",
            latitude: 52.2401,
            longitude: 21.0315
        )
    ]
    
    @State private var selectedPlaceID: UUID?
    @State private var cameraPosition: MapCameraPosition = .region(
        MKCoordinateRegion(
            center: CLLocationCoordinate2D(latitude: 52.2286, longitude: 21.0150),
            span: MKCoordinateSpan(latitudeDelta: 0.045, longitudeDelta: 0.045)
        )
    )
    
    private var selectedPlace: MapPlaceOption? {
        places.first { $0.id == selectedPlaceID } ?? places.first
    }
    
    var body: some View {
        ScrollView(showsIndicators: false) {
            VStack(alignment: .leading, spacing: 16) {
                CatchMeBackHeader(title: "Wybór lokalizacji")
                
                // Podsumowanie terminu
                HStack(spacing: 12) {
                    Image(systemName: "calendar")
                        .font(.system(size: 16))
                        .foregroundColor(CatchMeTheme.primaryGreen)
                        .frame(width: 38, height: 38)
                        .background(CatchMeTheme.softGreen)
                        .cornerRadius(10)
                    
                    VStack(alignment: .leading, spacing: 2) {
                        Text("Spotkanie: \(slotTitle)")
                            .font(.system(size: 14, weight: .semibold))
                            .foregroundColor(CatchMeTheme.textPrimary)
                        
                        Text("\(dateShort) · \(groupName)")
                            .font(.system(size: 12))
                            .foregroundColor(CatchMeTheme.textSecondary)
                    }
                    
                    Spacer()
                }
                .padding(12)
                .background(Color.white)
                .overlay(
                    RoundedRectangle(cornerRadius: 14)
                        .stroke(CatchMeTheme.borderGray, lineWidth: 1)
                )
                .cornerRadius(14)
                
                VStack(alignment: .leading, spacing: 4) {
                    Text("Gdzie się spotkamy?")
                        .font(.system(size: 22, weight: .bold))
                        .foregroundColor(CatchMeTheme.textPrimary)
                    
                    Text("Wyszukaj lokal na mapie lub wybierz jedną z propozycji.")
                        .font(.system(size: 13))
                        .foregroundColor(CatchMeTheme.textSecondary)
                }
                
                // Wyszukiwarka MapKit (MKLocalSearch)
                HStack(spacing: 8) {
                    CatchMeSearchBar(placeholder: "Szukaj miejsca (np. pizzeria, kawa)...", text: $searchQuery)
                        .accessibilityIdentifier("location_search_field")
                        .onSubmit {
                            Task { await searchPlacesOnMap() }
                        }
                    
                    Button {
                        Task { await searchPlacesOnMap() }
                    } label: {
                        Group {
                            if isSearchingMap {
                                ProgressView()
                                    .tint(.white)
                            } else {
                                Image(systemName: "magnifyingglass")
                                    .font(.system(size: 15, weight: .semibold))
                                    .foregroundColor(.white)
                            }
                        }
                        .frame(width: 44, height: 44)
                        .background(CatchMeTheme.primaryGreen)
                        .cornerRadius(12)
                    }
                    .accessibilityIdentifier("location_search_button")
                }
                
                // Interaktywna mapa z pinezkami
                Map(position: $cameraPosition) {
                    ForEach(places) { place in
                        let isSelected = place.id == selectedPlace?.id
                        Marker(place.name, systemImage: place.icon, coordinate: place.coordinate)
                            .tint(isSelected ? CatchMeTheme.primaryGreen : .gray)
                    }
                }
                .frame(height: 210)
                .cornerRadius(16)
                .overlay(
                    RoundedRectangle(cornerRadius: 16)
                        .stroke(CatchMeTheme.borderGray, lineWidth: 1)
                )
                
                // Lista opcji do wyboru
                VStack(spacing: 10) {
                    ForEach(places) { place in
                        let isSelected = place.id == selectedPlace?.id
                        
                        Button {
                            selectPlace(place)
                        } label: {
                            HStack(spacing: 12) {
                                Image(systemName: place.icon)
                                    .font(.system(size: 15))
                                    .foregroundColor(isSelected ? CatchMeTheme.primaryGreen : CatchMeTheme.textSecondary)
                                    .frame(width: 38, height: 38)
                                    .background(isSelected ? Color.white : CatchMeTheme.surfaceGray)
                                    .cornerRadius(10)
                                
                                VStack(alignment: .leading, spacing: 2) {
                                    Text(place.name)
                                        .font(.system(size: 15, weight: .semibold))
                                        .foregroundColor(CatchMeTheme.textPrimary)
                                        .lineLimit(1)
                                    
                                    Text(place.address)
                                        .font(.system(size: 12))
                                        .foregroundColor(CatchMeTheme.textSecondary)
                                        .lineLimit(1)
                                }
                                
                                Spacer()
                                
                                ZStack {
                                    Circle()
                                        .stroke(isSelected ? CatchMeTheme.primaryGreen : CatchMeTheme.borderGray, lineWidth: 2)
                                        .frame(width: 20, height: 20)
                                    
                                    if isSelected {
                                        Circle()
                                            .fill(CatchMeTheme.primaryGreen)
                                            .frame(width: 10, height: 10)
                                    }
                                }
                            }
                            .padding(12)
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
                
                if let voteError {
                    Text(voteError)
                        .font(.system(size: 13))
                        .foregroundColor(.red)
                }
                
                // Przycisk zatwierdzający głos
                VStack(spacing: 10) {
                    if let current = selectedPlace {
                        Text(hasVoted ? "Zapisano na mapie: \(current.name)" : "Twój wybór: \(current.name)")
                            .font(.system(size: 13))
                            .foregroundColor(hasVoted ? CatchMeTheme.primaryGreen : CatchMeTheme.textSecondary)
                    }
                    
                    if appData.isSubmitting {
                        ProgressView("Zapisywanie lokalizacji...")
                            .tint(CatchMeTheme.primaryGreen)
                            .frame(height: 52)
                    } else {
                        PrimaryButton(title: hasVoted ? "Wróć" : "Oddaj głos") {
                            if hasVoted {
                                dismiss()
                            } else if let chosen = selectedPlace {
                                let parts = dateShort.split(separator: " ").map(String.init)
                                let dayPart = parts.first ?? "25"
                                let monthPart = (parts.count > 1 ? parts[1] : "GRU").uppercased()
                                Task {
                                    let success = await appData.submitLocationVote(
                                        dayLabel: dayPart,
                                        monthLabel: monthPart,
                                        slotTitle: slotTitle,
                                        groupName: groupName,
                                        locationChoice: chosen.category,
                                        placeName: chosen.name,
                                        address: chosen.address,
                                        latitude: chosen.latitude,
                                        longitude: chosen.longitude
                                    )
                                    if success {
                                        hasVoted = true
                                    } else {
                                        voteError = appData.errorMessage ?? "Nie udało się zapisać lokalizacji."
                                    }
                                }
                                Task {
                                    let success = await appData.submitLocationVote(
                                        dayLabel: dayPart,
                                        monthLabel: "PAŹ",
                                        slotTitle: slotTitle,
                                        groupName: groupName,
                                        locationChoice: chosen.category,
                                        placeName: chosen.name,
                                        address: chosen.address,
                                        latitude: chosen.latitude,
                                        longitude: chosen.longitude
                                    )
                                    if success {
                                        hasVoted = true
                                    } else {
                                        voteError = appData.errorMessage ?? "Nie udało się zapisać lokalizacji."
                                    }
                                }
                            }
                        }
                        .accessibilityIdentifier("location_vote_submit_button")
                    }
                }
                .padding(.top, 4)
            }
            .padding(.horizontal, 20)
            .padding(.top, 12)
            .padding(.bottom, 24)
        }
        .background(CatchMeTheme.background)
        .toolbar(.hidden, for: .navigationBar)
        .onAppear {
            if selectedPlaceID == nil, let first = places.first {
                selectPlace(first)
            }
        }
    }
    
    private func selectPlace(_ place: MapPlaceOption) {
        selectedPlaceID = place.id
        hasVoted = false
        voteError = nil
        withAnimation(.easeInOut(duration: 0.35)) {
            cameraPosition = .region(
                MKCoordinateRegion(
                    center: place.coordinate,
                    span: MKCoordinateSpan(latitudeDelta: 0.015, longitudeDelta: 0.015)
                )
            )
        }
    }
    
    private func searchPlacesOnMap() async {
        let query = searchQuery.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !query.isEmpty else { return }
        
        isSearchingMap = true
        voteError = nil
        defer { isSearchingMap = false }
        
        let request = MKLocalSearch.Request()
        request.naturalLanguageQuery = query
        request.region = MKCoordinateRegion(
            center: selectedPlace?.coordinate ?? CLLocationCoordinate2D(latitude: 52.2297, longitude: 21.0122),
            span: MKCoordinateSpan(latitudeDelta: 0.15, longitudeDelta: 0.15)
        )
        
        do {
            let response = try await MKLocalSearch(request: request).start()
            let mapped = response.mapItems.prefix(4).compactMap { item -> MapPlaceOption? in
                guard let name = item.name else { return nil }
                let coord = item.placemark.coordinate
                let addressParts = [
                    item.placemark.thoroughfare,
                    item.placemark.subThoroughfare,
                    item.placemark.locality
                ].compactMap { $0 }
                let formattedAddress = addressParts.isEmpty ? "Wybrana lokalizacja na mapie" : addressParts.joined(separator: " ")
                
                return MapPlaceOption(
                    category: query,
                    name: name,
                    address: formattedAddress,
                    icon: "mappin.and.ellipse",
                    latitude: coord.latitude,
                    longitude: coord.longitude
                )
            }
            
            if mapped.isEmpty {
                voteError = "Nie znaleziono miejsc dla frazy „\(query)”."
            } else {
                places = mapped
                if let first = mapped.first {
                    selectPlace(first)
                }
            }
        } catch {
            voteError = "Nie udało się wyszukać miejsc na mapie."
        }
    }
}
