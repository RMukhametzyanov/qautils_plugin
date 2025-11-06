// Панель QA Utils для отображения Network запросов

// Генератор Python кода
class PythonCodeGenerator {
  constructor() {
    this.indent = '    ';
  }

  generateFunction(request) {
    const method = request.method.toLowerCase();
    const path = this.extractPath(request.url);
    const queryParams = this.extractQueryParams(request.url);
    const functionName = this.generateFunctionName(request);
    const bodyParams = this.extractParams(request);
    const body = this.generateFunctionBody(request, method, path, queryParams, bodyParams);

    const returnType = this.inferReturnType(request);
    
    const hasBodyParams = bodyParams && Object.keys(bodyParams).length > 0;
    
    let functionParams = 'client: Client';
    if (hasBodyParams && method !== 'get') {
      functionParams += ', payload: dict = None';
    }
    
    return `def ${functionName}(${functionParams}) -> ${returnType}:
${this.indent}""":TODO: Заполнить описание функции, поменять параметры

${this.indent}:param client: клиент${hasBodyParams && method !== 'get' ? '\n' + this.indent + ':param payload: данные для запроса' : ''}

${this.indent}:return: ответ сервера"""
${body}`;
  }

  generateFunctionName(request) {
    const method = request.method.toLowerCase();
    const path = this.extractPath(request.url);
    
    const pathParts = path.split('/').filter(part => part && !part.includes('?') && !part.match(/^\d+$/));
    const meaningfulParts = pathParts.slice(-3);
    
    if (meaningfulParts.length === 0) {
      return `${method}_request`;
    }
    
    const name = meaningfulParts
      .map(part => part.replace(/[^a-zA-Z0-9]/g, '_').replace(/_+/g, '_'))
      .filter(part => part && part !== '_')
      .join('_')
      .toLowerCase();
    
    return `${method}_${name}`;
  }

  extractPath(url) {
    try {
      const urlObj = new URL(url);
      return urlObj.pathname;
    } catch (e) {
      const match = url.match(/https?:\/\/[^\/]+(\/[^?]*)/);
      return match ? match[1] : url.split('?')[0];
    }
  }

  extractQueryParams(url) {
    try {
      const urlObj = new URL(url);
      const params = {};
      
      urlObj.searchParams.forEach((value, key) => {
        params[key] = value;
      });
      
      return Object.keys(params).length > 0 ? params : null;
    } catch (e) {
      const match = url.match(/\?([^#]+)/);
      if (!match) return null;
      
      const params = {};
      const pairs = match[1].split('&');
      pairs.forEach(pair => {
        const [key, value] = pair.split('=');
        if (key) {
          params[decodeURIComponent(key)] = value ? decodeURIComponent(value) : '';
        }
      });
      
      return Object.keys(params).length > 0 ? params : null;
    }
  }

  extractParams(request) {
    if (!request.requestBody) return null;
    
    if (typeof request.requestBody === 'object') {
      return request.requestBody;
    }
    
    try {
      return JSON.parse(request.requestBody);
    } catch (e) {
      return null;
    }
  }

  generateFunctionBody(request, method, path, queryParams, bodyParams) {
    const hasQueryParams = queryParams && Object.keys(queryParams).length > 0;
    const hasBodyParams = bodyParams && Object.keys(bodyParams).length > 0;
    
    let body = '';
    body += `${this.indent}suffix_url = "${path}"\n`;
    
    if (method === 'get') {
      if (hasQueryParams) {
        body += this.generateParamsVariable(queryParams, 'params');
        body += `${this.indent}response = client.get(url=suffix_url, params=params)\n`;
      } else {
        body += `${this.indent}response = client.get(url=suffix_url)\n`;
      }
      body += `${this.indent}return response`;
      return body;
    }
    
    if (['post', 'put', 'patch'].includes(method)) {
      if (hasQueryParams) {
        body += this.generateParamsVariable(queryParams, 'params');
      }
      
      if (hasBodyParams) {
        if (hasQueryParams) {
          body += `${this.indent}response = client.${method}(url=suffix_url, params=params, json=payload or {})\n`;
        } else {
          body += `${this.indent}response = client.${method}(url=suffix_url, json=payload or {})\n`;
        }
      } else {
        if (hasQueryParams) {
          body += `${this.indent}response = client.${method}(url=suffix_url, params=params)\n`;
        } else {
          body += `${this.indent}response = client.${method}(url=suffix_url)\n`;
        }
      }
      body += `${this.indent}return response`;
      return body;
    }
    
    if (method === 'delete') {
      if (hasQueryParams) {
        body += this.generateParamsVariable(queryParams, 'params');
        body += `${this.indent}response = client.delete(url=suffix_url, params=params)\n`;
      } else {
        body += `${this.indent}response = client.delete(url=suffix_url)\n`;
      }
      body += `${this.indent}return response`;
      return body;
    }
    
    if (hasQueryParams) {
      body += this.generateParamsVariable(queryParams, 'params');
      body += `${this.indent}response = client.request(method="${method.toUpperCase()}", url=suffix_url, params=params`;
      if (hasBodyParams) {
        body += ', json=payload or {}';
      }
      body += ')\n';
    } else {
      body += `${this.indent}response = client.request(method="${method.toUpperCase()}", url=suffix_url`;
      if (hasBodyParams) {
        body += ', json=payload or {}';
      }
      body += ')\n';
    }
    body += `${this.indent}return response`;
    return body;
  }

  generateParamsVariable(params, varName) {
    let result = `${this.indent}${varName} = {\n`;
    const entries = Object.entries(params);
    entries.forEach(([key, value], index) => {
      const isLast = index === entries.length - 1;
      const valueStr = typeof value === 'string' ? `"${value}"` : value;
      result += `${this.indent}${this.indent}"${key}": ${valueStr}${isLast ? '' : ','}\n`;
    });
    result += `${this.indent}}\n`;
    return result;
  }

  inferReturnType(request) {
    if (request.responseBody) {
      if (Array.isArray(request.responseBody)) {
        return 'list';
      }
      if (typeof request.responseBody === 'object' && request.responseBody !== null) {
        return 'dict';
      }
    }
    
    return 'dict';
  }
}

// Контроллер панели
class PanelController {
  constructor() {
    this.requests = [];
    this.generator = new PythonCodeGenerator();
    this.selectedRequest = null;
    this.initializeElements();
    this.attachEventListeners();
    this.setupNetworkListener();
  }

  initializeElements() {
    this.tableBody = document.getElementById('requestsTableBody');
    this.contextMenu = document.getElementById('contextMenu');
    this.generateDefItem = document.getElementById('generateDefItem');
    this.detailsPanel = document.getElementById('detailsPanel');
    
    if (!this.tableBody || !this.contextMenu || !this.generateDefItem || !this.detailsPanel) {
      console.error('Required elements not found');
      return;
    }
    
    this.detailsTabs = {
      headers: document.getElementById('tabHeaders'),
      payload: document.getElementById('tabPayload'),
      preview: document.getElementById('tabPreview')
    };
    this.detailsContent = {
      headers: document.getElementById('contentHeaders'),
      payload: document.getElementById('contentPayload'),
      preview: document.getElementById('contentPreview')
    };
    this.detailsClose = document.getElementById('detailsClose');
    
    // Проверка наличия элементов вкладок
    if (!this.detailsTabs.headers || !this.detailsTabs.payload || !this.detailsTabs.preview) {
      console.error('Details tabs not found');
    }
    if (!this.detailsContent.headers || !this.detailsContent.payload || !this.detailsContent.preview) {
      console.error('Details content panels not found');
    }
  }

  attachEventListeners() {
    // Обработчик клика на пункт меню "generate def"
    this.generateDefItem.addEventListener('click', () => {
      if (this.selectedRequest) {
        this.generateCode(this.selectedRequest);
      }
      this.hideContextMenu();
    });

    // Закрываем меню при клике вне его
    document.addEventListener('click', (e) => {
      if (!this.contextMenu.contains(e.target) && !this.contextMenu.classList.contains('hidden')) {
        this.hideContextMenu();
      }
    });

    // Предотвращаем закрытие меню при клике на него
    this.contextMenu.addEventListener('click', (e) => {
      e.stopPropagation();
    });

    // Обработчики вкладок детального просмотра
    if (this.detailsTabs && this.detailsTabs.headers) {
      Object.keys(this.detailsTabs).forEach(tabKey => {
        if (this.detailsTabs[tabKey]) {
          this.detailsTabs[tabKey].addEventListener('click', () => {
            this.switchDetailsTab(tabKey);
          });
        }
      });
    }

    // Закрытие панели деталей
    if (this.detailsClose) {
      this.detailsClose.addEventListener('click', () => {
        this.hideDetailsPanel();
      });
    }
    
    // Закрытие панели деталей при клике вне её
    if (this.detailsPanel) {
      this.detailsPanel.addEventListener('click', (e) => {
        if (e.target === this.detailsPanel) {
          this.hideDetailsPanel();
        }
      });
    }
  }

  setupNetworkListener() {
    // Слушаем завершенные запросы из Network панели
    chrome.devtools.network.onRequestFinished.addListener((request) => {
      this.addRequest(request);
    });
  }

  addRequest(request) {
    // Сначала проверяем тип запроса через HAR - фильтруем только Fetch/XHR
    chrome.devtools.network.getHAR((harLog) => {
      const entry = harLog.entries.find(e => 
        e.request.url === request.request.url && 
        e.request.method === request.request.method
      );
      
      // Проверяем тип ресурса - только xhr и fetch
      // Chrome DevTools использует _resourceType для определения типа запроса
      // xhr = XMLHttpRequest, fetch = Fetch API
      const resourceType = entry?._resourceType;
      
      // Проверяем, является ли запрос Fetch/XHR
      const isFetchOrXHR = resourceType === 'xhr' || resourceType === 'fetch';
      
      // Если это не Fetch/XHR запрос, пропускаем
      if (!isFetchOrXHR) {
        return;
      }
      
      const requestData = {
        id: request.requestId || `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        method: request.request.method,
        url: request.request.url,
        status: request.response ? request.response.status : null,
        type: request.response ? request.response.headers?.find(h => h.name.toLowerCase() === 'content-type')?.value : null,
        time: null,
        requestBody: null,
        responseBody: null,
        requestHeaders: request.request.headers || [],
        responseHeaders: request.response ? (request.response.headers || []) : [],
        timestamp: Date.now()
      };

      // Получаем body запроса
      if (request.request.postData) {
        try {
          requestData.requestBody = JSON.parse(request.request.postData);
        } catch (e) {
          requestData.requestBody = request.request.postData;
        }
      }
      
      // Получаем body ответа асинхронно
      request.getContent((content, encoding) => {
        try {
          requestData.responseBody = JSON.parse(content);
        } catch (e) {
          requestData.responseBody = content;
        }
        this.updateRequest(requestData);
      });
      
      // Обновляем время выполнения из HAR
      if (entry) {
        requestData.time = entry.time || 0;
        // Обновляем тип из HAR если не получили из headers
        if (!requestData.type && entry.response.content?.mimeType) {
          requestData.type = entry.response.content.mimeType;
        }
        this.updateRequest(requestData);
      }
      
      this.requests.push(requestData);
      this.renderRequests();
    });
  }

  updateRequest(requestData) {
    const index = this.requests.findIndex(r => r.id === requestData.id);
    if (index !== -1) {
      this.requests[index] = requestData;
      this.renderRequests();
    }
  }

  renderRequests() {
    if (this.requests.length === 0) {
      this.tableBody.innerHTML = `
        <tr>
          <td colspan="5" class="empty-message">Запросы будут отображаться здесь</td>
        </tr>
      `;
      return;
    }

    // Сортируем по времени (новые сверху)
    const sortedRequests = [...this.requests].sort((a, b) => b.timestamp - a.timestamp);

    this.tableBody.innerHTML = sortedRequests.map(req => this.renderRequest(req)).join('');

    // Добавляем обработчики событий
    sortedRequests.forEach(req => {
      const row = document.querySelector(`[data-request-id="${req.id}"]`);
      if (row) {
        // Левый клик - показать детали
        row.addEventListener('click', (e) => {
          // Не показываем детали если кликнули на контекстное меню или если меню открыто
          if (!this.contextMenu.contains(e.target) && !this.contextMenu.classList.contains('show')) {
            this.showRequestDetails(req);
          }
        });
        
        // Правый клик - контекстное меню
        row.addEventListener('contextmenu', (e) => {
          e.preventDefault();
          e.stopPropagation();
          this.showContextMenu(e, req);
        });
      }
    });
  }

  renderRequest(request) {
    const methodClass = `method-${request.method.toLowerCase()}`;
    const statusClass = this.getStatusClass(request.status);
    const statusText = request.status || '-';
    const typeText = request.type ? this.getTypeDisplay(request.type) : '-';
    const timeText = request.time ? `${request.time.toFixed(0)}ms` : '-';

    return `
      <tr data-request-id="${request.id}">
        <td><span class="method-badge ${methodClass}">${request.method}</span></td>
        <td class="url-cell" title="${request.url}">${this.truncateUrl(request.url)}</td>
        <td><span class="status-badge ${statusClass}">${statusText}</span></td>
        <td class="type-cell">${typeText}</td>
        <td class="time-cell">${timeText}</td>
      </tr>
    `;
  }

  getStatusClass(status) {
    if (!status) return 'status-other';
    if (status >= 200 && status < 300) return 'status-2xx';
    if (status >= 300 && status < 400) return 'status-3xx';
    if (status >= 400 && status < 500) return 'status-4xx';
    if (status >= 500) return 'status-5xx';
    return 'status-other';
  }

  getTypeDisplay(type) {
    if (!type) return '-';
    // Извлекаем основной тип из MIME типа (например, "application/json" -> "json")
    const match = type.match(/\/([^;]+)/);
    return match ? match[1] : type;
  }

  truncateUrl(url) {
    try {
      const urlObj = new URL(url);
      // Получаем путь
      const pathname = urlObj.pathname;
      // Извлекаем последнюю часть пути (после последнего /)
      const lastPart = pathname.split('/').filter(part => part).pop() || pathname;
      // Добавляем query параметры если есть
      const query = urlObj.search;
      return lastPart + query;
    } catch (e) {
      // Если не удалось распарсить URL, используем старую логику
      // Пытаемся извлечь последнюю часть вручную
      const parts = url.split('?');
      const pathPart = parts[0];
      const queryPart = parts[1] ? '?' + parts[1] : '';
      
      // Извлекаем последнюю часть пути
      const pathSegments = pathPart.split('/').filter(part => part);
      const lastSegment = pathSegments[pathSegments.length - 1] || pathPart;
      
      return lastSegment + queryPart;
    }
  }

  showContextMenu(event, request) {
    this.selectedRequest = request;
    this.contextMenu.style.left = `${event.pageX}px`;
    this.contextMenu.style.top = `${event.pageY}px`;
    this.contextMenu.classList.add('show');
  }

  hideContextMenu() {
    this.contextMenu.classList.remove('show');
    this.selectedRequest = null;
  }

  async generateCode(request) {
    const code = this.generator.generateFunction(request);
    
    // Пытаемся скопировать в буфер обмена
    let copied = false;
    
    // Метод 1: Используем navigator.clipboard (если доступен)
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(code);
        copied = true;
      } catch (error) {
        console.log('navigator.clipboard failed, trying fallback:', error);
      }
    }
    
    // Метод 2: Fallback через execCommand
    if (!copied) {
      try {
        const textArea = document.createElement('textarea');
        textArea.value = code;
        textArea.style.position = 'fixed';
        textArea.style.left = '-999999px';
        textArea.style.top = '-999999px';
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        
        const successful = document.execCommand('copy');
        document.body.removeChild(textArea);
        
        if (successful) {
          copied = true;
        } else {
          throw new Error('execCommand failed');
        }
      } catch (error) {
        console.log('execCommand failed, trying background script:', error);
      }
    }
    
    // Метод 3: Через inspected window (копируем в контексте inspected page)
    if (!copied) {
      try {
        // Используем inspectedWindow.eval для копирования в контексте страницы
        const copyScript = `
          (function() {
            const text = ${JSON.stringify(code)};
            try {
              if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(text).then(() => {
                  console.log('✓ Code copied via clipboard API');
                }).catch(() => {
                  // Fallback
                  const textArea = document.createElement('textarea');
                  textArea.value = text;
                  textArea.style.position = 'fixed';
                  textArea.style.left = '-999999px';
                  document.body.appendChild(textArea);
                  textArea.select();
                  document.execCommand('copy');
                  document.body.removeChild(textArea);
                  console.log('✓ Code copied via execCommand');
                });
              } else {
                const textArea = document.createElement('textarea');
                textArea.value = text;
                textArea.style.position = 'fixed';
                textArea.style.left = '-999999px';
                document.body.appendChild(textArea);
                textArea.select();
                document.execCommand('copy');
                document.body.removeChild(textArea);
                console.log('✓ Code copied via execCommand');
              }
            } catch (e) {
              console.error('Copy failed:', e);
            }
          })();
        `;
        
        chrome.devtools.inspectedWindow.eval(copyScript, (result, isException) => {
          if (isException) {
            console.error('Error copying via inspected window:', result);
            // Последняя попытка: показываем код в консоли
            console.log('Generated Python code:\n', code);
            this.showNotification('Failed to copy. Code logged to console. Check DevTools console.', true);
          } else {
            copied = true;
            this.showNotification('Python code copied to clipboard!');
          }
        });
        return; // Выходим, так как ответ будет асинхронным
      } catch (error) {
        console.error('Inspected window copy failed:', error);
      }
    }
    
    if (copied) {
      console.log('✓ Python code copied to clipboard');
      this.showNotification('Python code copied to clipboard!');
    } else {
      // Если все методы не сработали, показываем код в консоли
      console.log('Generated Python code:\n', code);
      this.showNotification('Failed to copy. Code logged to console. Check DevTools console.', true);
    }
  }

  showNotification(message, isError = false) {
    // Создаем временное уведомление
    const notification = document.createElement('div');
    notification.textContent = message;
    notification.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      background: ${isError ? '#f8d7da' : '#d4edda'};
      color: ${isError ? '#721c24' : '#155724'};
      padding: 12px 20px;
      border-radius: 4px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.2);
      z-index: 10001;
      font-size: 14px;
    `;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
      notification.remove();
    }, 3000);
  }

  showRequestDetails(request) {
    if (!this.detailsPanel) return;
    
    // Выделяем выбранную строку
    document.querySelectorAll('tbody tr').forEach(row => {
      row.classList.remove('selected');
    });
    const row = document.querySelector(`[data-request-id="${request.id}"]`);
    if (row) {
      row.classList.add('selected');
    }

    // Заполняем детали
    this.renderHeaders(request);
    this.renderPayload(request);
    this.renderPreview(request);

    // Показываем панель и активируем первую вкладку
    this.detailsPanel.classList.add('show');
    this.switchDetailsTab('headers');
  }

  hideDetailsPanel() {
    if (!this.detailsPanel) return;
    
    this.detailsPanel.classList.remove('show');
    document.querySelectorAll('tbody tr').forEach(row => {
      row.classList.remove('selected');
    });
  }

  switchDetailsTab(tabKey) {
    if (!this.detailsTabs || !this.detailsContent) return;
    
    // Убираем активность со всех вкладок
    Object.values(this.detailsTabs).forEach(tab => {
      if (tab) tab.classList.remove('active');
    });
    
    // Скрываем весь контент
    Object.values(this.detailsContent).forEach(content => {
      if (content) content.classList.remove('active');
    });

    // Активируем выбранную вкладку и контент
    if (this.detailsTabs[tabKey]) {
      this.detailsTabs[tabKey].classList.add('active');
    }
    if (this.detailsContent[tabKey]) {
      this.detailsContent[tabKey].classList.add('active');
    }
  }

  renderHeaders(request) {
    if (!this.detailsContent || !this.detailsContent.headers) return;
    
    const headersContent = this.detailsContent.headers;
    
    let html = '<div class="headers-section">';
    
    // Request Headers
    html += '<div class="headers-group">';
    html += '<h3 class="headers-title">Request Headers</h3>';
    html += '<table class="headers-table">';
    if (request.requestHeaders && request.requestHeaders.length > 0) {
      request.requestHeaders.forEach(header => {
        html += `<tr><td class="header-name">${this.escapeHtml(header.name)}</td><td class="header-value">${this.escapeHtml(header.value)}</td></tr>`;
      });
    } else {
      html += '<tr><td colspan="2" class="empty">No request headers</td></tr>';
    }
    html += '</table>';
    html += '</div>';

    // Response Headers
    html += '<div class="headers-group">';
    html += '<h3 class="headers-title">Response Headers</h3>';
    html += '<table class="headers-table">';
    if (request.responseHeaders && request.responseHeaders.length > 0) {
      request.responseHeaders.forEach(header => {
        html += `<tr><td class="header-name">${this.escapeHtml(header.name)}</td><td class="header-value">${this.escapeHtml(header.value)}</td></tr>`;
      });
    } else {
      html += '<tr><td colspan="2" class="empty">No response headers</td></tr>';
    }
    html += '</table>';
    html += '</div>';

    html += '</div>';
    headersContent.innerHTML = html;
  }

  renderPayload(request) {
    if (!this.detailsContent || !this.detailsContent.payload) return;
    
    const payloadContent = this.detailsContent.payload;
    
    let html = '<div class="payload-section">';
    
    if (request.requestBody) {
      html += '<pre class="json-content">';
      html += this.escapeHtml(JSON.stringify(request.requestBody, null, 2));
      html += '</pre>';
    } else {
      html += '<div class="empty">No payload</div>';
    }
    
    html += '</div>';
    payloadContent.innerHTML = html;
  }

  renderPreview(request) {
    if (!this.detailsContent || !this.detailsContent.preview) return;
    
    const previewContent = this.detailsContent.preview;
    
    let html = '<div class="preview-section">';
    
    if (request.responseBody) {
      html += '<pre class="json-content">';
      if (typeof request.responseBody === 'string') {
        // Пытаемся распарсить если это JSON строка
        try {
          const parsed = JSON.parse(request.responseBody);
          html += this.escapeHtml(JSON.stringify(parsed, null, 2));
        } catch (e) {
          html += this.escapeHtml(request.responseBody);
        }
      } else {
        html += this.escapeHtml(JSON.stringify(request.responseBody, null, 2));
      }
      html += '</pre>';
    } else {
      html += '<div class="empty">No preview available</div>';
    }
    
    html += '</div>';
    previewContent.innerHTML = html;
  }

  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }
}

// Инициализация при загрузке страницы
document.addEventListener('DOMContentLoaded', () => {
  window.panelController = new PanelController();
});

