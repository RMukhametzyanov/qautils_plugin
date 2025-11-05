// Класс для хранения запросов (Single Responsibility Principle)
export class RequestStorage {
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

