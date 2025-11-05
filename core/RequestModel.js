// Модель запроса (Single Responsibility Principle)
export class RequestModel {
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

