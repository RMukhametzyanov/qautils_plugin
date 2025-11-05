// Класс для перехвата запросов (Single Responsibility Principle)
export class RequestInterceptor {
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
      // Получаем тело ответа через fetch
      const response = await fetch(details.url);
      const responseBody = await this.parseResponseBody(response, details.responseHeaders);
      
      await this.storage.updateRequest(pendingRequest.id, {
        statusCode: details.statusCode,
        responseHeaders: details.responseHeaders,
        responseBody: responseBody
      });

      this.pendingRequests.delete(details.requestId);
    } catch (error) {
      // Если не удалось получить ответ, сохраняем хотя бы статус
      await this.storage.updateRequest(pendingRequest.id, {
        statusCode: details.statusCode,
        responseHeaders: details.responseHeaders
      });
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

  async parseResponseBody(response, headers) {
    try {
      const contentType = headers?.find(h => h.name.toLowerCase() === 'content-type')?.value || '';
      
      if (contentType.includes('application/json')) {
        const text = await response.text();
        return this.tryParseJson(text);
      }
      
      if (contentType.includes('text/')) {
        return await response.text();
      }
      
      return null;
    } catch (error) {
      return null;
    }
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

