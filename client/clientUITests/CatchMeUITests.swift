import XCTest

final class CatchMeUITests: XCTestCase {

    private var app: XCUIApplication!

    override func setUpWithError() throws {
        continueAfterFailure = false
        app = XCUIApplication()
        app.launch()
    }

    // MARK: - Pomocnicze: upewnienie się, że startujemy z ekranu logowania

    private func ensureLoggedOutIfNeeded() {
        let loginButton = app.buttons["login_submit_button"]
        if loginButton.waitForExistence(timeout: 3) {
            return
        }

        let settingsTab = app.buttons["tab_settings"]
        if settingsTab.waitForExistence(timeout: 3) {
            settingsTab.tap()
            let logoutButton = app.buttons["logout_button"]
            if logoutButton.waitForExistence(timeout: 3) {
                logoutButton.tap()
            }
        }
    }

    // MARK: - UAT 1: Walidacja formularza logowania (bez konieczności połączenia z backendem)

    func testLoginFormValidationShowsErrorForInvalidEmail() throws {
        ensureLoggedOutIfNeeded()

        let emailField = app.textFields["login_email_field"]
        XCTAssertTrue(emailField.waitForExistence(timeout: 5), "Pole e-mail na ekranie logowania powinno być widoczne")

        emailField.tap()
        emailField.typeText("niepoprawny-email")

        let submitButton = app.buttons["login_submit_button"]
        XCTAssertTrue(submitButton.exists)
        submitButton.tap()

        let errorText = app.staticTexts["login_error_text"]
        XCTAssertTrue(errorText.waitForExistence(timeout: 3), "Powinien pojawić się komunikat błędu walidacji")
        XCTAssertEqual(errorText.label, "Podaj poprawny adres e-mail.")
    }

    // MARK: - UAT 2: Nawigacja Logowanie -> Rejestracja -> Walidacja -> Powrót

    func testNavigateToRegisterAndValidateShortPassword() throws {
        ensureLoggedOutIfNeeded()

        let goToRegisterButton = app.buttons["go_to_register_button"]
        XCTAssertTrue(goToRegisterButton.waitForExistence(timeout: 5), "Przycisk 'Załóż konto' powinien być widoczny")
        goToRegisterButton.tap()

        let nameField = app.textFields["register_name_field"]
        let emailField = app.textFields["register_email_field"]
        let passwordField = app.secureTextFields["register_password_field"]
        let registerSubmit = app.buttons["register_submit_button"]

        XCTAssertTrue(nameField.waitForExistence(timeout: 5))
        nameField.tap()
        nameField.typeText("Jan Testowy")

        emailField.tap()
        emailField.typeText("jan.uat@catchme.app")

        passwordField.tap()
        passwordField.typeText("12345") // za krótkie hasło (< 8 znaków)

        registerSubmit.tap()

        let errorText = app.staticTexts["register_error_text"]
        XCTAssertTrue(errorText.waitForExistence(timeout: 3), "Walidacja hasła powinna wyświetlić komunikat błędu")
        XCTAssertEqual(errorText.label, "Hasło musi mieć co najmniej 8 znaków.")

        let backToLogin = app.buttons["back_to_login_button"]
        XCTAssertTrue(backToLogin.exists)
        backToLogin.tap()

        XCTAssertTrue(app.buttons["login_submit_button"].waitForExistence(timeout: 3))
    }

    // MARK: - UAT 3: Pełny scenariusz użytkownika (Rejestracja -> Grupy -> Utworzenie grupy -> Kalendarz -> Wylogowanie)

    func testFullUserJourneyRegisterCreateGroupAndNavigateTabs() throws {
        ensureLoggedOutIfNeeded()

        let goToRegisterButton = app.buttons["go_to_register_button"]
        XCTAssertTrue(goToRegisterButton.waitForExistence(timeout: 5))
        goToRegisterButton.tap()

        let uniqueEmail = "uat_\(Int(Date().timeIntervalSince1970))@catchme.app"

        let nameField = app.textFields["register_name_field"]
        XCTAssertTrue(nameField.waitForExistence(timeout: 5))
        nameField.tap()
        nameField.typeText("Patryk UAT")

        let emailField = app.textFields["register_email_field"]
        emailField.tap()
        emailField.typeText(uniqueEmail)

        let passwordField = app.secureTextFields["register_password_field"]
        passwordField.tap()
        passwordField.typeText("TestHaslo123!")

        app.buttons["register_submit_button"].tap()

        // Jeśli backend nie działa, aplikacja pokaże błąd na formularzu rejestracji — obsługujemy to czytelnie
        let homeGreeting = app.staticTexts["home_greeting_text"]
        guard homeGreeting.waitForExistence(timeout: 6) else {
            let registerError = app.staticTexts["register_error_text"]
            XCTAssertTrue(
                registerError.exists,
                "Gdy backend nie odpowiada, użytkownik powinien zobaczyć komunikat błędu."
            )
            return
        }

        // Przejście do zakładki Grupy
        let groupsTab = app.buttons["tab_groups"]
        XCTAssertTrue(groupsTab.waitForExistence(timeout: 3))
        groupsTab.tap()

        // Jeśli wystąpił błąd sieci na ekranie głównym/grupach -> zweryfikuj przycisk 'Spróbuj ponownie'
        let retryButton = app.buttons["retry_connection_button"]
        if retryButton.exists {
            retryButton.tap()
        }

        // Otwarcie formularza tworzenia nowej grupy
        let createGroupNavButton = app.buttons["groups_create_button"]
        XCTAssertTrue(createGroupNavButton.waitForExistence(timeout: 5))
        createGroupNavButton.tap()

        let groupNameField = app.textFields["create_group_name_field"]
        XCTAssertTrue(groupNameField.waitForExistence(timeout: 5))
        groupNameField.tap()
        groupNameField.typeText("Ekipa UAT")

        let submitGroupButton = app.buttons["create_group_submit_button"]
        XCTAssertTrue(submitGroupButton.exists)
        submitGroupButton.tap()

        let inviteLink = app.staticTexts["create_group_invite_link"]
        XCTAssertTrue(inviteLink.waitForExistence(timeout: 5))

        // Powrót i przejście do Kalendarza -> Szukaj terminu
        app.buttons["back_button"].tap()

        let calendarTab = app.buttons["tab_calendar"]
        XCTAssertTrue(calendarTab.waitForExistence(timeout: 3))
        calendarTab.tap()

        let addMeetingButton = app.buttons["calendar_add_meeting_button"]
        XCTAssertTrue(addMeetingButton.waitForExistence(timeout: 5))
        addMeetingButton.tap()

        let weekRangeButton = app.buttons["range_week_button"]
        XCTAssertTrue(weekRangeButton.waitForExistence(timeout: 5))
        weekRangeButton.tap()

        let matchSlotsButton = app.buttons["match_slots_button"]
        if matchSlotsButton.waitForExistence(timeout: 3) {
            matchSlotsButton.tap()
        }

        app.buttons["back_button"].tap()

        // Wylogowanie w Ustawieniach
        let settingsTab = app.buttons["tab_settings"]
        XCTAssertTrue(settingsTab.waitForExistence(timeout: 3))
        settingsTab.tap()

        let logoutButton = app.buttons["logout_button"]
        XCTAssertTrue(logoutButton.waitForExistence(timeout: 5))
        logoutButton.tap()

        XCTAssertTrue(app.buttons["login_submit_button"].waitForExistence(timeout: 5))
    }

    // MARK: - UAT 4: Weryfikacja stanu błędu sieci i ponowienia połączenia ('Spróbuj ponownie')

    func testNetworkErrorCardAndRetryActionWhenPresent() throws {
        let retryButton = app.buttons["retry_connection_button"]
        if retryButton.waitForExistence(timeout: 4) {
            XCTAssertTrue(app.otherElements["error_state_card"].exists || app.staticTexts["error_state_message"].exists)
            retryButton.tap()
            // Po kliknięciu aplikacja ponawia próbę pobrania danych (nie crashuje i nadal renderuje interfejs)
            XCTAssertTrue(app.staticTexts["top_header_logo"].waitForExistence(timeout: 5))
        } else {
            // Jeśli ekran logowania jest aktywny lub dane załadowały się poprawnie — potwierdzamy stabilny stan UI
            let isLoginVisible = app.buttons["login_submit_button"].exists
            let isHomeVisible = app.staticTexts["home_greeting_text"].exists
            XCTAssertTrue(isLoginVisible || isHomeVisible, "Aplikacja powinna wyświetlać ekran logowania, ekran główny lub kartę błędu sieci")
        }
    }
}
