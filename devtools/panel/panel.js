// Основной контроллер для DevTools панели (Single Responsibility Principle)
// Встраиваем классы напрямую для совместимости с DevTools

// Класс для хранения запросов
class RequestStorage {
  constructor() {
    this.storageKey = 'http_requests';
  }

  async saveRequest(request) {
    const requests = await this.getAllRequests();
    requests.push(request);
    await chrome.storage.local.set({ [this.storageKey]: requests });
  }

  async getAllRequests() {
    const result = await chrome.storage.local.get([this.storageKey]);
    return result[this.storageKey] || [];
  }

  async deleteRequest(id) {
    const requests = await this.getAllRequests();
    const filtered = requests.filter(r => r.id !== id);
    await chrome.storage.local.set({ [this.storageKey]: filtered });
  }

  async clearAll() {
    await chrome.storage.local.set({ [this.storageKey]: [] });
  }

  async updateRequest(id, updates) {
    const requests = await this.getAllRequests();
    const index = requests.findIndex(r => r.id === id);
    if (index !== -1) {
      requests[index] = { ...requests[index], ...updates };
      await chrome.storage.local.set({ [this.storageKey]: requests });
    }
  }
}

// Модель запроса
class RequestModel {
  constructor(data) {
    this.id = data.id;
    this.method = data.method;
    this.url = data.url;
    this.timestamp = data.timestamp;
    this.requestBody = data.requestBody;
    this.responseBody = data.responseBody;
    this.statusCode = data.statusCode;
    this.responseHeaders = data.responseHeaders;
    this.selected = data.selected || false;
  }

  getMethod() {
    return this.method.toUpperCase();
  }

  getPath() {
    try {
      const url = new URL(this.url);
      return url.pathname;
    } catch (e) {
      return this.url;
    }
  }

  getDomain() {
    try {
      const url = new URL(this.url);
      return url.origin;
    } catch (e) {
      return this.url;
    }
  }

  toggleSelection() {
    this.selected = !this.selected;
  }

  toJSON() {
    return {
      id: this.id,
      method: this.method,
      url: this.url,
      timestamp: this.timestamp,
      requestBody: this.requestBody,
      responseBody: this.responseBody,
      statusCode: this.statusCode,
      responseHeaders: this.responseHeaders,
      selected: this.selected
    };
  }
}

// Генератор Python кода
class PythonCodeGenerator {
  constructor() {
    this.indent = '    ';
  }

  generate(requests) {
    if (!requests || requests.length === 0) {
      return '# Нет выбранных запросов';
    }

    const functions = requests.map(req => this.generateFunction(req));
    return functions.join('\n\n');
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
    const hasQueryParams = queryParams && Object.keys(queryParams).length > 0;
    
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

// Основной контроллер панели
class PanelController {
  constructor() {
    this.storage = new RequestStorage();
    this.codeGenerator = new PythonCodeGenerator();
    this.requests = [];
    this.initializeElements();
    this.attachEventListeners();
    this.loadRequests();
    
    // Автообновление каждые 2 секунды
    this.autoRefreshInterval = setInterval(() => this.loadRequests(), 2000);
  }

  initializeElements() {
    this.requestsContainer = document.getElementById('requestsContainer');
    this.clearBtn = document.getElementById('clearBtn');
    this.refreshBtn = document.getElementById('refreshBtn');
    this.generateBtn = document.getElementById('generateBtn');
    this.codeModal = document.getElementById('codeModal');
    this.generatedCode = document.getElementById('generatedCode');
    this.copyBtn = document.getElementById('copyBtn');
    this.closeModal = document.getElementById('closeModal');
    this.closeModalBtn = document.getElementById('closeModalBtn');
  }

  attachEventListeners() {
    this.clearBtn.addEventListener('click', () => this.clearRequests());
    this.refreshBtn.addEventListener('click', () => this.loadRequests());
    this.generateBtn.addEventListener('click', () => this.generateCode());
    this.copyBtn.addEventListener('click', () => this.copyCode());
    this.codeModal.addEventListener('click', (e) => {
      if (e.target === this.codeModal) this.hideModal();
    });
    this.closeModalBtn.addEventListener('click', () => this.hideModal());
    this.closeModal.addEventListener('click', () => this.hideModal());
  }

  async loadRequests() {
    try {
      chrome.runtime.sendMessage({ action: 'getRequests' }, (response) => {
        if (chrome.runtime.lastError) {
          console.error('Error loading requests:', chrome.runtime.lastError);
          return;
        }
        
        this.requests = (response.requests || []).map(r => new RequestModel(r));
        this.renderRequests();
        this.updateGenerateButton();
      });
    } catch (error) {
      console.error('Error loading requests:', error);
    }
  }

  renderRequests() {
    if (this.requests.length === 0) {
      this.requestsContainer.innerHTML = `
        <div class="empty-state">
          <p>Запросы будут отображаться здесь</p>
          <p class="hint">Начните навигацию по сайту, чтобы видеть HTTP запросы</p>
        </div>
      `;
      return;
    }

    const sortedRequests = [...this.requests].sort((a, b) => b.timestamp - a.timestamp);

    this.requestsContainer.innerHTML = sortedRequests.map(req => this.renderRequest(req)).join('');
    
    sortedRequests.forEach(req => {
      const checkbox = document.querySelector(`[data-request-id="${req.id}"] .request-checkbox`);
      const toggleBtn = document.querySelector(`[data-request-id="${req.id}"] .details-toggle`);
      
      if (checkbox) {
        checkbox.addEventListener('change', () => this.toggleRequestSelection(req.id));
      }
      
      if (toggleBtn) {
        toggleBtn.addEventListener('click', () => this.toggleRequestDetails(req.id));
      }
    });
  }

  renderRequest(request) {
    const statusClass = this.getStatusClass(request.statusCode);
    const methodClass = `method-${request.method.toLowerCase()}`;
    const selectedClass = request.selected ? 'selected' : '';
    
    return `
      <div class="request-item ${selectedClass}" data-request-id="${request.id}">
        <div class="request-header">
          <input type="checkbox" class="request-checkbox" ${request.selected ? 'checked' : ''}>
          <span class="request-method ${methodClass}">${request.method}</span>
          <span class="request-url">${this.truncateUrl(request.url)}</span>
          ${request.statusCode ? `<span class="request-status ${statusClass}">${request.statusCode}</span>` : ''}
        </div>
        <div class="request-details">
          <button class="details-toggle">Показать детали</button>
          <div class="details-content">
            <div class="details-section">
              <h4>URL</h4>
              <pre>${request.url}</pre>
            </div>
            ${request.requestBody ? `
              <div class="details-section">
                <h4>Request Body</h4>
                <pre>${this.formatJSON(request.requestBody)}</pre>
              </div>
            ` : ''}
            ${request.responseBody ? `
              <div class="details-section">
                <h4>Response Body</h4>
                <pre>${this.formatJSON(request.responseBody)}</pre>
              </div>
            ` : ''}
          </div>
        </div>
      </div>
    `;
  }

  async toggleRequestSelection(id) {
    const request = this.requests.find(r => r.id === id);
    if (request) {
      request.toggleSelection();
      await this.storage.updateRequest(id, { selected: request.selected });
      this.updateGenerateButton();
      this.renderRequests();
    }
  }

  toggleRequestDetails(id) {
    const detailsContent = document.querySelector(`[data-request-id="${id}"] .details-content`);
    const toggleBtn = document.querySelector(`[data-request-id="${id}"] .details-toggle`);
    
    if (detailsContent && toggleBtn) {
      const isExpanded = detailsContent.classList.contains('expanded');
      detailsContent.classList.toggle('expanded');
      toggleBtn.textContent = isExpanded ? 'Показать детали' : 'Скрыть детали';
    }
  }

  updateGenerateButton() {
    const hasSelected = this.requests.some(r => r.selected);
    this.generateBtn.disabled = !hasSelected;
  }

  async clearRequests() {
    if (confirm('Вы уверены, что хотите очистить все запросы?')) {
      try {
        chrome.runtime.sendMessage({ action: 'clearRequests' }, () => {
          this.requests = [];
          this.renderRequests();
          this.updateGenerateButton();
        });
      } catch (error) {
        console.error('Error clearing requests:', error);
      }
    }
  }

  async generateCode() {
    const selectedRequests = this.requests.filter(r => r.selected);
    if (selectedRequests.length === 0) {
      alert('Выберите хотя бы один запрос');
      return;
    }

    const code = this.codeGenerator.generate(selectedRequests.map(r => r.toJSON()));
    this.generatedCode.textContent = code;
    this.showModal();
  }

  async copyCode() {
    const code = this.generatedCode.textContent;
    try {
      await navigator.clipboard.writeText(code);
      this.copyBtn.textContent = 'Скопировано!';
      setTimeout(() => {
        this.copyBtn.textContent = 'Копировать';
      }, 2000);
    } catch (error) {
      console.error('Error copying code:', error);
      alert('Не удалось скопировать код');
    }
  }

  showModal() {
    this.codeModal.classList.add('active');
  }

  hideModal() {
    this.codeModal.classList.remove('active');
  }

  truncateUrl(url) {
    if (url.length > 80) {
      return url.substring(0, 77) + '...';
    }
    return url;
  }

  formatJSON(obj) {
    if (typeof obj === 'string') {
      try {
        obj = JSON.parse(obj);
      } catch (e) {
        return obj;
      }
    }
    return JSON.stringify(obj, null, 2);
  }

  getStatusClass(statusCode) {
    if (!statusCode) return '';
    if (statusCode >= 200 && statusCode < 300) return 'status-2xx';
    if (statusCode >= 300 && statusCode < 400) return 'status-3xx';
    if (statusCode >= 400 && statusCode < 500) return 'status-4xx';
    if (statusCode >= 500) return 'status-5xx';
    return '';
  }

  destroy() {
    if (this.autoRefreshInterval) {
      clearInterval(this.autoRefreshInterval);
    }
  }
}

// Инициализация при загрузке страницы
document.addEventListener('DOMContentLoaded', () => {
  window.panelController = new PanelController();
});

// Очистка при закрытии
window.addEventListener('beforeunload', () => {
  if (window.panelController) {
    window.panelController.destroy();
  }
});
