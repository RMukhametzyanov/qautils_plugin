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
    this.settingsStorageKey = 'qautils.clientsFolders.v1';
    this.selectedFolders = [];
    this.implementedEndpoints = new Map();
    this.selectedRequestIds = new Set();
    this.isRefreshingFolders = false;
    this.initializeElements();
    this.restoreSettings();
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
    this.generateTestButton = document.getElementById('generateTestButton');
    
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
    this.clientsFolderInput = document.getElementById('clientsFolderInput');
    this.addClientsFolderButton = document.getElementById('addClientsFolderButton');
    this.refreshClientsFoldersButton = document.getElementById('refreshClientsFoldersButton');
    this.selectedFoldersList = document.getElementById('selectedFoldersList');
    
    // Проверка наличия элементов вкладок
    if (!this.detailsTabs.headers || !this.detailsTabs.payload || !this.detailsTabs.preview || !this.detailsTabs.pythonDef) {
      console.error('Details tabs not found');
    }
    if (!this.detailsContent.headers || !this.detailsContent.payload || !this.detailsContent.preview) {
      console.error('Details content panels not found');
    }
  }

  attachEventListeners() {
    if (this.addClientsFolderButton && this.clientsFolderInput) {
      this.addClientsFolderButton.addEventListener('click', () => {
        this.clientsFolderInput.click();
      });
      this.clientsFolderInput.addEventListener('change', async (event) => {
        await this.handleFolderSelection(event);
      });
    }
    if (this.refreshClientsFoldersButton) {
      this.refreshClientsFoldersButton.addEventListener('click', async () => {
        await this.refreshAllFolders();
      });
    }
    if (this.generateTestButton) {
      this.generateTestButton.addEventListener('click', async () => {
        await this.generateTestFromSelection();
      });
    }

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
          <td colspan="6" class="empty-message">Запросы будут отображаться здесь</td>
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
          if (e.target && e.target.classList && e.target.classList.contains('request-checkbox')) {
            return;
          }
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

        const checkbox = row.querySelector('.request-checkbox');
        if (checkbox) {
          checkbox.addEventListener('click', (e) => {
            e.stopPropagation();
          });
          checkbox.addEventListener('change', (e) => {
            const requestId = e.target.getAttribute('data-request-id');
            if (!requestId) {
              return;
            }
            if (e.target.checked) {
              this.selectedRequestIds.add(requestId);
            } else {
              this.selectedRequestIds.delete(requestId);
            }
          });
        }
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

    const endpointPath = this.extractEndpointPath(request.url);
    const implementation = this.getImplementationForPath(endpointPath);
    const implementationClass = implementation ? 'request-implemented' : 'request-missing';
    const implementationBadge = implementation
      ? `<span class="implementation-badge implemented" title="${this.escapeHtml(`${implementation.functionName} (${implementation.filePath})`)}">implemented</span>`
      : '<span class="implementation-badge missing">missing</span>';

    const isSelectable = Boolean(implementation);
    const isChecked = this.selectedRequestIds.has(request.id);

    return `
      <tr data-request-id="${request.id}" class="${implementationClass}">
        <td class="select-cell"><input type="checkbox" class="request-checkbox" data-request-id="${request.id}" ${isSelectable ? '' : 'disabled'} ${isChecked ? 'checked' : ''}></td>
        <td><span class="method-text ${methodClass}">${request.method.toLowerCase()}</span></td>
        <td class="${urlCellClass}" title="${request.url}">${this.truncateUrl(request.url)}${implementationBadge}</td>
        <td><span class="status-badge ${statusClass}">${statusText}</span></td>
        <td class="type-cell">${typeText}</td>
        <td class="time-cell">${timeText}</td>
      </tr>
    `;
  }

  async handleFolderSelection(event) {
    const files = Array.from(event.target.files || []);
    if (!files.length) {
      this.isRefreshingFolders = false;
      this.resetRefreshButtonState();
      return;
    }

    if (this.isRefreshingFolders) {
      this.selectedFolders = [];
    }

    const filesByRoot = new Map();
    for (const file of files) {
      const relativePath = file.webkitRelativePath || file.name;
      const rootFolder = relativePath.split('/')[0] || relativePath.split('\\')[0];
      if (!filesByRoot.has(rootFolder)) {
        filesByRoot.set(rootFolder, []);
      }
      filesByRoot.get(rootFolder).push(file);
    }

    for (const [folderName, folderFiles] of filesByRoot.entries()) {
      const endpoints = await this.extractImplementedEndpointsFromFiles(folderFiles);
      const id = `${folderName}__${Date.now()}__${Math.random().toString(36).slice(2, 8)}`;
      this.selectedFolders.push({
        id,
        folderName,
        endpoints
      });
    }

    this.persistSettings();
    this.rebuildImplementedEndpoints();
    this.renderSelectedFolders();
    this.renderRequests();
    this.clientsFolderInput.value = '';
    this.isRefreshingFolders = false;
    this.resetRefreshButtonState();
    this.showNotification('Индекс клиентов обновлен');
  }

  async refreshAllFolders() {
    if (!this.selectedFolders.length) {
      this.showNotification('Нет подключенных папок для обновления', true);
      return;
    }

    if (this.refreshClientsFoldersButton) {
      this.refreshClientsFoldersButton.disabled = true;
      this.refreshClientsFoldersButton.textContent = 'Обновление...';
    }

    this.showNotification('Выберите папки заново для переобновления индекса');
    this.isRefreshingFolders = true;
    if (this.clientsFolderInput) {
      this.clientsFolderInput.click();
    }
    // Кнопка вернется в обычное состояние в handleFolderSelection.
  }

  async extractImplementedEndpointsFromFiles(files) {
    const pyFiles = files.filter(file => (file.webkitRelativePath || file.name).toLowerCase().endsWith('.py'));
    const endpoints = [];

    for (const file of pyFiles) {
      const content = await file.text();
      const filePath = file.webkitRelativePath || file.name;
      endpoints.push(...this.extractEndpointsFromPythonContent(content, filePath));
    }

    return endpoints;
  }

  extractEndpointsFromPythonContent(content, filePath) {
    const result = [];
    const lines = content.split('\n');
    let currentFunctionName = null;
    let currentFunctionParams = [];
    let currentSuffixUrl = null;

    for (const line of lines) {
      const functionMatch = line.match(/^\s*def\s+([a-zA-Z0-9_]+)\s*\(([^)]*)\)/);
      if (functionMatch) {
        currentFunctionName = functionMatch[1];
        currentFunctionParams = this.parseFunctionParams(functionMatch[2] || '');
        currentSuffixUrl = null;
      }

      const suffixMatch = line.match(/^\s*suffix_url\s*=\s*["']([^"']+)["']/);
      if (suffixMatch) {
        currentSuffixUrl = suffixMatch[1];
        const normalized = this.normalizeEndpointPath(currentSuffixUrl);
        if (normalized && currentFunctionName) {
          result.push({
            endpoint: normalized,
            functionName: currentFunctionName,
            filePath,
            functionParams: currentFunctionParams
          });
        }
      }

      const directUrlMatch = line.match(/client\.(?:get|post|put|patch|delete|request)\([^)]*url\s*=\s*["']([^"']+)["']/);
      if (directUrlMatch) {
        const normalized = this.normalizeEndpointPath(directUrlMatch[1]);
        if (normalized && currentFunctionName) {
          result.push({
            endpoint: normalized,
            functionName: currentFunctionName,
            filePath,
            functionParams: currentFunctionParams
          });
        }
      }

      if (/url\s*=\s*suffix_url/.test(line) && currentSuffixUrl && currentFunctionName) {
        const normalized = this.normalizeEndpointPath(currentSuffixUrl);
        if (normalized) {
          result.push({
            endpoint: normalized,
            functionName: currentFunctionName,
            filePath,
            functionParams: currentFunctionParams
          });
        }
      }
    }

    return result;
  }

  parseFunctionParams(rawParams) {
    if (!rawParams) {
      return [];
    }
    return rawParams
      .split(',')
      .map(item => item.trim())
      .filter(Boolean)
      .map(item => {
        let clean = item.replace(/^\*\*?/, '');
        clean = clean.split(':')[0].trim();
        clean = clean.split('=')[0].trim();
        return clean;
      })
      .filter(name => name && !['self', 'cls'].includes(name));
  }

  normalizeEndpointPath(path) {
    if (!path || typeof path !== 'string') {
      return null;
    }
    const cleanPath = path.split('?')[0].trim();
    if (!cleanPath.startsWith('/')) {
      return null;
    }
    return cleanPath.replace(/\/+$/, '').toLowerCase() || '/';
  }

  extractEndpointPath(url) {
    try {
      const parsed = new URL(url);
      return this.normalizeEndpointPath(parsed.pathname);
    } catch (e) {
      const withoutQuery = url.split('?')[0];
      return this.normalizeEndpointPath(withoutQuery);
    }
  }

  rebuildImplementedEndpoints() {
    this.implementedEndpoints = new Map();
    for (const folder of this.selectedFolders) {
      for (const item of folder.endpoints || []) {
        if (!item || !item.endpoint) {
          continue;
        }
        if (!this.implementedEndpoints.has(item.endpoint)) {
          this.implementedEndpoints.set(item.endpoint, item);
        }
      }
    }
  }

  getImplementationForPath(path) {
    if (!path) {
      return null;
    }
    return this.implementedEndpoints.get(path) || null;
  }

  renderSelectedFolders() {
    if (!this.selectedFoldersList) {
      return;
    }
    if (!this.selectedFolders.length) {
      this.selectedFoldersList.innerHTML = '<div class="selected-folder-meta">Папки не добавлены</div>';
      return;
    }

    this.selectedFoldersList.innerHTML = this.selectedFolders.map(folder => {
      const endpointCount = (folder.endpoints || []).length;
      return `
        <div class="selected-folder-item">
          <div class="selected-folder-meta" title="${this.escapeHtml(folder.folderName)}">${this.escapeHtml(folder.folderName)} (${endpointCount})</div>
          <button class="remove-folder-btn" data-folder-id="${folder.id}">Удалить</button>
        </div>
      `;
    }).join('');

    this.selectedFoldersList.querySelectorAll('.remove-folder-btn').forEach(button => {
      button.addEventListener('click', (event) => {
        const folderId = event.currentTarget.getAttribute('data-folder-id');
        this.removeFolder(folderId);
      });
    });
  }

  removeFolder(folderId) {
    this.selectedFolders = this.selectedFolders.filter(folder => folder.id !== folderId);
    this.persistSettings();
    this.rebuildImplementedEndpoints();
    this.renderSelectedFolders();
    this.renderRequests();
  }

  persistSettings() {
    const payload = this.selectedFolders.map(folder => ({
      id: folder.id,
      folderName: folder.folderName,
      endpoints: folder.endpoints || []
    }));
    try {
      localStorage.setItem(this.settingsStorageKey, JSON.stringify(payload));
    } catch (e) {
      console.warn('Failed to persist settings', e);
    }
  }

  restoreSettings() {
    try {
      const raw = localStorage.getItem(this.settingsStorageKey);
      if (!raw) {
        this.renderSelectedFolders();
        return;
      }
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        this.selectedFolders = parsed;
      }
    } catch (e) {
      this.selectedFolders = [];
    }

    this.rebuildImplementedEndpoints();
    this.renderSelectedFolders();
  }

  resetRefreshButtonState() {
    if (!this.refreshClientsFoldersButton) {
      return;
    }
    this.refreshClientsFoldersButton.disabled = false;
    this.refreshClientsFoldersButton.textContent = 'Обновить';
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

  async generateTestFromSelection() {
    const selectedRequests = this.requests
      .filter(request => this.selectedRequestIds.has(request.id))
      .sort((a, b) => a.timestamp - b.timestamp);

    if (!selectedRequests.length) {
      this.showNotification('Выберите методы с чекбоксами', true);
      return;
    }

    const resolvedMethods = [];
    for (const request of selectedRequests) {
      const endpointPath = this.extractEndpointPath(request.url);
      const implementation = this.getImplementationForPath(endpointPath);
      if (!implementation) {
        continue;
      }
      resolvedMethods.push({ request, implementation });
    }

    if (!resolvedMethods.length) {
      this.showNotification('Для выбранных запросов нет implemented методов', true);
      return;
    }

    const code = this.buildTestSkeletonCode(resolvedMethods);
    const copied = await this.copyTextToClipboard(code);
    if (copied) {
      this.showNotification('Каркас теста скопирован в буфер обмена');
      return;
    }
    console.log('Generated test code:\n', code);
    this.showNotification('Не удалось скопировать. Код выведен в консоль', true);
  }

  buildTestSkeletonCode(methods) {
    const indent = '    ';
    const importMap = new Map();
    methods.forEach(item => {
      const importPath = this.toPythonImportPath(item.implementation.filePath);
      if (!importPath) {
        return;
      }
      if (!importMap.has(importPath)) {
        importMap.set(importPath, new Set());
      }
      importMap.get(importPath).add(item.implementation.functionName);
    });

    const imports = [];
    importMap.forEach((functionsSet, importPath) => {
      const fnList = Array.from(functionsSet).sort().join(', ');
      imports.push(`from ${importPath} import ${fnList}`);
    });

    const steps = methods.map((item, index) => {
      const fn = item.implementation.functionName;
      const params = Array.isArray(item.implementation.functionParams) ? item.implementation.functionParams : [];
      const args = params.length
        ? params.map(param => `${param}=YOU_ARG`).join(', ')
        : '';
      return `${indent}${indent}with allure.step("YOU_STEP_NAME_${index + 1}"):
${indent}${indent}${indent}value = ${fn}(${args})`;
    }).join('\n\n');

    const importsBlock = imports.length ? `${imports.join('\n')}\n` : '';

    return `import allure
${importsBlock}

class Test_YOU_NAME:
${indent}def test_you_name(self):
${steps}`;
  }

  toPythonImportPath(filePath) {
    if (!filePath) {
      return '';
    }
    const normalized = filePath.replace(/\\/g, '/');
    const clientsIndex = normalized.toLowerCase().indexOf('clients/');
    const pathFromClients = clientsIndex !== -1 ? normalized.slice(clientsIndex) : normalized;
    return pathFromClients.replace(/\.py$/i, '').replace(/\//g, '.');
  }

  async copyTextToClipboard(code) {
    let copied = false;

    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(code);
        return true;
      } catch (error) {
        console.log('navigator.clipboard failed, trying fallback:', error);
      }
    }

    try {
      const textArea = document.createElement('textarea');
      textArea.value = code;
      textArea.style.position = 'fixed';
      textArea.style.left = '-999999px';
      textArea.style.top = '-999999px';
      document.body.appendChild(textArea);
      textArea.focus();
      textArea.select();
      copied = document.execCommand('copy');
      document.body.removeChild(textArea);
      if (copied) {
        return true;
      }
    } catch (error) {
      console.log('execCommand failed, trying inspected window:', error);
    }

    try {
      const copyScript = `
        (function() {
          const text = ${JSON.stringify(code)};
          try {
            if (navigator.clipboard && navigator.clipboard.writeText) {
              navigator.clipboard.writeText(text).catch(() => {
                const textArea = document.createElement('textarea');
                textArea.value = text;
                textArea.style.position = 'fixed';
                textArea.style.left = '-999999px';
                document.body.appendChild(textArea);
                textArea.select();
                document.execCommand('copy');
                document.body.removeChild(textArea);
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
            }
          } catch (e) {
            console.error('Copy failed:', e);
          }
        })();
      `;

      const inspectedWindowCopied = await new Promise((resolve) => {
        chrome.devtools.inspectedWindow.eval(copyScript, (result, isException) => {
          if (isException) {
            console.error('Error copying via inspected window:', result);
            resolve(false);
          } else {
            resolve(true);
          }
        });
      });
      return inspectedWindowCopied;
    } catch (error) {
      console.error('Inspected window copy failed:', error);
      return false;
    }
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
    const isNewRequest = this.currentPreviewRequestId !== request.id;
    this.currentPreviewRequestId = request.id;
    this.currentPreviewRequest = request;
    if (isNewRequest) {
      this.previewTreeState = new Map();
    }
    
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
      
      html += '<div class="json-preview-tree">';
      html += this.renderJsonNode({
        key: null,
        keyType: 'root',
        value: data,
        path: 'root',
        depth: 0,
        isRoot: true,
        isLast: true
      });
      html += '</div>';
      html += '</div>';
      previewContent.innerHTML = html;
      
      this.attachJsonViewerHandlers(previewContent);
    } else {
      html += '<div class="empty">No preview available</div>';
      html += '</div>';
      previewContent.innerHTML = html;
    }
  }

  renderJsonNode({ key, keyType, value, path, depth, isRoot, isLast }) {
    const type = this.getJsonType(value);
    const isComplex = type === 'object' || type === 'array';
    const expanded = isComplex ? this.getPreviewNodeExpanded(path, isRoot) : false;
    const hasChildren = isComplex && ((type === 'object' && Object.keys(value).length > 0) || (type === 'array' && value.length > 0));
    const openBrace = type === 'array' ? '[' : '{';
    const closeBrace = type === 'array' ? ']' : '}';
    const keyHtml = this.renderJsonKey(key, keyType, isRoot);
    const commaHtml = isLast ? '' : '<span class="json-tree-comma">,</span>';
    const rowDepth = this.getRowDepth(depth, isRoot);

    if (!isComplex) {
      return `
        <div class="json-tree-row" style="--json-depth:${rowDepth}">
          <span class="json-tree-toggle-spacer"></span>
          ${keyHtml}
          ${this.renderJsonPrimitive(value, type)}
          ${commaHtml}
        </div>
      `;
    }

    if (!expanded) {
      return `
        <div class="json-tree-row" style="--json-depth:${rowDepth}">
          <button class="json-tree-toggle" data-toggle-path="${this.escapeHtml(path)}" title="Expand or collapse">
            <span class="json-tree-toggle-icon">▶</span>
          </button>
          ${keyHtml}
          <span class="json-brace">${openBrace}</span><span class="json-tree-ellipsis">…</span><span class="json-brace">${closeBrace}</span>
          ${this.renderCollapsedMeta(value, type)}
          ${commaHtml}
        </div>
      `;
    }

    let childrenHtml = '';
    if (type === 'object') {
      const keys = Object.keys(value);
      keys.forEach((childKey, index) => {
        childrenHtml += this.renderJsonNode({
          key: childKey,
          keyType: 'key',
          value: value[childKey],
          path: `${path}.${childKey}`,
          depth: depth + 1,
          isRoot: false,
          isLast: index === keys.length - 1
        });
      });
    } else {
      value.forEach((item, index) => {
        childrenHtml += this.renderJsonNode({
          key: index,
          keyType: 'index',
          value: item,
          path: `${path}[${index}]`,
          depth: depth + 1,
          isRoot: false,
          isLast: index === value.length - 1
        });
      });
    }

    return `
      <div class="json-tree-row" style="--json-depth:${rowDepth}">
        <button class="json-tree-toggle expanded" data-toggle-path="${this.escapeHtml(path)}" title="Expand or collapse">
          <span class="json-tree-toggle-icon">▼</span>
        </button>
        ${keyHtml}
        <span class="json-brace">${openBrace}</span>
        ${hasChildren ? this.renderExpandedMeta(value, type) : ''}
      </div>
      ${childrenHtml}
      <div class="json-tree-row" style="--json-depth:${rowDepth}">
        <span class="json-tree-toggle-spacer"></span>
        <span class="json-brace">${closeBrace}</span>${commaHtml}
      </div>
    `;
  }

  getRowDepth(depth, isRoot) {
    return isRoot ? 0 : depth;
  }

  getPreviewNodeExpanded(path, isRoot = false) {
    if (!this.previewTreeState) {
      this.previewTreeState = new Map();
    }
    if (!this.previewTreeState.has(path)) {
      this.previewTreeState.set(path, isRoot);
    }
    return this.previewTreeState.get(path);
  }

  renderJsonKey(key, keyType, isRoot) {
    if (isRoot) return '';
    if (keyType === 'index') {
      return `<span class="json-index">${this.escapeHtml(String(key))}</span><span class="json-tree-separator">: </span>`;
    }
    return `<span class="json-key">"${this.escapeHtml(String(key))}"</span><span class="json-tree-separator">: </span>`;
  }

  renderCollapsedMeta(value, type) {
    if (type === 'array') {
      return `<span class="json-tree-meta">Array(${value.length})</span>`;
    }
    return '<span class="json-tree-meta">Object</span>';
  }

  renderExpandedMeta(value, type) {
    if (type === 'array') {
      return `<span class="json-tree-meta json-tree-meta-inline">(${value.length})</span>`;
    }
    return '';
  }

  renderJsonPrimitive(value, type) {
    if (type === 'string') {
      return `<span class="json-value json-string">"${this.escapeHtml(String(value))}"</span>`;
    }
    if (type === 'null') {
      return '<span class="json-value json-null">null</span>';
    }
    if (type === 'undefined') {
      return '<span class="json-value json-undefined">undefined</span>';
    }
    return `<span class="json-value json-${type}">${this.escapeHtml(String(value))}</span>`;
  }

  getJsonType(value) {
    if (value === null) return 'null';
    if (value === undefined) return 'undefined';
    if (Array.isArray(value)) return 'array';
    if (typeof value === 'object') return 'object';
    return typeof value;
  }

  attachJsonViewerHandlers(container) {
    const toggles = container.querySelectorAll('[data-toggle-path]');
    
    toggles.forEach(toggle => {
      toggle.addEventListener('click', (e) => {
        e.stopPropagation();
        const path = toggle.getAttribute('data-toggle-path');
        if (!path) return;
        if (!this.previewTreeState) {
          this.previewTreeState = new Map();
        }
        const isExpanded = this.previewTreeState.get(path) || false;
        this.previewTreeState.set(path, !isExpanded);
        if (this.currentPreviewRequest) {
          this.renderPreview(this.currentPreviewRequest);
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

