// Service Worker для перехвата HTTP запросов
// Chrome Manifest V3 не поддерживает ES6 модули, поэтому используем inline классы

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

class RequestInterceptor {
  constructor(storage) {
    this.storage = storage;
    this.pendingRequests = new Map();
  }

  async handleRequest(details) {
    const requestId = this.generateId(details);
    
    // Пропускаем запросы расширения
    if (details.url.startsWith('chrome-extension://')) {
      return;
    }

    const request = {
      id: requestId,
      method: details.method,
      url: details.url,
      timestamp: Date.now(),
      requestBody: this.extractRequestBody(details.requestBody),
      responseBody: null,
      statusCode: null,
      responseHeaders: null,
      selected: false
    };

    this.pendingRequests.set(details.requestId, request);
    
    try {
      await this.storage.saveRequest(request);
    } catch (error) {
      console.error('Error saving request:', error);
    }
  }

  async handleResponse(details) {
    const pendingRequest = this.pendingRequests.get(details.requestId);
    if (!pendingRequest) return;

    try {
      await this.storage.updateRequest(pendingRequest.id, {
        statusCode: details.statusCode,
        responseHeaders: details.responseHeaders
      });
      this.pendingRequests.delete(details.requestId);
    } catch (error) {
      console.error('Error updating response:', error);
      this.pendingRequests.delete(details.requestId);
    }
  }

  extractRequestBody(requestBody) {
    if (!requestBody) return null;
    
    if (requestBody.formData) {
      return { formData: requestBody.formData };
    }
    
    if (requestBody.raw) {
      try {
        const decoder = new TextDecoder('utf-8');
        const body = decoder.decode(new Uint8Array(requestBody.raw[0].bytes));
        return this.tryParseJson(body);
      } catch (e) {
        return null;
      }
    }
    
    return null;
  }

  tryParseJson(str) {
    try {
      return JSON.parse(str);
    } catch (e) {
      return str;
    }
  }

  generateId(details) {
    return `${details.requestId}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}

const storage = new RequestStorage();
const interceptor = new RequestInterceptor(storage);

// Перехват запросов
chrome.webRequest.onBeforeRequest.addListener(
  async (details) => {
    await interceptor.handleRequest(details);
  },
  { urls: ['<all_urls>'] },
  ['requestBody']
);

// Перехват ответов
chrome.webRequest.onCompleted.addListener(
  async (details) => {
    await interceptor.handleResponse(details);
  },
  { urls: ['<all_urls>'] },
  ['responseHeaders']
);

// Обработка сообщений от popup и content scripts
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'getRequests') {
    storage.getAllRequests().then(requests => {
      sendResponse({ requests });
    });
    return true; // Асинхронный ответ
  }
  
  if (request.action === 'clearRequests') {
    storage.clearAll().then(() => {
      sendResponse({ success: true });
    });
    return true;
  }
  
  if (request.action === 'deleteRequest') {
    storage.deleteRequest(request.id).then(() => {
      sendResponse({ success: true });
    });
    return true;
  }
  
  // Обработка сообщений от content script (fetch/XHR)
  if (request.action === 'logFetchRequest' || request.action === 'logXHRRequest') {
    const data = request.data;
    const requestObj = {
      id: `content_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      method: data.method || 'GET',
      url: data.url,
      timestamp: Date.now(),
      requestBody: data.requestBody ? (typeof data.requestBody === 'string' ? interceptor.tryParseJson(data.requestBody) : data.requestBody) : null,
      responseBody: data.responseBody ? (typeof data.responseBody === 'string' ? interceptor.tryParseJson(data.responseBody) : data.responseBody) : null,
      statusCode: data.statusCode,
      responseHeaders: data.headers,
      selected: false
    };
    
    storage.saveRequest(requestObj).then(() => {
      sendResponse({ success: true });
    });
    return true;
  }
});

