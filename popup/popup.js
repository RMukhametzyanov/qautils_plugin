// Основной контроллер для popup (Single Responsibility Principle)
import { RequestStorage } from '../core/RequestStorage.js';
import { PythonCodeGenerator } from '../core/PythonCodeGenerator.js';
import { RequestModel } from '../core/RequestModel.js';

class PopupController {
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
    this.closeModal.addEventListener('click', (e) => {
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

    // Сортируем по времени (новые сверху)
    const sortedRequests = [...this.requests].sort((a, b) => b.timestamp - a.timestamp);

    this.requestsContainer.innerHTML = sortedRequests.map(req => this.renderRequest(req)).join('');
    
    // Привязываем обработчики событий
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
  window.popupController = new PopupController();
});

// Очистка при закрытии
window.addEventListener('beforeunload', () => {
  if (window.popupController) {
    window.popupController.destroy();
  }
});

