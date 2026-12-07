import XCTest
@testable import client

final class CatchMeUnitTests: XCTestCase {

    // MARK: - DashboardViewModel & Dyspo

    func testDashboardViewModelLoadsInitialMockDyspos() {
        let vm = DashboardViewModel()

        XCTAssertEqual(vm.activeDyspos.count, 3, "Powinny załadować się 3 początkowe dyspozycje")
        XCTAssertTrue(vm.activeDyspos.allSatisfy { $0.isActive }, "Wszystkie początkowe dyspozycje powinny być aktywne")
    }

    func testDashboardViewModelAddMyDyspoInsertsAtTop() {
        let vm = DashboardViewModel()
        let initialCount = vm.activeDyspos.count

        vm.addMyDyspo(location: "Budynek B5", intent: "☕️", durationMinutes: 45)

        XCTAssertEqual(vm.activeDyspos.count, initialCount + 1)
        guard let first = vm.activeDyspos.first else {
            return XCTFail("Brak nowo dodanej dyspozycji na początku listy")
        }
        XCTAssertEqual(first.userName, "Ja")
        XCTAssertEqual(first.locationZone, "Budynek B5")
        XCTAssertEqual(first.intentIcon, "☕️")
        XCTAssertTrue(first.isActive)
        XCTAssertGreaterThan(first.endTime.timeIntervalSinceNow, 40 * 60)
    }

    func testDyspoIsActiveReturnsFalseForExpiredDate() {
        let expiredDyspo = Dyspo(
            userName: "Jan",
            locationZone: "Biblioteka",
            intentIcon: "💻",
            endTime: Date().addingTimeInterval(-60)
        )

        XCTAssertFalse(expiredDyspo.isActive, "Dyspozycja z przeszłym endTime nie powinna być aktywna")
    }

    // MARK: - AppDataViewModel

    @MainActor
    func testAppDataViewModelInitialState() {
        let appData = AppDataViewModel()

        XCTAssertTrue(appData.groups.isEmpty)
        XCTAssertTrue(appData.meetings.isEmpty)
        XCTAssertFalse(appData.isLoading)
        XCTAssertFalse(appData.isSubmitting)
        XCTAssertNil(appData.errorMessage)
    }

    // MARK: - AuthValidator

    func testAuthValidatorValidatesEmailProperly() {
        XCTAssertTrue(AuthValidator.isValidEmail("jan.kowalski@catchme.app"))
        XCTAssertFalse(AuthValidator.isValidEmail("niepoprawny-email"))
        XCTAssertFalse(AuthValidator.isValidEmail("brak-domeny@"))
        XCTAssertFalse(AuthValidator.isValidEmail(""))
    }

    func testAuthValidatorLoginValidation() {
        XCTAssertNil(AuthValidator.validateLogin(email: "jan@catchme.app", password: "password123"))
        XCTAssertEqual(
            AuthValidator.validateLogin(email: "zly_email", password: "password123"),
            "Podaj poprawny adres e-mail."
        )
        XCTAssertEqual(
            AuthValidator.validateLogin(email: "jan@catchme.app", password: ""),
            "Wpisz hasło."
        )
    }

    func testAuthValidatorRegistrationValidation() {
        XCTAssertNil(
            AuthValidator.validateRegistration(
                fullName: "Anna Nowak",
                email: "anna@catchme.app",
                password: "StrongPassword1"
            )
        )
        XCTAssertEqual(
            AuthValidator.validateRegistration(fullName: "   ", email: "anna@catchme.app", password: "password123"),
            "Podaj swoje imię."
        )
        XCTAssertEqual(
            AuthValidator.validateRegistration(fullName: "Anna", email: "anna@catchme.app", password: "12345"),
            "Hasło musi mieć co najmniej 8 znaków."
        )
    }

    // MARK: - Modele domenowe (UserModel, GroupModel, MeetingModel)

    func testUserModelFirstNameAndInitials() {
        let user = UserModel(id: "u1", fullName: "Jan Kowalski", email: "jan@catchme.app")

        XCTAssertEqual(user.firstName, "Jan")
        XCTAssertEqual(user.initials, "JK")
    }

    func testGroupModelDecodesSnakeCaseJSON() throws {
        let json = """
        {
            "id": 1,
            "name": "Planszówkowa ekipa",
            "members_count": 6,
            "next_meeting": "Piątek 19:00 · Kufle i Kapsle",
            "invite_link": "catchme.app/join/a1b2c3",
            "icon": "person.3",
            "color_theme": "green"
        }
        """.data(using: .utf8)!

        let group = try JSONDecoder().decode(GroupModel.self, from: json)

        XCTAssertEqual(group.id, 1)
        XCTAssertEqual(group.name, "Planszówkowa ekipa")
        XCTAssertEqual(group.membersCount, 6)
        XCTAssertEqual(group.inviteLink, "catchme.app/join/a1b2c3")
    }

    func testMeetingModelCoordinateComputedProperty() throws {
        let json = """
        {
            "id": 10,
            "day_label": "23",
            "month_label": "PAŹ",
            "title": "Spotkanie: Kufle i Kapsle",
            "details": "Piątek 19:00 · Nowogrodzka 25",
            "group_name": "Ekipa",
            "location_choice": "Pub",
            "place_name": "Kufle i Kapsle",
            "address": "Nowogrodzka 25",
            "latitude": 52.2286,
            "longitude": 21.0124,
            "is_highlighted": true,
            "votes_count": 2
        }
        """.data(using: .utf8)!

        let meeting = try JSONDecoder().decode(MeetingModel.self, from: json)

        XCTAssertNotNil(meeting.coordinate)
        XCTAssertEqual(meeting.coordinate?.latitude ?? 0, 52.2286, accuracy: 0.0001)
        XCTAssertEqual(meeting.coordinate?.longitude ?? 0, 21.0124, accuracy: 0.0001)
    }
}
