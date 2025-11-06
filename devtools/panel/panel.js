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
    this.urlColumnWidth = null; // Сохраняем ширину колонки URL
    this.initializeElements();
    this.attachEventListeners();
    this.setupNetworkListener();
    this.setupColumnResizer();
    this.setupDetailsPanelResizer();
    this.setupThemeDetection();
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
      preview: document.getElementById('tabPreview'),
      pythonDef: document.getElementById('tabPythonDef')
    };
    this.detailsContent = {
      headers: document.getElementById('contentHeaders'),
      payload: document.getElementById('contentPayload'),
      preview: document.getElementById('contentPreview'),
      pythonDef: document.getElementById('contentPythonDef')
    };
    this.detailsClose = document.getElementById('detailsClose');
    this.pythonDefCopy = document.getElementById('pythonDefCopy');
    this.pythonDefCode = document.getElementById('pythonDefCode');
    
    // Проверка наличия элементов вкладок
    if (!this.detailsTabs.headers || !this.detailsTabs.payload || !this.detailsTabs.preview || !this.detailsTabs.pythonDef) {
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

    // Обработчик кнопки Copy для Python Def
    if (this.pythonDefCopy) {
      this.pythonDefCopy.addEventListener('click', () => {
        this.copyPythonCode();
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

    // Сортируем по времени (новые внизу)
    const sortedRequests = [...this.requests].sort((a, b) => a.timestamp - b.timestamp);

    this.tableBody.innerHTML = sortedRequests.map(req => this.renderRequest(req)).join('');

    // Применяем сохраненную ширину колонки URL если она была установлена
    if (this.urlColumnWidth) {
      const urlHeader = document.querySelector('.url-header');
      if (urlHeader) {
        urlHeader.style.width = `${this.urlColumnWidth}px`;
        urlHeader.style.minWidth = `${this.urlColumnWidth}px`;
        urlHeader.style.maxWidth = `${this.urlColumnWidth}px`;
      }
      document.querySelectorAll('.url-cell').forEach(cell => {
        cell.style.maxWidth = `${this.urlColumnWidth - 20}px`;
      });
    }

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
    
    // Определяем, нужно ли покрасить URL в красный (не 200-299)
    const isErrorStatus = request.status && (request.status < 200 || request.status >= 300);
    const urlCellClass = isErrorStatus ? 'url-cell url-error' : 'url-cell';

    return `
      <tr data-request-id="${request.id}">
        <td><span class="method-text ${methodClass}">${request.method.toLowerCase()}</span></td>
        <td class="${urlCellClass}" title="${request.url}">${this.truncateUrl(request.url)}</td>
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
    this.renderPythonDef(request);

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
    
    // Request Info (URL, Method, Status)
    html += '<div class="request-info-group">';
    html += '<h3 class="headers-title">Request Info</h3>';
    html += '<table class="headers-table">';
    
    // Method
    const methodClass = `method-${request.method.toLowerCase()}`;
    html += `<tr><td class="header-name">Method</td><td class="header-value"><span class="method-text ${methodClass}">${this.escapeHtml(request.method.toLowerCase())}</span></td></tr>`;
    
    // URL
    html += `<tr><td class="header-name">URL</td><td class="header-value url-full">${this.escapeHtml(request.url)}</td></tr>`;
    
    // Status
    if (request.status) {
      const statusClass = this.getStatusClass(request.status);
      html += `<tr><td class="header-name">Status</td><td class="header-value"><span class="status-badge ${statusClass}">${this.escapeHtml(request.status.toString())}</span></td></tr>`;
    } else {
      html += '<tr><td class="header-name">Status</td><td class="header-value">-</td></tr>';
    }
    
    html += '</table>';
    html += '</div>';
    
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
    
    // Извлекаем query params из URL
    const queryParams = this.extractQueryParams(request.url);
    
    // Показываем Query Params если есть
    if (queryParams && Object.keys(queryParams).length > 0) {
      html += '<div class="params-group">';
      html += '<h3 class="params-title">Query Params</h3>';
      html += '<pre class="json-content">';
      html += this.escapeHtml(JSON.stringify(queryParams, null, 2));
      html += '</pre>';
      html += '</div>';
    }
    
    // Показываем Request Body если есть
    if (request.requestBody) {
      html += '<div class="body-group">';
      html += '<h3 class="params-title">Request Body</h3>';
      html += '<pre class="json-content">';
      html += this.escapeHtml(JSON.stringify(request.requestBody, null, 2));
      html += '</pre>';
      html += '</div>';
    } else if (!queryParams || Object.keys(queryParams).length === 0) {
      html += '<div class="empty">No payload</div>';
    }
    
    html += '</div>';
    payloadContent.innerHTML = html;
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

  renderPreview(request) {
    if (!this.detailsContent || !this.detailsContent.preview) return;
    
    const previewContent = this.detailsContent.preview;
    
    let html = '<div class="preview-section">';
    
    if (request.responseBody) {
      let data = request.responseBody;
      
      // Пытаемся распарсить если это JSON строка
      if (typeof request.responseBody === 'string') {
        try {
          data = JSON.parse(request.responseBody);
        } catch (e) {
          // Если не JSON, показываем как текст
          html += '<pre class="json-content">';
          html += this.escapeHtml(request.responseBody);
          html += '</pre>';
          html += '</div>';
          previewContent.innerHTML = html;
          return;
        }
      }
      
      // Рендерим интерактивный JSON
      this.jsonViewerCounter = 0; // Сбрасываем счетчик для уникальных ID
      html += '<div class="json-viewer">';
      html += this.renderInteractiveJson(data, 'root');
      html += '</div>';
      html += '</div>';
      previewContent.innerHTML = html;
      
      // Добавляем обработчики событий для разворачивания/сворачивания
      this.attachJsonViewerHandlers(previewContent);
    } else {
      html += '<div class="empty">No preview available</div>';
      html += '</div>';
      previewContent.innerHTML = html;
    }
  }

  renderInteractiveJson(data, path = '', isInline = false, providedId = null) {
    const type = this.getJsonType(data);
    let html = '';
    
    if (type === 'object') {
      const keys = Object.keys(data);
      const id = providedId || `json-${++this.jsonViewerCounter}`;
      
      if (isInline) {
        // Если это вложенный объект, не показываем стрелочку здесь (она уже показана напротив ключа)
        html += `<span class="json-brace-open">{</span>`;
        html += `<div class="json-children-inline" id="${id}" style="display: none;">`;
        
        keys.forEach((key, index) => {
          const childPath = path ? `${path}.${key}` : key;
          const isLast = index === keys.length - 1;
          const childType = this.getJsonType(data[key]);
          const isComplexType = childType === 'object' || childType === 'array';
          const childId = isComplexType ? `json-${++this.jsonViewerCounter}` : null;
          
          html += `<div class="json-line">`;
          html += `<span class="json-line-content">`;
          if (isComplexType) {
            html += `<span class="json-toggle" data-target="${childId}">`;
            html += `<span class="json-toggle-icon">▶</span>`;
            html += `</span>`;
          }
          html += `<span class="json-key">"${this.escapeHtml(key)}"</span>: `;
          html += `</span>`;
          if (isComplexType) {
            html += this.renderInteractiveJson(data[key], childPath, true, childId);
          } else {
            html += `<span class="json-line-content">`;
            html += this.renderInteractiveJson(data[key], childPath, true, childId);
            html += `</span>`;
          }
          if (!isLast) {
            html += `<span class="json-comma">,</span>`;
          }
          html += `</div>`;
        });
        
        html += `</div>`;
        html += `<div class="json-brace-close">`;
        html += `<span class="json-brace">}</span>`;
        html += `</div>`;
      } else {
        // Корневой объект
        html += `<div class="json-item json-object">`;
        html += `<div class="json-item-header">`;
        html += `<span class="json-toggle" data-target="${id}">`;
        html += `<span class="json-toggle-icon">▶</span>`;
        html += `</span>`;
        html += `<span class="json-brace">{</span>`;
        html += `</div>`;
        html += `<div class="json-children" id="${id}" style="display: none;">`;
        
        keys.forEach((key, index) => {
          const childPath = path ? `${path}.${key}` : key;
          const isLast = index === keys.length - 1;
          const childType = this.getJsonType(data[key]);
          const isComplexType = childType === 'object' || childType === 'array';
          const childId = isComplexType ? `json-${++this.jsonViewerCounter}` : null;
          
          html += `<div class="json-line">`;
          html += `<span class="json-line-content">`;
          if (isComplexType) {
            html += `<span class="json-toggle" data-target="${childId}">`;
            html += `<span class="json-toggle-icon">▶</span>`;
            html += `</span>`;
          }
          html += `<span class="json-key">"${this.escapeHtml(key)}"</span>: `;
          html += `</span>`;
          if (isComplexType) {
            html += this.renderInteractiveJson(data[key], childPath, true, childId);
          } else {
            html += `<span class="json-line-content">`;
            html += this.renderInteractiveJson(data[key], childPath, true, childId);
            html += `</span>`;
          }
          html += `</div>`;
          html += `<div class="json-brace-close">`;
          html += `<span class="json-brace">}</span>`;
          if (!isLast) {
            html += `<span class="json-comma">,</span>`;
          }
          html += `</div>`;
        });
        
        html += `</div>`;
        html += `</div>`;
      }
    } else if (type === 'array') {
      const id = providedId || `json-${++this.jsonViewerCounter}`;
      
      if (isInline) {
        // Если это вложенный массив, не показываем стрелочку здесь (она уже показана напротив индекса)
        html += `<span class="json-brace-open">[</span>`;
        html += `<div class="json-children-inline" id="${id}" style="display: none;">`;
        
        data.forEach((item, index) => {
          const childPath = path ? `${path}[${index}]` : `[${index}]`;
          const isLast = index === data.length - 1;
          const childType = this.getJsonType(item);
          const isComplexType = childType === 'object' || childType === 'array';
          const childId = isComplexType ? `json-${++this.jsonViewerCounter}` : null;
          
          html += `<div class="json-line">`;
          html += `<span class="json-line-content">`;
          if (isComplexType) {
            html += `<span class="json-toggle" data-target="${childId}">`;
            html += `<span class="json-toggle-icon">▶</span>`;
            html += `</span>`;
          }
          html += `<span class="json-index">[${index}]</span>: `;
          html += `</span>`;
          if (isComplexType) {
            html += this.renderInteractiveJson(item, childPath, true, childId);
          } else {
            html += `<span class="json-line-content">`;
            html += this.renderInteractiveJson(item, childPath, true, childId);
            html += `</span>`;
          }
          html += `</div>`;
          html += `<div class="json-brace-close">`;
          html += `<span class="json-brace">]</span>`;
          if (!isLast) {
            html += `<span class="json-comma">,</span>`;
          }
          html += `</div>`;
        });
        
        html += `</div>`;
      } else {
        // Корневой массив
        html += `<div class="json-item json-array">`;
        html += `<div class="json-item-header">`;
        html += `<span class="json-toggle" data-target="${id}">`;
        html += `<span class="json-toggle-icon">▶</span>`;
        html += `</span>`;
        html += `<span class="json-brace">[</span>`;
        html += `</div>`;
        html += `<div class="json-children" id="${id}" style="display: none;">`;
        
        data.forEach((item, index) => {
          const childPath = path ? `${path}[${index}]` : `[${index}]`;
          const isLast = index === data.length - 1;
          const childType = this.getJsonType(item);
          const isComplexType = childType === 'object' || childType === 'array';
          const childId = isComplexType ? `json-${++this.jsonViewerCounter}` : null;
          
          html += `<div class="json-line">`;
          html += `<span class="json-line-content">`;
          if (isComplexType) {
            html += `<span class="json-toggle" data-target="${childId}">`;
            html += `<span class="json-toggle-icon">▶</span>`;
            html += `</span>`;
          }
          html += `<span class="json-index">[${index}]</span>: `;
          html += `</span>`;
          if (isComplexType) {
            html += this.renderInteractiveJson(item, childPath, true, childId);
          } else {
            html += `<span class="json-line-content">`;
            html += this.renderInteractiveJson(item, childPath, true, childId);
            html += `</span>`;
          }
          html += `</div>`;
          if (!isLast) {
            html += `<span class="json-comma">,</span>`;
          }
        });
        
        html += `</div>`;
        html += `<div class="json-brace-close">`;
        html += `<span class="json-brace">]</span>`;
        html += `</div>`;
        html += `</div>`;
      }
    } else {
      // Примитивные типы
      html += `<span class="json-value json-${type}">`;
      if (type === 'string') {
        html += `"${this.escapeHtml(String(data))}"`;
      } else if (type === 'null') {
        html += 'null';
      } else if (type === 'undefined') {
        html += 'undefined';
      } else {
        html += this.escapeHtml(String(data));
      }
      html += `</span>`;
    }
    
    return html;
  }

  getJsonType(value) {
    if (value === null) return 'null';
    if (value === undefined) return 'undefined';
    if (Array.isArray(value)) return 'array';
    if (typeof value === 'object') return 'object';
    return typeof value;
  }

  attachJsonViewerHandlers(container) {
    const toggles = container.querySelectorAll('.json-toggle');
    
    toggles.forEach(toggle => {
      toggle.addEventListener('click', (e) => {
        e.stopPropagation();
        const targetId = toggle.getAttribute('data-target');
        const children = container.querySelector(`#${targetId}`);
        const icon = toggle.querySelector('.json-toggle-icon');
        
        if (children) {
          const isExpanded = children.style.display !== 'none';
          
          if (isExpanded) {
            children.style.display = 'none';
            icon.textContent = '▶';
            toggle.classList.remove('expanded');
          } else {
            children.style.display = '';
            icon.textContent = '▼';
            toggle.classList.add('expanded');
          }
        }
      });
    });
  }

  renderPythonDef(request) {
    if (!this.detailsContent || !this.detailsContent.pythonDef || !this.pythonDefCode) return;
    
    const code = this.generator.generateFunction(request);
    this.currentPythonCode = code; // Сохраняем код для копирования
    
    // Форматируем код для отображения
    const formattedCode = this.escapeHtml(code);
    
    this.pythonDefCode.innerHTML = `<pre class="python-code">${formattedCode}</pre>`;
  }

  async copyPythonCode() {
    if (!this.currentPythonCode) {
      this.showNotification('No code to copy', true);
      return;
    }
    
    const code = this.currentPythonCode;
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
    
    // Метод 3: Через inspected window
    if (!copied) {
      try {
        const copyScript = `
          (function() {
            const text = ${JSON.stringify(code)};
            try {
              if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(text).then(() => {
                  console.log('✓ Code copied via clipboard API');
                }).catch(() => {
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
            console.log('Generated Python code:\n', code);
            this.showNotification('Failed to copy. Code logged to console.', true);
          } else {
            copied = true;
            this.showNotification('Python code copied to clipboard!');
          }
        });
        return;
      } catch (error) {
        console.error('Inspected window copy failed:', error);
      }
    }
    
    if (copied) {
      this.showNotification('Python code copied to clipboard!');
    } else {
      console.log('Generated Python code:\n', code);
      this.showNotification('Failed to copy. Code logged to console.', true);
    }
  }

  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  setupColumnResizer() {
    const resizer = document.querySelector('.resizer[data-column="url"]');
    if (!resizer) return;

    let isResizing = false;
    let startX = 0;
    let startWidth = 0;
    const urlHeader = resizer.closest('th');
    const table = document.getElementById('requestsTable');

    const handleMouseDown = (e) => {
      isResizing = true;
      startX = e.pageX;
      startWidth = urlHeader.offsetWidth;
      resizer.classList.add('active');
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';
      e.preventDefault();
    };

    const handleMouseMove = (e) => {
      if (!isResizing) return;
      
      const diff = e.pageX - startX;
      const newWidth = startWidth + diff;
      const minWidth = 100;
      const maxWidth = table.offsetWidth * 0.7;
      
      if (newWidth >= minWidth && newWidth <= maxWidth) {
        urlHeader.style.width = `${newWidth}px`;
        urlHeader.style.minWidth = `${newWidth}px`;
        urlHeader.style.maxWidth = `${newWidth}px`;
        
        // Сохраняем ширину для последующего применения
        this.urlColumnWidth = newWidth;
        
        // Обновляем ширину ячеек URL
        document.querySelectorAll('.url-cell').forEach(cell => {
          cell.style.maxWidth = `${newWidth - 20}px`;
        });
      }
    };

    const handleMouseUp = () => {
      if (isResizing) {
        isResizing = false;
        resizer.classList.remove('active');
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
      }
    };

    resizer.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  }

  setupDetailsPanelResizer() {
    const resizer = document.querySelector('.details-resizer[data-panel="details"]');
    if (!resizer) return;

    let isResizing = false;
    let startX = 0;
    let startWidth = 0;
    const detailsPanel = document.getElementById('detailsPanel');

    const handleMouseDown = (e) => {
      if (!detailsPanel.classList.contains('show')) return;
      
      isResizing = true;
      startX = e.pageX;
      startWidth = detailsPanel.offsetWidth;
      resizer.classList.add('active');
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';
      e.preventDefault();
    };

    const handleMouseMove = (e) => {
      if (!isResizing) return;
      
      const diff = startX - e.pageX; // Инвертируем, так как resizer слева
      const newWidth = startWidth + diff;
      const minWidth = 300;
      const maxWidth = window.innerWidth * 0.8;
      
      if (newWidth >= minWidth && newWidth <= maxWidth) {
        detailsPanel.style.width = `${newWidth}px`;
        detailsPanel.style.minWidth = `${newWidth}px`;
        detailsPanel.style.maxWidth = `${newWidth}px`;
      }
    };

    const handleMouseUp = () => {
      if (isResizing) {
        isResizing = false;
        resizer.classList.remove('active');
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
      }
    };

    resizer.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  }

  setupThemeDetection() {
    // Определяем тему через media query
    const darkModeQuery = window.matchMedia('(prefers-color-scheme: dark)');
    
    const applyTheme = (isDark) => {
      if (isDark) {
        document.body.classList.add('dark-theme');
        document.body.classList.remove('light-theme');
      } else {
        document.body.classList.add('light-theme');
        document.body.classList.remove('dark-theme');
      }
    };
    
    // Применяем тему при загрузке
    applyTheme(darkModeQuery.matches);
    
    // Слушаем изменения темы
    darkModeQuery.addEventListener('change', (e) => {
      applyTheme(e.matches);
    });
  }
}

// Инициализация при загрузке страницы
document.addEventListener('DOMContentLoaded', () => {
  window.panelController = new PanelController();
});

