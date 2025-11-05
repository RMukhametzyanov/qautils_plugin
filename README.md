# QA Utils - HTTP Request Logger

Chrome расширение для логирования HTTP запросов и генерации Python функций.

## Возможности

- ✅ Перехват всех HTTP запросов на странице
- ✅ Отображение метода, URL, тела запроса и ответа
- ✅ Выбор запросов через чекбоксы
- ✅ Генерация Python функций для выбранных запросов
- ✅ Современный и удобный интерфейс

## Архитектура (SOLID принципы)

Расширение построено с использованием принципов SOLID:

- **Single Responsibility Principle**: Каждый класс отвечает за одну задачу
  - `RequestStorage` - хранение запросов
  - `RequestInterceptor` - перехват запросов
  - `RequestModel` - модель данных запроса
  - `PythonCodeGenerator` - генерация Python кода
  - `PopupController` - управление UI

- **Open/Closed Principle**: Классы открыты для расширения, закрыты для модификации
- **Liskov Substitution Principle**: Используется полиморфизм через интерфейсы
- **Interface Segregation Principle**: Четкое разделение ответственности
- **Dependency Inversion Principle**: Зависимости через инъекцию

## Установка

### Шаг 1: Подготовка иконок

Создайте иконки для расширения (или используйте placeholder):
- `icons/icon16.png` (16x16 пикселей)
- `icons/icon48.png` (48x48 пикселей)
- `icons/icon128.png` (128x128 пикселей)

Вы можете использовать онлайн генераторы или создать простые цветные квадраты с текстом.

### Шаг 2: Загрузка расширения в Chrome

1. Откройте Chrome и перейдите по адресу: `chrome://extensions/`

2. Включите **"Режим разработчика"** (Developer mode) в правом верхнем углу

3. Нажмите кнопку **"Загрузить распакованное расширение"** (Load unpacked)

4. Выберите папку `qautils_plugin` (корневая папка проекта)

5. Расширение будет установлено и появится в списке расширений

### Шаг 3: Использование

1. После установки расширения, откройте DevTools (F12 или Ctrl+Shift+I)

2. В DevTools вы увидите новую вкладку **"QA Utils"** (рядом с Network, Elements и другими)

3. Откройте вкладку **"QA Utils"**

4. Начните навигацию по сайту - все HTTP запросы будут автоматически перехватываться и отображаться в панели

5. Выберите нужные запросы, установив чекбоксы напротив каждого запроса

6. Нажмите кнопку **"Generate"** для генерации Python кода

7. Скопируйте сгенерированный код в ваш проект

**Примечание**: Расширение также доступно через иконку в панели инструментов (popup), но основной интерфейс находится в DevTools.

## Структура проекта

```
qautils_plugin/
├── manifest.json              # Манифест расширения
├── background/
│   └── background.js          # Service Worker для перехвата запросов
├── content/
│   └── content.js            # Content script для дополнительного перехвата
├── core/
│   ├── RequestStorage.js     # Класс для хранения запросов
│   ├── RequestInterceptor.js # Класс для перехвата запросов
│   ├── RequestModel.js       # Модель запроса
│   └── PythonCodeGenerator.js # Генератор Python кода
├── devtools/
│   ├── devtools.html         # DevTools страница
│   ├── devtools.js           # Создание DevTools панели
│   └── panel/
│       ├── panel.html        # HTML панели DevTools
│       ├── panel.css         # Стили панели
│       └── panel.js          # Логика панели
├── popup/
│   ├── popup.html            # HTML интерфейса (альтернативный)
│   ├── popup.css             # Стили интерфейса
│   └── popup.js              # Логика popup
├── icons/
│   ├── icon16.png           # Иконка 16x16
│   ├── icon48.png           # Иконка 48x48
│   └── icon128.png          # Иконка 128x128
└── README.md                # Документация
```

## Пример сгенерированного кода

### GET запрос с query параметрами:
```python
def get_api_spektr_project(client: Client) -> dict:
    """:TODO: Заполнить описание функции, поменять параметры

    :param client: клиент
    
    :return: ответ сервера"""
    params = {
        "dtFrom": "2024-11-05T04:45:22.000Z",
        "dtTo": "2025-12-05T04:45:22.000Z"
    }
    suffix_url = "/api/spektr/Project/GetByDate"
    response = client.get(url=suffix_url, params=params)
    return response
```

### POST запрос с body:
```python
def post_employee_documents_auto_load(client: Client, payload: dict = None) -> dict:
    """:TODO: Заполнить описание функции, поменять параметры

    :param client: клиент
    :param payload: данные для запроса

    :return: ответ сервера"""
    suffix_url = "/mainUi/v3/employee/documents/auto/load"
    response = client.post(url=suffix_url, json=payload or {})
    return response
```

## Требования

- Google Chrome версии 88+ (для поддержки Manifest V3)
- Разрешения расширения:
  - `webRequest` - для перехвата HTTP запросов
  - `storage` - для сохранения запросов
  - `tabs` - для работы с вкладками
  - `activeTab` - для доступа к активной вкладке

## Примечания

- Расширение перехватывает запросы через Chrome WebRequest API и Content Scripts
- Запросы сохраняются локально в Chrome Storage
- Для генерации кода требуются выбранные запросы (отмеченные чекбоксом)
- Сгенерированный код использует стандартный паттерн с `Client` и `const.LOAD_TEST`

## Разработка

Для разработки и отладки:
1. Откройте `chrome://extensions/`
2. Найдите установленное расширение
3. Нажмите "Проверка представлений" (Inspect views) → "service worker" для отладки background script
4. Для отладки popup - щелкните правой кнопкой на иконке расширения и выберите "Проверить popup"

## Лицензия

MIT
