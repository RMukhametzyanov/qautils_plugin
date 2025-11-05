// Генератор Python кода (Single Responsibility Principle)
export class PythonCodeGenerator {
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

    // Пытаемся определить тип возвращаемого значения
    const returnType = this.inferReturnType(request);
    
    // Определяем параметры функции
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
    
    // Извлекаем значимые части пути
    const pathParts = path.split('/').filter(part => part && !part.includes('?') && !part.match(/^\d+$/));
    
    // Берем последние 2-3 значимых части пути для создания имени
    const meaningfulParts = pathParts.slice(-3);
    
    if (meaningfulParts.length === 0) {
      return `${method}_request`;
    }
    
    // Преобразуем в snake_case
    const name = meaningfulParts
      .map(part => part.replace(/[^a-zA-Z0-9]/g, '_').replace(/_+/g, '_'))
      .filter(part => part && part !== '_')
      .join('_')
      .toLowerCase();
    
    return `${method}_${name}`;
  }

  generateDocstring(request) {
    // Возвращаем пустой docstring, так как будет TODO
    return '';
  }

  generateDescriptionFromPath(pathParts) {
    // Пытаемся понять суть запроса из пути
    const keywords = {
      'documents': 'документы',
      'employee': 'сотрудник',
      'user': 'пользователь',
      'order': 'заказ',
      'product': 'товар',
      'load': 'загрузить',
      'save': 'сохранить',
      'list': 'список',
      'get': 'получить',
      'create': 'создать',
      'update': 'обновить',
      'delete': 'удалить'
    };
    
    const translated = pathParts
      .map(part => keywords[part.toLowerCase()] || part)
      .filter(Boolean)
      .join(' ');
    
    return translated || null;
  }

  extractPath(url) {
    try {
      const urlObj = new URL(url);
      // Возвращаем только pathname без query параметров
      return urlObj.pathname;
    } catch (e) {
      // Если URL невалидный, извлекаем путь без query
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
      // Если не удалось распарсить, пробуем извлечь вручную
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
    
    // Для GET запросов - query параметры в переменную params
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
    
    // Для POST/PUT/PATCH - body параметры в json, query параметры в params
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
    
    // Для DELETE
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
    
    // Fallback для других методов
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
    // Пытаемся определить тип возвращаемого значения на основе ответа
    if (request.responseBody) {
      if (Array.isArray(request.responseBody)) {
        return 'list';
      }
      if (typeof request.responseBody === 'object' && request.responseBody !== null) {
        return 'dict';
      }
    }
    
    // По умолчанию возвращаем dict
    return 'dict';
  }
}

