// =========================================
// Recipe777 – zentrale Übersetzungen (de / ru / en)
// =========================================
// Verwendung im HTML:
//   <span data-i18n="profile.heading">Dein Profil</span>        -> textContent
//   <input data-i18n-placeholder="common.search" />              -> placeholder
//   <a data-i18n-aria-label="common.back"></a>                   -> aria-label
//   <img data-i18n-alt="detail.imgAlt" />                        -> alt
// Verwendung im JS:
//   I18N.t("detail.step", { n: 2 })   -> "Schritt 2"
//   I18N.lang                         -> "de" | "ru" | "en"
//   I18N.setLang("ru")                -> speichert & übersetzt die Seite neu
//   I18N.catTitle(kategorie)          -> Kategorie-Titel in der aktuellen Sprache
// Diese Datei muss VOR allen anderen Skripten eingebunden werden.

(function () {
  const SUPPORTED = ["de", "ru", "en"];
  const FALLBACK = "en";

  const dict = {
    de: {
      // Allgemein
      "nav.recipes": "Rezepte",
      "nav.home": "Startseite",
      "nav.profile": "Profil",
      "common.back": "Zurück",
      "common.search": "Suchen...",
      "common.delete": "Löschen",
      "common.edit": "Bearbeiten",
      "unit.min": "Min.",
      "unit.persons": "Pers.",
      "error.backend": "Keine Verbindung zum Server.",

      // Seitentitel (Browser-Tab)
      "title.home": "Recipe777",
      "title.recipes": "Recipe777 - Kategorien",
      "title.category": "Rezepte - Recipe777",
      "title.detail": "Recipe777 - Rezept",
      "title.login": "Anmelden - Recipe777",
      "title.admin": "Recipe777 - Verwaltung",
      "title.profile": "Recipe777 - Profil",
      "title.favorites": "Recipe777 - Favoriten",
      "fav.title": "Favoriten",
      "fav.add": "Zu Favoriten hinzufügen",
      "fav.remove": "Aus Favoriten entfernen",
      "fav.count": "{n} gespeicherte Rezepte",
      "fav.countOne": "1 gespeichertes Rezept",
      "fav.emptyTitle": "Noch keine Favoriten",
      "fav.emptyHint": "Tippe bei einem Rezept auf das Herz, um es hier zu speichern.",
      "fav.browse": "Rezepte entdecken",
      "title.settings": "Recipe777 - Einstellungen",

      // Startseite
      "home.welcome": "Was kochst du heute?",
      "home.badge": "Empfehlung",
      "home.categoriesTitle": "Kategorien",
      "home.catFish": "Fisch & Meeresfrüchte",
      "home.catSalads": "Salate",
      "home.catBaking": "Gebäck",
      "home.catMains": "Hauptgerichte",
      "home.quoteHeading": "Gedanke des Tages",
      "home.btnExpand": "Zutaten & Details ansehen ⬇",
      "home.btnCollapse": "Zutaten & Details schließen ⬆",
      "home.timeLbl": "Zeit:",
      "home.featured": "Empfehlungen",
      "home.prev": "Vorherige Rezepte",
      "home.next": "Nächste Rezepte",
      "home.ingredientsCount": "{n} Zutaten",
      "home.unavailable": "Rezepte sind gerade nicht erreichbar. Läuft das Backend?",
      "home.catSoups": "Suppen & Eintöpfe",

      // Kategorien-Übersicht & Kategorie
      "recipes.loading": "Lade Kategorien...",
      "recipes.viewRecipes": "Rezepte ansehen",
      "category.default": "Rezepte",
      "category.loading": "Lade Rezepte...",
      "category.empty": "Noch keine Rezepte in dieser Kategorie vorhanden.",
      "search.allPh": "Rezept oder Zutat suchen...",
      "search.catPh": "In dieser Kategorie suchen...",
      "search.clear": "Suche löschen",
      "search.recipes": "Rezepte",
      "search.categories": "Kategorien",
      "search.noResults": "Nichts gefunden für „{q}“",
      "search.noResultsHint": "Versuche einen anderen Begriff oder eine Zutat.",
      "search.count": "{n} Treffer",
      "filter.label": "Filter",
      "filter.quick": "Bis 30 Min.",
      "filter.reset": "Zurücksetzen",
      "filter.noResults": "Keine Rezepte mit diesen Filtern",
      "filter.noResultsHint": "Entferne einen Filter, um mehr Rezepte zu sehen.",
      "tagKind.cuisine": "Küche",
      "tagKind.diet": "Ernährung",
      "tagKind.ingredient": "Zutat",
      "tagKind.occasion": "Anlass",

      // Rezept-Detail
      "detail.loading": "Lade Rezept...",
      "detail.created": "Erstellt am:",
      "detail.ingredients": "Zutaten",
      "detail.instructions": "Zubereitung",
      "detail.step": "Schritt {n}",
      "detail.stepsDone": "{n} von {total} erledigt",
      "detail.stepsAllDone": "Alles erledigt – guten Appetit!",
      "detail.stepsReset": "Zurücksetzen",
      "detail.none": "Kein Rezept ausgewählt",
      "detail.loadError": "Fehler beim Laden des Rezepts",
      "detail.notTranslated": "Dieses Rezept gibt es noch nicht auf Deutsch – hier ist das Original ({lang}).",
      "detail.noDate": "Kein Datum vorhanden",
      "detail.confirmDelete": "Rezept wirklich unwiderruflich löschen?",
      "detail.deleteError": "Fehler beim Löschen",
      "detail.deleteNetError": "Verbindungsfehler beim Löschen",
      "detail.favorite": "Favorit",
      "detail.share": "Teilen",
      "share.title": "Rezept teilen",
      "share.native": "Teilen",
      "share.save": "Bild speichern",
      "share.copy": "Text kopieren",
      "share.copied": "Text und Link kopiert ✓",
      "share.copyManual": "Text markiert – jetzt kopieren (Strg/⌘ + C).",
      "share.failed": "Teilen hat nicht geklappt.",
      "share.close": "Schließen",
      "share.ingredients": "Zutaten",
      "share.more": "und {n} weitere",
      "share.cta": "Rezept in der App ansehen",
      "detail.imgAlt": "Rezeptbild",

      // Login
      "login.heading": "Admin-Zugang",
      "login.subtitle": "Recipe777 Verwaltung",
      "login.password": "Passwort",
      "login.passwordPh": "Admin-Passwort...",
      "login.submit": "Anmelden",
      "login.checking": "Prüfe...",
      "login.invalid": "Ungültiges Passwort",
      "login.backend": "Backend nicht erreichbar.",

      // Admin
      "admin.addTitle": "Rezept hinzufügen",
      "admin.editTitle": "Rezept bearbeiten",
      "admin.fTitle": "Titel des Rezepts",
      "admin.fTitlePh": "z. B. Saftiger Burger",
      "admin.fTime": "Zeit (Min.)",
      "admin.fPortions": "Portionen",
      "admin.fCategory": "Kategorie",
      "admin.fImage": "Rezeptbild hochladen",
      "admin.fIngredients": "Zutaten (jede Zeile eine Zutat)",
      "admin.fIngredientsPh": "500 g Hackfleisch\n1 Zwiebel\nSalz, Pfeffer",
      "admin.fInstructions": "Zubereitung (jede Zeile ein Schritt)",
      "admin.fInstructionsPh": "Fleisch würzen und formen.\nIn der Pfanne von beiden Seiten braten.",
      "admin.save": "Speichern",
      "admin.saveChanges": "Änderungen speichern",
      "admin.saving": "Wird gespeichert...",
      "admin.manageRecipes": "Bestehende Rezepte verwalten",
      "admin.manageCats": "Kategorien verwalten",
      "admin.catIdPh": "ID (z. B. desserts)",
      "admin.catTitleDePh": "Titel Deutsch (z. B. Desserts)",
      "admin.catTitleRuPh": "Titel Russisch",
      "admin.catTitleEnPh": "Titel Englisch",
      "admin.catIconPh": "Icon (z. B. 🍮)",
      "admin.add": "Hinzufügen",
      "admin.cancel": "Abbrechen",
      "admin.fTags": "Tags",
      "admin.manageTags": "Tags verwalten",
      "admin.tagIdPh": "ID (z. B. vegan)",
      "admin.tagKind": "Art",
      "admin.tagCount": "{n} Rezepte",
      "admin.loadTagsError": "Tags konnten nicht geladen werden.",
      "admin.confirmDeleteTag": "Tag „{name}“ löschen? Er wird von {n} Rezepten entfernt.",
      "admin.accessDenied": "Zugriff verweigert: Nur für Administratoren!",
      "admin.logout": "Abmelden",
      "admin.confirmLogout": "Wirklich abmelden?",
      "admin.sessionExpired": "Deine Anmeldung ist abgelaufen. Bitte melde dich neu an.",
      "login.tooMany": "Zu viele Fehlversuche. Bitte in 15 Minuten erneut versuchen.",
      "profile.admin": "Verwaltung",
      "profile.adminPanel": "Admin-Bereich",
      "profile.adminPanelSub": "Rezepte und Kategorien",
      "admin.loadCatsError": "Fehler beim Laden der Kategorien.",
      "admin.confirmDeleteCat": "Kategorie wirklich löschen?",
      "admin.catHasRecipes": "Diese Kategorie enthält noch Rezepte. Verschiebe oder lösche sie zuerst.",
      "admin.loadRecipeError": "Fehler beim Laden des Rezepts zum Bearbeiten",
      "admin.noRecipes": "Keine Rezepte vorhanden.",
      "admin.loadRecipesError": "Fehler beim Laden der Rezepte.",
      "admin.confirmDeleteRecipe": "Möchtest du dieses Rezept wirklich dauerhaft löschen?",
      "admin.deleteFailed": "Löschen fehlgeschlagen.",
      "admin.deleteServerError": "Serverfehler beim Löschen.",
      "admin.updated": "Rezept erfolgreich aktualisiert!",
      "admin.created": "Rezept erfolgreich erstellt!",
      "admin.saveError": "Fehler beim Speichern des Rezepts",
      "admin.texts": "Texte",
      "admin.langHint": "Mindestens eine Sprache ausfüllen. Fehlt eine Übersetzung, zeigt die Seite das Original.",
      "admin.titleMissing": "Bitte einen Titel für {lang} eintragen (oder die Felder dort leeren).",
      "admin.noLanguage": "Bitte mindestens in einer Sprache einen Titel eintragen.",

      // Profil
      "profile.heading": "Dein Profil",
      "profile.account": "Konto",
      "profile.favorites": "Meine Favoriten",
      "profile.favoritesSub": "Deine gespeicherten Rezepte",
      "profile.settings": "Einstellungen",
      "profile.settingsSub": "App-Optionen",
      "profile.legal": "Rechtliches",
      "profile.imprint": "Impressum",
      "profile.imprintSub": "Rechtliche Informationen",
      "profile.privacy": "Datenschutz",
      "profile.privacySub": "Deine Privatsphäre",

      // Nutzer-Konto
      "title.adminLogin": "Admin-Login - Recipe777",
      "title.account": "Recipe777 - Konto",
      "adminLogin.toAccount": "Mit Nutzer-Konto anmelden",
      "profile.signIn": "Anmelden oder registrieren",
      "profile.signInSub": "Favoriten auf allen Geräten",
      "auth.loginHeading": "Willkommen zurück",
      "auth.loginSub": "Melde dich an, um deine Favoriten auf allen Geräten zu haben.",
      "auth.registerHeading": "Konto erstellen",
      "auth.registerSub": "Kostenlos – deine Favoriten werden übernommen.",
      "auth.tabLogin": "Anmelden",
      "auth.tabRegister": "Registrieren",
      "auth.name": "Name",
      "auth.nameHint": "Wird später bei deinen Kommentaren angezeigt.",
      "auth.email": "E-Mail",
      "auth.password": "Passwort",
      "auth.passwordHint": "Mindestens 8 Zeichen.",
      "auth.submitLogin": "Anmelden",
      "auth.submitRegister": "Konto erstellen",
      "auth.adminLink": "Admin-Login mit Passwort",
      "auth.errName": "Bitte gib einen Namen ein.",
      "auth.errEmail": "Bitte gib eine gültige E-Mail-Adresse ein.",
      "auth.errPasswordShort": "Das Passwort braucht mindestens 8 Zeichen.",
      "auth.errPasswordEmpty": "Bitte gib dein Passwort ein.",
      "auth.errEmailTaken": "Mit dieser E-Mail gibt es schon ein Konto. Melde dich an.",
      "auth.errInvalid": "E-Mail oder Passwort ist falsch.",
      "auth.errInput": "Bitte prüfe deine Eingaben.",
      "auth.errServer": "Etwas ist schiefgelaufen. Bitte später erneut versuchen.",
      "account.title": "Mein Konto",
      "account.nameTitle": "Name ändern",
      "account.save": "Speichern",
      "account.saved": "Gespeichert.",
      "account.passwordTitle": "Passwort ändern",
      "account.currentPassword": "Aktuelles Passwort",
      "account.newPassword": "Neues Passwort",
      "account.passwordChanged": "Passwort geändert. Andere Geräte wurden abgemeldet.",
      "account.logout": "Abmelden",
      "account.logoutSub": "Nur auf diesem Gerät",
      "account.logoutAll": "Überall abmelden",
      "account.logoutAllSub": "Auf allen Geräten, auch hier",
      "account.logoutAllConfirm": "Auf allen Geräten abmelden?",
      "account.deleteTitle": "Konto löschen",
      "account.deleteText": "Dein Konto und deine gespeicherten Favoriten werden endgültig gelöscht.",
      "account.deleteBtn": "Konto endgültig löschen",
      "account.deleteConfirm": "Konto wirklich löschen? Das kann nicht rückgängig gemacht werden.",
      "account.deleted": "Dein Konto wurde gelöscht.",
      "account.errWrongPassword": "Das Passwort ist falsch.",
      "account.errSession": "Deine Anmeldung ist abgelaufen. Bitte melde dich neu an.",

      // Einstellungen
      "settings.title": "Einstellungen",
      "settings.backToProfile": "Zurück zum Profil",
      "settings.general": "Allgemein",
      "settings.language": "App-Sprache",
      "settings.cookies": "Cookie-Einstellungen",
      "settings.cookiesSub": "Zustimmung verwalten",
      "settings.about": "Über Recipe777",
      "settings.version": "Version",
      "settings.chooseLang": "Sprache wählen",
      "settings.theme": "Design",
      "settings.chooseTheme": "Design wählen",
      "theme.auto": "Automatisch",
      "theme.autoSub": "Wie im System",
      "theme.light": "Hell",
      "theme.dark": "Dunkel",
      "welcome.title": "Willkommen bei Recipe777!",
      "welcome.sub": "Wähle deine Sprache. Du kannst sie jederzeit in den Einstellungen ändern.",
    },

    ru: {
      "nav.recipes": "Рецепты",
      "nav.home": "Главная",
      "nav.profile": "Профиль",
      "common.back": "Назад",
      "common.search": "Поиск...",
      "common.delete": "Удалить",
      "common.edit": "Изменить",
      "unit.min": "мин",
      "unit.persons": "порц.",
      "error.backend": "Нет соединения с сервером.",

      "title.home": "Recipe777",
      "title.recipes": "Recipe777 - Категории",
      "title.category": "Рецепты - Recipe777",
      "title.detail": "Recipe777 - Рецепт",
      "title.login": "Вход - Recipe777",
      "title.admin": "Recipe777 - Управление",
      "title.profile": "Recipe777 - Профиль",
      "title.favorites": "Recipe777 - Избранное",
      "fav.title": "Избранное",
      "fav.add": "Добавить в избранное",
      "fav.remove": "Убрать из избранного",
      "fav.count": "Сохранено рецептов: {n}",
      "fav.countOne": "Сохранён 1 рецепт",
      "fav.emptyTitle": "В избранном пока пусто",
      "fav.emptyHint": "Нажми на сердечко у рецепта, чтобы сохранить его здесь.",
      "fav.browse": "Смотреть рецепты",
      "title.settings": "Recipe777 - Настройки",

      "home.welcome": "Что приготовим сегодня?",
      "home.badge": "Рекомендуем",
      "home.categoriesTitle": "Категории",
      "home.catFish": "Рыба и Морепродукты",
      "home.catSalads": "Салаты",
      "home.catBaking": "Выпечка",
      "home.catMains": "Главные блюда",
      "home.quoteHeading": "Мысль дня",
      "home.btnExpand": "Посмотреть ингредиенты и детали ⬇",
      "home.btnCollapse": "Скрыть ингредиенты и детали ⬆",
      "home.timeLbl": "Время:",
      "home.featured": "Рекомендуем",
      "home.prev": "Предыдущие рецепты",
      "home.next": "Следующие рецепты",
      "home.ingredientsCount": "{n} ингр.",
      "home.unavailable": "Рецепты сейчас недоступны. Запущен ли бэкенд?",
      "home.catSoups": "Супы и Похлебки",

      "recipes.loading": "Загрузка категорий...",
      "recipes.viewRecipes": "Смотреть рецепты",
      "category.default": "Рецепты",
      "category.loading": "Загрузка рецептов...",
      "category.empty": "В этой категории пока нет рецептов.",
      "search.allPh": "Поиск рецепта или ингредиента...",
      "search.catPh": "Поиск в этой категории...",
      "search.clear": "Очистить поиск",
      "search.recipes": "Рецепты",
      "search.categories": "Категории",
      "search.noResults": "Ничего не найдено по запросу «{q}»",
      "search.noResultsHint": "Попробуй другое слово или ингредиент.",
      "search.count": "Найдено: {n}",
      "filter.label": "Фильтры",
      "filter.quick": "До 30 мин",
      "filter.reset": "Сбросить",
      "filter.noResults": "Нет рецептов с такими фильтрами",
      "filter.noResultsHint": "Убери один из фильтров, чтобы увидеть больше рецептов.",
      "tagKind.cuisine": "Кухня",
      "tagKind.diet": "Питание",
      "tagKind.ingredient": "Ингредиент",
      "tagKind.occasion": "Повод",

      "detail.loading": "Загрузка рецепта...",
      "detail.created": "Добавлено:",
      "detail.ingredients": "Ингредиенты",
      "detail.instructions": "Приготовление",
      "detail.step": "Шаг {n}",
      "detail.stepsDone": "Готово {n} из {total}",
      "detail.stepsAllDone": "Всё готово – приятного аппетита!",
      "detail.stepsReset": "Сбросить",
      "detail.none": "Рецепт не выбран",
      "detail.loadError": "Ошибка при загрузке рецепта",
      "detail.notTranslated": "Этого рецепта пока нет на русском – показан оригинал ({lang}).",
      "detail.noDate": "Дата не указана",
      "detail.confirmDelete": "Удалить рецепт безвозвратно?",
      "detail.deleteError": "Ошибка при удалении",
      "detail.deleteNetError": "Ошибка соединения при удалении",
      "detail.favorite": "В избранное",
      "detail.share": "Поделиться",
      "share.title": "Поделиться рецептом",
      "share.native": "Поделиться",
      "share.save": "Сохранить картинку",
      "share.copy": "Копировать текст",
      "share.copied": "Текст и ссылка скопированы ✓",
      "share.copyManual": "Текст выделен – скопируй его (Ctrl/⌘ + C).",
      "share.failed": "Не получилось поделиться.",
      "share.close": "Закрыть",
      "share.ingredients": "Ингредиенты",
      "share.more": "и ещё {n}",
      "share.cta": "Рецепт в приложении",
      "detail.imgAlt": "Фото рецепта",

      "login.heading": "Вход для администратора",
      "login.subtitle": "Управление Recipe777",
      "login.password": "Пароль",
      "login.passwordPh": "Пароль администратора...",
      "login.submit": "Войти",
      "login.checking": "Проверка...",
      "login.invalid": "Неверный пароль",
      "login.backend": "Сервер недоступен.",

      "admin.addTitle": "Добавить рецепт",
      "admin.editTitle": "Редактировать рецепт",
      "admin.fTitle": "Название рецепта",
      "admin.fTitlePh": "напр. Сочный бургер",
      "admin.fTime": "Время (мин)",
      "admin.fPortions": "Порции",
      "admin.fCategory": "Категория",
      "admin.fImage": "Загрузить фото рецепта",
      "admin.fIngredients": "Ингредиенты (каждая строка — один ингредиент)",
      "admin.fIngredientsPh": "500 г фарша\n1 луковица\nСоль, перец",
      "admin.fInstructions": "Приготовление (каждая строка — один шаг)",
      "admin.fInstructionsPh": "Посолить мясо и сформировать котлеты.\nОбжарить на сковороде с обеих сторон.",
      "admin.save": "Сохранить",
      "admin.saveChanges": "Сохранить изменения",
      "admin.saving": "Сохранение...",
      "admin.manageRecipes": "Управление рецептами",
      "admin.manageCats": "Управление категориями",
      "admin.catIdPh": "ID (напр. desserts)",
      "admin.catTitleDePh": "Название по-немецки (напр. Desserts)",
      "admin.catTitleRuPh": "Название по-русски (напр. Десерты)",
      "admin.catTitleEnPh": "Название по-английски",
      "admin.catIconPh": "Иконка (напр. 🍮)",
      "admin.add": "Добавить",
      "admin.cancel": "Отмена",
      "admin.fTags": "Теги",
      "admin.manageTags": "Управление тегами",
      "admin.tagIdPh": "ID (напр. vegan)",
      "admin.tagKind": "Тип",
      "admin.tagCount": "Рецептов: {n}",
      "admin.loadTagsError": "Не удалось загрузить теги.",
      "admin.confirmDeleteTag": "Удалить тег «{name}»? Он будет убран у рецептов: {n}.",
      "admin.accessDenied": "Доступ запрещён: только для администраторов!",
      "admin.logout": "Выйти",
      "admin.confirmLogout": "Точно выйти?",
      "admin.sessionExpired": "Срок входа истёк. Войди заново.",
      "login.tooMany": "Слишком много неудачных попыток. Попробуй через 15 минут.",
      "profile.admin": "Управление",
      "profile.adminPanel": "Админ-панель",
      "profile.adminPanelSub": "Рецепты и категории",
      "admin.loadCatsError": "Ошибка при загрузке категорий.",
      "admin.confirmDeleteCat": "Удалить категорию?",
      "admin.catHasRecipes": "В этой категории ещё есть рецепты. Сначала перенеси или удали их.",
      "admin.loadRecipeError": "Ошибка при загрузке рецепта для редактирования",
      "admin.noRecipes": "Рецептов пока нет.",
      "admin.loadRecipesError": "Ошибка при загрузке рецептов.",
      "admin.confirmDeleteRecipe": "Вы действительно хотите удалить этот рецепт навсегда?",
      "admin.deleteFailed": "Не удалось удалить.",
      "admin.deleteServerError": "Ошибка сервера при удалении.",
      "admin.updated": "Рецепт успешно обновлён!",
      "admin.created": "Рецепт успешно создан!",
      "admin.saveError": "Ошибка при сохранении рецепта",
      "admin.texts": "Тексты",
      "admin.langHint": "Заполни хотя бы один язык. Если перевода нет, сайт покажет оригинал.",
      "admin.titleMissing": "Укажи название для {lang} (или очисти там поля).",
      "admin.noLanguage": "Укажи название хотя бы на одном языке.",

      "profile.heading": "Твой профиль",
      "profile.account": "Аккаунт",
      "profile.favorites": "Избранное",
      "profile.favoritesSub": "Сохранённые рецепты",
      "profile.settings": "Настройки",
      "profile.settingsSub": "Параметры приложения",
      "profile.legal": "Правовая информация",
      "profile.imprint": "Выходные данные",
      "profile.imprintSub": "Юридическая информация",
      "profile.privacy": "Конфиденциальность",
      "profile.privacySub": "Твои личные данные",

      // Nutzer-Konto
      "title.adminLogin": "Вход для администратора - Recipe777",
      "title.account": "Recipe777 - Аккаунт",
      "adminLogin.toAccount": "Войти через аккаунт",
      "profile.signIn": "Войти или зарегистрироваться",
      "profile.signInSub": "Избранное на всех устройствах",
      "auth.loginHeading": "С возвращением",
      "auth.loginSub": "Войди, чтобы избранное было на всех твоих устройствах.",
      "auth.registerHeading": "Создать аккаунт",
      "auth.registerSub": "Бесплатно — твоё избранное сохранится.",
      "auth.tabLogin": "Вход",
      "auth.tabRegister": "Регистрация",
      "auth.name": "Имя",
      "auth.nameHint": "Позже будет показываться у твоих комментариев.",
      "auth.email": "E-mail",
      "auth.password": "Пароль",
      "auth.passwordHint": "Минимум 8 символов.",
      "auth.submitLogin": "Войти",
      "auth.submitRegister": "Создать аккаунт",
      "auth.adminLink": "Вход администратора по паролю",
      "auth.errName": "Введи имя.",
      "auth.errEmail": "Введи корректный e-mail.",
      "auth.errPasswordShort": "Пароль должен быть не короче 8 символов.",
      "auth.errPasswordEmpty": "Введи пароль.",
      "auth.errEmailTaken": "Аккаунт с этим e-mail уже есть. Войди в него.",
      "auth.errInvalid": "Неверный e-mail или пароль.",
      "auth.errInput": "Проверь введённые данные.",
      "auth.errServer": "Что-то пошло не так. Попробуй позже.",
      "account.title": "Мой аккаунт",
      "account.nameTitle": "Изменить имя",
      "account.save": "Сохранить",
      "account.saved": "Сохранено.",
      "account.passwordTitle": "Сменить пароль",
      "account.currentPassword": "Текущий пароль",
      "account.newPassword": "Новый пароль",
      "account.passwordChanged": "Пароль изменён. На других устройствах выполнен выход.",
      "account.logout": "Выйти",
      "account.logoutSub": "Только на этом устройстве",
      "account.logoutAll": "Выйти везде",
      "account.logoutAllSub": "На всех устройствах, включая это",
      "account.logoutAllConfirm": "Выйти на всех устройствах?",
      "account.deleteTitle": "Удалить аккаунт",
      "account.deleteText": "Аккаунт и сохранённое избранное будут удалены безвозвратно.",
      "account.deleteBtn": "Удалить аккаунт навсегда",
      "account.deleteConfirm": "Точно удалить аккаунт? Это нельзя отменить.",
      "account.deleted": "Аккаунт удалён.",
      "account.errWrongPassword": "Неверный пароль.",
      "account.errSession": "Сеанс истёк. Войди снова.",

      "settings.title": "Настройки",
      "settings.backToProfile": "Назад в профиль",
      "settings.general": "Общие",
      "settings.language": "Язык приложения",
      "settings.cookies": "Настройки cookie",
      "settings.cookiesSub": "Управление согласием",
      "settings.about": "О Recipe777",
      "settings.version": "Версия",
      "settings.chooseLang": "Выбрать язык",
      "settings.theme": "Оформление",
      "settings.chooseTheme": "Выбрать оформление",
      "theme.auto": "Авто",
      "theme.autoSub": "Как в системе",
      "theme.light": "Светлая",
      "theme.dark": "Тёмная",
      "welcome.title": "Добро пожаловать в Recipe777!",
      "welcome.sub": "Выбери язык. Его можно поменять в любой момент в настройках.",
    },

    en: {
      "nav.recipes": "Recipes",
      "nav.home": "Home",
      "nav.profile": "Profile",
      "common.back": "Back",
      "common.search": "Search...",
      "common.delete": "Delete",
      "common.edit": "Edit",
      "unit.min": "min",
      "unit.persons": "servings",
      "error.backend": "No connection to the server.",

      "title.home": "Recipe777",
      "title.recipes": "Recipe777 - Categories",
      "title.category": "Recipes - Recipe777",
      "title.detail": "Recipe777 - Recipe",
      "title.login": "Sign in - Recipe777",
      "title.admin": "Recipe777 - Admin",
      "title.profile": "Recipe777 - Profile",
      "title.favorites": "Recipe777 - Favorites",
      "fav.title": "Favorites",
      "fav.add": "Add to favorites",
      "fav.remove": "Remove from favorites",
      "fav.count": "{n} saved recipes",
      "fav.countOne": "1 saved recipe",
      "fav.emptyTitle": "No favorites yet",
      "fav.emptyHint": "Tap the heart on a recipe to save it here.",
      "fav.browse": "Browse recipes",
      "title.settings": "Recipe777 - Settings",

      "home.welcome": "What are you cooking today?",
      "home.badge": "Recommended",
      "home.categoriesTitle": "Categories",
      "home.catFish": "Fish & Seafood",
      "home.catSalads": "Salads",
      "home.catBaking": "Baking",
      "home.catMains": "Main Dishes",
      "home.quoteHeading": "Thought of the Day",
      "home.btnExpand": "View Ingredients & Details ⬇",
      "home.btnCollapse": "Close Ingredients & Details ⬆",
      "home.timeLbl": "Time:",
      "home.featured": "Recommended",
      "home.prev": "Previous recipes",
      "home.next": "Next recipes",
      "home.ingredientsCount": "{n} ingredients",
      "home.unavailable": "Recipes are unavailable right now. Is the backend running?",
      "home.catSoups": "Soups & Stews",

      "recipes.loading": "Loading categories...",
      "recipes.viewRecipes": "View recipes",
      "category.default": "Recipes",
      "category.loading": "Loading recipes...",
      "category.empty": "No recipes in this category yet.",
      "search.allPh": "Search recipes or ingredients...",
      "search.catPh": "Search in this category...",
      "search.clear": "Clear search",
      "search.recipes": "Recipes",
      "search.categories": "Categories",
      "search.noResults": "No results for “{q}”",
      "search.noResultsHint": "Try another word or an ingredient.",
      "search.count": "{n} results",
      "filter.label": "Filters",
      "filter.quick": "Under 30 min",
      "filter.reset": "Reset",
      "filter.noResults": "No recipes match these filters",
      "filter.noResultsHint": "Remove a filter to see more recipes.",
      "tagKind.cuisine": "Cuisine",
      "tagKind.diet": "Diet",
      "tagKind.ingredient": "Ingredient",
      "tagKind.occasion": "Occasion",

      "detail.loading": "Loading recipe...",
      "detail.created": "Added on:",
      "detail.ingredients": "Ingredients",
      "detail.instructions": "Instructions",
      "detail.step": "Step {n}",
      "detail.stepsDone": "{n} of {total} done",
      "detail.stepsAllDone": "All done – enjoy your meal!",
      "detail.stepsReset": "Reset",
      "detail.none": "No recipe selected",
      "detail.loadError": "Error loading the recipe",
      "detail.notTranslated": "This recipe isn't available in English yet – showing the original ({lang}).",
      "detail.noDate": "No date available",
      "detail.confirmDelete": "Permanently delete this recipe?",
      "detail.deleteError": "Error while deleting",
      "detail.deleteNetError": "Connection error while deleting",
      "detail.favorite": "Favorite",
      "detail.share": "Share",
      "share.title": "Share recipe",
      "share.native": "Share",
      "share.save": "Save image",
      "share.copy": "Copy text",
      "share.copied": "Text and link copied ✓",
      "share.copyManual": "Text selected – copy it now (Ctrl/⌘ + C).",
      "share.failed": "Sharing didn’t work.",
      "share.close": "Close",
      "share.ingredients": "Ingredients",
      "share.more": "and {n} more",
      "share.cta": "See the recipe in the app",
      "detail.imgAlt": "Recipe image",

      "login.heading": "Admin Access",
      "login.subtitle": "Recipe777 Management",
      "login.password": "Password",
      "login.passwordPh": "Admin password...",
      "login.submit": "Sign in",
      "login.checking": "Checking...",
      "login.invalid": "Invalid password",
      "login.backend": "Backend not reachable.",

      "admin.addTitle": "Add recipe",
      "admin.editTitle": "Edit recipe",
      "admin.fTitle": "Recipe title",
      "admin.fTitlePh": "e.g. Juicy Burger",
      "admin.fTime": "Time (min)",
      "admin.fPortions": "Servings",
      "admin.fCategory": "Category",
      "admin.fImage": "Upload recipe image",
      "admin.fIngredients": "Ingredients (one per line)",
      "admin.fIngredientsPh": "500 g ground beef\n1 onion\nSalt, pepper",
      "admin.fInstructions": "Instructions (one step per line)",
      "admin.fInstructionsPh": "Season and shape the meat.\nFry on both sides in a pan.",
      "admin.save": "Save",
      "admin.saveChanges": "Save changes",
      "admin.saving": "Saving...",
      "admin.manageRecipes": "Manage existing recipes",
      "admin.manageCats": "Manage categories",
      "admin.catIdPh": "ID (e.g. desserts)",
      "admin.catTitleDePh": "Title German (e.g. Desserts)",
      "admin.catTitleRuPh": "Title Russian",
      "admin.catTitleEnPh": "Title English (e.g. Desserts)",
      "admin.catIconPh": "Icon (e.g. 🍮)",
      "admin.add": "Add",
      "admin.cancel": "Cancel",
      "admin.fTags": "Tags",
      "admin.manageTags": "Manage tags",
      "admin.tagIdPh": "ID (e.g. vegan)",
      "admin.tagKind": "Type",
      "admin.tagCount": "{n} recipes",
      "admin.loadTagsError": "Could not load tags.",
      "admin.confirmDeleteTag": "Delete tag “{name}”? It will be removed from {n} recipes.",
      "admin.accessDenied": "Access denied: administrators only!",
      "admin.logout": "Log out",
      "admin.confirmLogout": "Really log out?",
      "admin.sessionExpired": "Your login has expired. Please log in again.",
      "login.tooMany": "Too many failed attempts. Please try again in 15 minutes.",
      "profile.admin": "Management",
      "profile.adminPanel": "Admin area",
      "profile.adminPanelSub": "Recipes and categories",
      "admin.loadCatsError": "Error loading categories.",
      "admin.confirmDeleteCat": "Really delete this category?",
      "admin.catHasRecipes": "This category still contains recipes. Move or delete them first.",
      "admin.loadRecipeError": "Error loading the recipe for editing",
      "admin.noRecipes": "No recipes yet.",
      "admin.loadRecipesError": "Error loading recipes.",
      "admin.confirmDeleteRecipe": "Do you really want to permanently delete this recipe?",
      "admin.deleteFailed": "Delete failed.",
      "admin.deleteServerError": "Server error while deleting.",
      "admin.updated": "Recipe updated successfully!",
      "admin.created": "Recipe created successfully!",
      "admin.saveError": "Error saving the recipe",
      "admin.texts": "Texts",
      "admin.langHint": "Fill in at least one language. If a translation is missing, the site shows the original.",
      "admin.titleMissing": "Please enter a title for {lang} (or clear the fields there).",
      "admin.noLanguage": "Please enter a title in at least one language.",

      "profile.heading": "Your Profile",
      "profile.account": "Account",
      "profile.favorites": "My Favorites",
      "profile.favoritesSub": "Your saved recipes",
      "profile.settings": "Settings",
      "profile.settingsSub": "App options",
      "profile.legal": "Legal",
      "profile.imprint": "Imprint",
      "profile.imprintSub": "Legal information",
      "profile.privacy": "Privacy",
      "profile.privacySub": "Your privacy",

      // Nutzer-Konto
      "title.adminLogin": "Admin Login - Recipe777",
      "title.account": "Recipe777 - Account",
      "adminLogin.toAccount": "Sign in with an account",
      "profile.signIn": "Sign in or register",
      "profile.signInSub": "Favorites on all your devices",
      "auth.loginHeading": "Welcome back",
      "auth.loginSub": "Sign in to have your favorites on all your devices.",
      "auth.registerHeading": "Create account",
      "auth.registerSub": "Free – your favorites come with you.",
      "auth.tabLogin": "Sign in",
      "auth.tabRegister": "Register",
      "auth.name": "Name",
      "auth.nameHint": "Shown with your comments later on.",
      "auth.email": "Email",
      "auth.password": "Password",
      "auth.passwordHint": "At least 8 characters.",
      "auth.submitLogin": "Sign in",
      "auth.submitRegister": "Create account",
      "auth.adminLink": "Admin login with password",
      "auth.errName": "Please enter a name.",
      "auth.errEmail": "Please enter a valid email address.",
      "auth.errPasswordShort": "The password needs at least 8 characters.",
      "auth.errPasswordEmpty": "Please enter your password.",
      "auth.errEmailTaken": "An account with this email already exists. Please sign in.",
      "auth.errInvalid": "Wrong email or password.",
      "auth.errInput": "Please check your input.",
      "auth.errServer": "Something went wrong. Please try again later.",
      "account.title": "My account",
      "account.nameTitle": "Change name",
      "account.save": "Save",
      "account.saved": "Saved.",
      "account.passwordTitle": "Change password",
      "account.currentPassword": "Current password",
      "account.newPassword": "New password",
      "account.passwordChanged": "Password changed. Other devices have been signed out.",
      "account.logout": "Sign out",
      "account.logoutSub": "On this device only",
      "account.logoutAll": "Sign out everywhere",
      "account.logoutAllSub": "On all devices, including this one",
      "account.logoutAllConfirm": "Sign out on all devices?",
      "account.deleteTitle": "Delete account",
      "account.deleteText": "Your account and saved favorites will be deleted permanently.",
      "account.deleteBtn": "Delete account permanently",
      "account.deleteConfirm": "Really delete your account? This cannot be undone.",
      "account.deleted": "Your account has been deleted.",
      "account.errWrongPassword": "The password is wrong.",
      "account.errSession": "Your session has expired. Please sign in again.",

      "settings.title": "Settings",
      "settings.backToProfile": "Back to profile",
      "settings.general": "General",
      "settings.language": "App language",
      "settings.cookies": "Cookie settings",
      "settings.cookiesSub": "Manage consent",
      "settings.about": "About Recipe777",
      "settings.version": "Version",
      "settings.chooseLang": "Choose language",
      "settings.theme": "Appearance",
      "settings.chooseTheme": "Choose appearance",
      "theme.auto": "Automatic",
      "theme.autoSub": "Match system",
      "theme.light": "Light",
      "theme.dark": "Dark",
      "welcome.title": "Welcome to Recipe777!",
      "welcome.sub": "Choose your language. You can change it any time in the settings.",
    },
  };

  const LOCALES = { de: "de-DE", ru: "ru-RU", en: "en-GB" };

  function savedLang() {
    try {
      const v = localStorage.getItem("appLang");
      return SUPPORTED.includes(v) ? v : null;
    } catch (e) {
      return null; /* localStorage blockiert (z. B. privater Modus) */
    }
  }

  // Erste unterstützte Sprache aus den Browser-Einstellungen
  // (z. B. ["uk-UA", "ru", "en"] -> "ru"); sonst Englisch.
  function browserLang() {
    const list = navigator.languages?.length ? navigator.languages : [navigator.language || ""];
    for (const tag of list) {
      const code = String(tag).slice(0, 2).toLowerCase();
      if (SUPPORTED.includes(code)) return code;
    }
    return FALLBACK;
  }

  // Gespeicherte Wahl hat Vorrang, sonst Browsersprache
  const isFirstVisit = savedLang() === null;
  const detectLang = () => savedLang() || browserLang();

  let lang = detectLang();

  function t(key, vars) {
    let str = (dict[lang] && dict[lang][key]) ?? dict[FALLBACK][key] ?? key;
    if (vars) {
      Object.keys(vars).forEach((k) => {
        str = str.replace(new RegExp(`\\{${k}\\}`, "g"), vars[k]);
      });
    }
    return str;
  }

  const ATTRS = [
    ["data-i18n-placeholder", "placeholder"],
    ["data-i18n-aria-label", "aria-label"],
    ["data-i18n-alt", "alt"],
    ["data-i18n-title", "title"],
  ];

  function apply(root) {
    const scope = root || document;
    scope.querySelectorAll("[data-i18n]").forEach((el) => {
      el.textContent = t(el.getAttribute("data-i18n"));
    });
    ATTRS.forEach(([dataAttr, attr]) => {
      scope.querySelectorAll(`[${dataAttr}]`).forEach((el) => {
        el.setAttribute(attr, t(el.getAttribute(dataAttr)));
      });
    });
    if (!root) document.documentElement.lang = lang;
  }

  function setLang(newLang) {
    if (!SUPPORTED.includes(newLang)) return;
    lang = newLang;
    try {
      localStorage.setItem("appLang", newLang);
    } catch (e) {
      /* Auswahl gilt dann nur bis zum Neuladen */
    }
    apply();
    document.dispatchEvent(new CustomEvent("languagechange", { detail: { lang } }));
  }

  window.I18N = {
    get lang() {
      return lang;
    },
    get locale() {
      return LOCALES[lang];
    },
    supported: SUPPORTED,
    names: { de: "Deutsch", ru: "Русский", en: "English" },
    t,
    apply,
    setLang,
    // Kategorie aus /api/categories -> Titel in der aktuellen Sprache
    catTitle(cat) {
      return (cat && cat.titles && cat.titles[lang]) || (cat && cat.title) || "";
    },
  };

  // Erster Besuch: Sprachwahl anbieten (vorausgewählt = Browsersprache).
  // Schließen ohne Auswahl übernimmt die vorausgewählte Sprache – das Fenster
  // erscheint also nur einmal.
  function showWelcome() {
    const backdrop = document.createElement("div");
    backdrop.className = "sheet-backdrop";
    const sheet = document.createElement("div");
    sheet.className = "bottom-sheet welcome-sheet";
    sheet.setAttribute("role", "dialog");
    sheet.setAttribute("aria-modal", "true");
    sheet.setAttribute("aria-labelledby", "welcome-title");

    const names = window.I18N.names;
    sheet.innerHTML = `
      <div class="sheet-handle" aria-hidden="true"></div>
      <h2 class="sheet-title" id="welcome-title" data-i18n="welcome.title"></h2>
      <p class="sheet-sub" data-i18n="welcome.sub"></p>
      <div class="lang-options" role="radiogroup" aria-labelledby="welcome-title">
        ${SUPPORTED.map(
          (code) => `<button type="button" class="lang-option" role="radio" data-lang="${code}" lang="${code}">
            <span class="lang-check" aria-hidden="true"></span>${names[code]}
          </button>`,
        ).join("")}
      </div>`;
    document.body.append(backdrop, sheet);

    const options = sheet.querySelectorAll(".lang-option");
    const mark = () =>
      options.forEach((opt) => {
        const selected = opt.dataset.lang === lang;
        opt.classList.toggle("selected", selected);
        opt.setAttribute("aria-checked", String(selected));
      });

    function close() {
      setLang(lang); // Wahl merken, damit das Fenster nicht wieder kommt
      document.removeEventListener("keydown", onKey);
      sheet.classList.remove("open");
      backdrop.classList.remove("open");
      setTimeout(() => {
        sheet.remove();
        backdrop.remove();
      }, 250);
    }
    const onKey = (e) => {
      if (e.key === "Escape") close();
    };

    options.forEach((opt) =>
      opt.addEventListener("click", () => {
        const changed = opt.dataset.lang !== lang;
        setLang(opt.dataset.lang); // übersetzt Seite + Fenster sofort
        mark();
        // Per JS erzeugte Inhalte (Karten, Vers des Tages) kennen nur die
        // Sprache beim Laden – bei anderer Wahl die Seite neu laden.
        setTimeout(changed ? () => location.reload() : close, 250);
      }),
    );
    backdrop.addEventListener("click", close);
    document.addEventListener("keydown", onKey);

    apply(sheet);
    mark();
    requestAnimationFrame(() => {
      sheet.classList.add("open");
      backdrop.classList.add("open");
      sheet.querySelector(".lang-option.selected")?.focus();
    });
  }

  function init() {
    apply();
    if (isFirstVisit) showWelcome();
  }

  // Seite sofort übersetzen (Skript steht am Ende von <body>)
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
