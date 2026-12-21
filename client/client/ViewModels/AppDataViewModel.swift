import SwiftUI
import Combine

@MainActor
final class AppDataViewModel: ObservableObject {
    @Published var groups: [GroupModel] = []
    @Published var meetings: [MeetingModel] = []
    
    @Published var isLoading = false
    @Published var isSubmitting = false
    @Published var errorMessage: String?
    @Published var isOfflineMode = false
    @Published var lastSyncDate: Date?
    
    func loadAll() async {
            isLoading = true
            errorMessage = nil
            defer { isLoading = false }
            
            do {
                async let fetchedGroups = APIService.shared.fetchGroups()
                async let fetchedMeetings = APIService.shared.fetchMeetings()
                
                let (loadedGroups, loadedMeetings) = try await (fetchedGroups, fetchedMeetings)
                self.groups = loadedGroups
                self.meetings = loadedMeetings
                self.isOfflineMode = false
                self.lastSyncDate = Date()
                
                OfflineCacheManager.shared.save(groups: loadedGroups, meetings: loadedMeetings)
            } catch {
                // Error Recovery: próba odtworzenia ostatnich danych z lokalnego cache'u
                if let cached = OfflineCacheManager.shared.load() {
                    self.groups = cached.groups
                    self.meetings = cached.meetings
                    self.lastSyncDate = cached.savedAt
                    self.isOfflineMode = true
                    self.errorMessage = nil
                    AppLogger.cache.warning("Przełączono aplikację w tryb offline (odtworzono dane z pamięci podręcznej).")
                } else {
                    self.isOfflineMode = false
                    self.errorMessage = error.localizedDescription
                }
            }
    }
    
    func createGroup(name: String) async -> GroupModel? {
        isSubmitting = true
        errorMessage = nil
        defer { isSubmitting = false }
        
        do {
            let newGroup = try await APIService.shared.createGroup(name: name)
            groups.insert(newGroup, at: 0)
            return newGroup
        } catch {
            errorMessage = error.localizedDescription
            return nil
        }
    }
    
    func submitLocationVote(
            dayLabel: String,
            monthLabel: String,
            slotTitle: String,
            groupName: String,
            locationChoice: String,
            placeName: String,
            address: String,
            latitude: Double,
            longitude: Double
        ) async -> Bool {
            isSubmitting = true
            errorMessage = nil
            defer { isSubmitting = false }
            
            do {
                let newMeeting = try await APIService.shared.createMeetingVote(
                    dayLabel: dayLabel,
                    monthLabel: monthLabel,
                    slotTitle: slotTitle,
                    groupName: groupName,
                    locationChoice: locationChoice,
                    placeName: placeName,
                    address: address,
                    latitude: latitude,
                    longitude: longitude
                )
                meetings.insert(newMeeting, at: 0)
                if let updatedGroups = try? await APIService.shared.fetchGroups() {
                    groups = updatedGroups
                }
                return true
            } catch {
                errorMessage = error.localizedDescription
                return false
            }
        }
        
    func voteForMeeting(meetingId: Int) async -> Int? {
            do {
                let response = try await APIService.shared.voteForMeeting(meetingId: meetingId)
                await loadAll()
                return response.votesCount
            } catch {
                errorMessage = error.localizedDescription
                return nil
            }
    }
}
