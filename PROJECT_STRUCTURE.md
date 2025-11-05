# Структура проекта

## Описание компонентов

### Manifest
- **manifest.json** - Конфигурация Chrome расширения (Manifest V3)

### Background Script
- **background/background.js** - Service Worker для перехвата HTTP запросов через Chrome WebRequest API

### Content Script
- **content/content.js** - Дополнительный перехват fetch и XMLHttpRequest запросов

### Core (SOLID принципы)

#### RequestStorage.js
- **Ответственность**: Хранение HTTP запросов в Chrome Storage
- **Принцип**: Single Responsibility Principle

#### RequestInterceptor.js
- **Ответственность**: Перехват и обработка HTTP запросов
- **Принцип**: Single Responsibility Principle

#### RequestModel.js
- **Ответственность**: Модель данных для HTTP запроса
- **Принцип**: Single Responsibility Principle

#### PythonCodeGenerator.js
- **Ответственность**: Генерация Python кода из выбранных запросов
- **Принцип**: Single Responsibility Principle
- **Особенности**:
  - Умное определение имен функций на основе пути
  - Автоматическое определение типа возвращаемого значения (list/dict)
  - Генерация описательных docstrings

### UI Components

#### popup/
- **popup.html** - HTML структура интерфейса
- **popup.css** - Стили интерфейса
- **popup.js** - Контроллер UI (PopupController класс)

### Utilities
- **create_icons.html** - Генератор иконок для расширения
- **icons/** - Папка для иконок расширения

### Documentation
- **README.md** - Основная документация
- **INSTALLATION.md** - Инструкция по установке
- **PROJECT_STRUCTURE.md** - Этот файл

## Принципы SOLID в проекте

### Single Responsibility Principle (SRP)
✅ Каждый класс имеет одну ответственность:
- `RequestStorage` - только хранение
- `RequestInterceptor` - только перехват
- `RequestModel` - только модель данных
- `PythonCodeGenerator` - только генерация кода
- `PopupController` - только управление UI

### Open/Closed Principle (OCP)
✅ Классы открыты для расширения через наследование или композицию, закрыты для модификации

### Liskov Substitution Principle (LSP)
✅ Используется полиморфизм через интерфейсы и абстракции

### Interface Segregation Principle (ISP)
✅ Интерфейсы разделены по функциональности, нет "толстых" интерфейсов

### Dependency Inversion Principle (DIP)
✅ Зависимости инжектируются через конструкторы:
- `RequestInterceptor` получает `RequestStorage` через конструктор
- `PopupController` получает зависимости через конструктор

## Поток данных

1. **Перехват запроса**:
   - Chrome WebRequest API → `RequestInterceptor.handleRequest()`
   - Content Script (fetch/XHR) → Message → Background → `RequestStorage.saveRequest()`

2. **Хранение**:
   - `RequestStorage` → Chrome Storage API

3. **Отображение**:
   - Popup → Message → Background → `RequestStorage.getAllRequests()`
   - Popup → `PopupController.renderRequests()`

4. **Генерация кода**:
   - Popup → Выбор запросов → `PythonCodeGenerator.generate()`
   - Отображение в модальном окне

## Технологии

- **Chrome Extensions API** (Manifest V3)
- **Chrome WebRequest API** - перехват запросов
- **Chrome Storage API** - локальное хранилище
- **ES6 Modules** - для popup и core классов
- **Vanilla JavaScript** - без внешних зависимостей
- **CSS3** - современные стили

## Безопасность

- Расширение работает только с явно разрешенными доменами (через `host_permissions`)
- Запросы расширения (chrome-extension://) не перехватываются
- Данные хранятся локально в Chrome Storage
- Нет отправки данных на внешние серверы


