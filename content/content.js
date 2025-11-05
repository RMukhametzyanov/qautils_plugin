// Content script для перехвата fetch и XMLHttpRequest
// Это дополнительный слой для перехвата запросов, которые могут не попасть в webRequest API

(function() {
  'use strict';

  // Перехват fetch
  const originalFetch = window.fetch;
  window.fetch = async function(...args) {
    const url = args[0];
    const options = args[1] || {};
    
    try {
      const response = await originalFetch.apply(this, args);
      
      // Клонируем response для чтения тела
      const clonedResponse = response.clone();
      const responseBody = await clonedResponse.text().catch(() => null);
      
      // Отправляем информацию о запросе в background
      chrome.runtime.sendMessage({
        action: 'logFetchRequest',
        data: {
          method: options.method || 'GET',
          url: url,
          requestBody: options.body || null,
          responseBody: responseBody,
          statusCode: response.status,
          headers: Object.fromEntries(response.headers.entries())
        }
      }).catch(() => {}); // Игнорируем ошибки
      
      return response;
    } catch (error) {
      console.error('Fetch error:', error);
      return originalFetch.apply(this, args);
    }
  };

  // Перехват XMLHttpRequest
  const originalXHROpen = XMLHttpRequest.prototype.open;
  const originalXHRSend = XMLHttpRequest.prototype.send;

  XMLHttpRequest.prototype.open = function(method, url, ...rest) {
    this._qaUtilsMethod = method;
    this._qaUtilsUrl = url;
    return originalXHROpen.apply(this, [method, url, ...rest]);
  };

  XMLHttpRequest.prototype.send = function(body) {
    this._qaUtilsBody = body;
    
    const originalOnReadyStateChange = this.onreadystatechange;
    
    this.onreadystatechange = function() {
      if (this.readyState === XMLHttpRequest.DONE) {
        // Отправляем информацию о запросе в background
        chrome.runtime.sendMessage({
          action: 'logXHRRequest',
          data: {
            method: this._qaUtilsMethod,
            url: this._qaUtilsUrl,
            requestBody: this._qaUtilsBody,
            responseBody: this.responseText,
            statusCode: this.status,
            headers: this.getAllResponseHeaders()
          }
        }).catch(() => {}); // Игнорируем ошибки
      }
      
      if (originalOnReadyStateChange) {
        return originalOnReadyStateChange.apply(this, arguments);
      }
    };
    
    return originalXHRSend.apply(this, arguments);
  };
})();

