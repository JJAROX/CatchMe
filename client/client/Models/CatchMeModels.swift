import SwiftUI
import CoreLocation

struct GroupModel: Identifiable, Codable {
    let id: Int
    let name: String
    let membersCount: Int
    let nextMeeting: String
    let inviteLink: String
    let icon: String
    let colorTheme: String
    
    enum CodingKeys: String, CodingKey {
        case id, name, icon
        case membersCount = "members_count"
        case nextMeeting = "next_meeting"
        case inviteLink = "invite_link"
        case colorTheme = "color_theme"
    }
    
    var iconBg: Color {
        switch colorTheme {
        case "beige": return CatchMeTheme.iconBeigeBg
        case "purple": return CatchMeTheme.iconPurpleBg
        default: return CatchMeTheme.softGreen
        }
    }
    
    var iconFg: Color {
        switch colorTheme {
        case "beige": return CatchMeTheme.iconBeigeFg
        case "purple": return CatchMeTheme.iconPurpleFg
        default: return CatchMeTheme.primaryGreen
        }
    }
}

struct MeetingModel: Identifiable, Codable {
    let id: Int
    let dayLabel: String
    let monthLabel: String
    let title: String
    let details: String
    let groupName: String
    let locationChoice: String
    let placeName: String?
    let address: String?
    let latitude: Double?
    let longitude: Double?
    let isHighlighted: Bool
    let votesCount: Int?
    
    enum CodingKeys: String, CodingKey {
        case id, title, details, address, latitude, longitude
        case dayLabel = "day_label"
        case monthLabel = "month_label"
        case groupName = "group_name"
        case locationChoice = "location_choice"
        case placeName = "place_name"
        case isHighlighted = "is_highlighted"
        case votesCount = "votes_count"
    }
    
    var coordinate: CLLocationCoordinate2D? {
        guard let latitude, let longitude else { return nil }
        return CLLocationCoordinate2D(latitude: latitude, longitude: longitude)
    }
}

struct UserModel: Identifiable, Codable {
    let id: String
    let fullName: String
    let email: String
    let oauthProvider: String?
    
    enum CodingKeys: String, CodingKey {
        case id, email
        case fullName = "full_name"
        case oauthProvider = "oauth_provider"
    }
    
    var firstName: String {
        fullName.split(separator: " ").first.map(String.init) ?? fullName
    }
    
    var initials: String {
        let parts = fullName.split(separator: " ")
        let letters = parts.prefix(2).compactMap { $0.first }
        return letters.isEmpty ? "CM" : String(letters).uppercased()
    }
}

struct AuthResponse: Codable {
    let token: String
    let user: UserModel
}

struct MatchedSlotModel: Identifiable, Codable {
    let id: String
    let title: String
    let dateSubtitle: String
    let dateShort: String
    let availableCount: Int
    let totalMembers: Int
    let attendanceLabel: String
    let isBest: Bool
    
    enum CodingKeys: String, CodingKey {
        case id, title
        case dateSubtitle = "date_subtitle"
        case dateShort = "date_short"
        case availableCount = "available_count"
        case totalMembers = "total_members"
        case attendanceLabel = "attendance_label"
        case isBest = "is_best"
    }
}

struct MatchSlotsResponse: Codable {
    let groupName: String
    let rangeType: String
    let totalMembers: Int
    let slots: [MatchedSlotModel]
    
    enum CodingKeys: String, CodingKey {
        case slots
        case groupName = "group_name"
        case rangeType = "range_type"
        case totalMembers = "total_members"
    }
}

struct VoteCountResponse: Codable {
    let meetingId: Int
    let votesCount: Int
    
    enum CodingKeys: String, CodingKey {
        case meetingId = "meeting_id"
        case votesCount = "votes_count"
    }
}

struct FriendRelationModel: Identifiable, Codable {
    let id: String
    let userId: String
    let fullName: String
    let email: String
    let status: String
    
    enum CodingKeys: String, CodingKey {
        case id, email, status
        case userId = "user_id"
        case fullName = "full_name"
    }
    
    var initials: String {
        let parts = fullName.split(separator: " ")
        let letters = parts.prefix(2).compactMap { $0.first }
        return letters.isEmpty ? "ZN" : String(letters).uppercased()
    }
    
    var avatarColors: (bg: Color, fg: Color) {
        switch abs(fullName.count) % 3 {
        case 0: return (CatchMeTheme.softGreen, CatchMeTheme.primaryGreen)
        case 1: return (CatchMeTheme.iconBeigeBg, CatchMeTheme.iconBeigeFg)
        default: return (CatchMeTheme.iconPurpleBg, CatchMeTheme.iconPurpleFg)
        }
    }
}

struct FriendsResponse: Codable {
    let incomingRequests: [FriendRelationModel]
    let friends: [FriendRelationModel]
    
    enum CodingKeys: String, CodingKey {
        case friends
        case incomingRequests = "incoming_requests"
    }
}

struct MessageResponse: Codable {
    let message: String
}
