import SwiftUI
import MapKit

struct MeetingMapSheet: View {
    @EnvironmentObject var appData: AppDataViewModel
    let meeting: MeetingModel
    @Environment(\.dismiss) private var dismiss
    @State private var currentVotes: Int?
    @State private var didVote = false
    @State private var showDeleteAlert = false
    
    var body: some View {
        VStack(alignment: .leading, spacing: 18) {
            HStack {
                Text(meeting.title)
                    .font(.system(size: 20, weight: .bold))
                    .foregroundColor(CatchMeTheme.textPrimary)
                Button(role: .destructive) {
                    showDeleteAlert = true
                } label: {
                    HStack(spacing: 8) {
                        Image(systemName: "trash")
                        Text("Usuń spotkanie")
                    }
                    .font(.system(size: 14, weight: .semibold))
                    .foregroundColor(.red)
                    .frame(maxWidth: .infinity)
                    .frame(height: 46)
                    .background(Color.red.opacity(0.08))
                    .cornerRadius(12)
                }
                .buttonStyle(.plain)
                .accessibilityIdentifier("delete_meeting_button")
                Spacer()
                Button {
                    dismiss()
                } label: {
                    Image(systemName: "xmark")
                        .font(.system(size: 13, weight: .semibold))
                        .foregroundColor(CatchMeTheme.textSecondary)
                        .frame(width: 32, height: 32)
                        .background(CatchMeTheme.surfaceGray)
                        .clipShape(Circle())
                }
            }
            
            VStack(alignment: .leading, spacing: 4) {
                Text(meeting.details)
                    .font(.system(size: 14))
                    .foregroundColor(CatchMeTheme.textSecondary)
                Text("Grupa: \(meeting.groupName)")
                    .font(.system(size: 13, weight: .medium))
                    .foregroundColor(CatchMeTheme.primaryGreen)
                HStack {
                    Label("Głosy ekipy: \(currentVotes ?? meeting.votesCount ?? 0)", systemImage: "hand.thumbsup.fill")
                        .font(.system(size: 13, weight: .semibold))
                        .foregroundColor(CatchMeTheme.primaryGreen)
                    
                    Spacer()
                    
                    Button(didVote ? "Zagłosowano" : "Popieram (+1)") {
                        Task {
                            if let updated = await appData.voteForMeeting(meetingId: meeting.id) {
                                currentVotes = updated
                                didVote = true
                            }
                        }
                    }
                    .font(.system(size: 12, weight: .semibold))
                    .foregroundColor(didVote ? CatchMeTheme.textSecondary : .white)
                    .padding(.horizontal, 12)
                    .padding(.vertical, 6)
                    .background(didVote ? CatchMeTheme.surfaceGray : CatchMeTheme.primaryGreen)
                    .cornerRadius(8)
                    .disabled(didVote)
                }
            }
            
            if let coordinate = meeting.coordinate {
                Map(initialPosition: .region(
                    MKCoordinateRegion(
                        center: coordinate,
                        span: MKCoordinateSpan(latitudeDelta: 0.01, longitudeDelta: 0.01)
                    )
                )) {
                    Marker(meeting.placeName ?? meeting.locationChoice, coordinate: coordinate)
                        .tint(CatchMeTheme.primaryGreen)
                }
                .frame(height: 260)
                .cornerRadius(16)
                .overlay(
                    RoundedRectangle(cornerRadius: 16)
                        .stroke(CatchMeTheme.borderGray, lineWidth: 1)
                )
                
                PrimaryButton(title: "Otwórz w Mapach Apple") {
                    let placemark = MKPlacemark(coordinate: coordinate)
                    let mapItem = MKMapItem(placemark: placemark)
                    mapItem.name = meeting.placeName ?? meeting.title
                    mapItem.openInMaps()
                }
            } else {
                EmptyStateCard(
                    icon: "map",
                    title: "Brak współrzędnych",
                    subtitle: "To spotkanie zostało zapisane przed dodaniem mapy."
                )
            }
            
            Spacer()
        }
        .padding(20)
        .background(CatchMeTheme.background)
        .alert("Usunąć spotkanie?", isPresented: $showDeleteAlert) {
            Button("Anuluj", role: .cancel) {}
            Button("Usuń", role: .destructive) {
                Task {
                    let deleted = await appData.deleteMeeting(id: meeting.id)
                    if deleted {
                        dismiss()
                    }
                }
            }
        } message: {
            Text("Spotkanie „\(meeting.title)” zostanie trwale usunięte z listy grupy.")
        }
    }
}
