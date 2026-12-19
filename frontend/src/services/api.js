import axios from 'axios';

export const TOKEN_STORAGE_KEY = 'foodshare_token';
export const USER_STORAGE_KEY = 'foodshare_user';

let unauthorizedHandler = null;

export const registerUnauthorizedHandler = (handler) => {
  unauthorizedHandler = handler;
};

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 8000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const requestUrl = error.config?.url || '';
    if (
      error.response?.status === 401 &&
      !requestUrl.includes('/auth/login') &&
      unauthorizedHandler
    ) {
      unauthorizedHandler();
    }
    return Promise.reject(error);
  }
);

export const loginUser = async ({ email, password, role }) => {
  const response = await api.post('/auth/login', { email, password, role });
  return response.data;
};

export const fetchCurrentUser = async () => {
  const response = await api.get('/auth/me');
  return response.data;
};

export const fetchUsers = async () => {
  const response = await api.get('/users');
  return response.data;
};

export const createUser = async (payload) => {
  const response = await api.post('/users', payload);
  return response.data;
};

export const updateUserStatus = async (id, accountStatus) => {
  const response = await api.patch(`/users/${id}/status`, { accountStatus });
  return response.data;
};

export const fetchFoodItems = async () => {
  const response = await api.get('/food-items');
  return response.data;
};

const toFoodRequestBody = (payload) => {
  if (!payload?.photo) {
    return payload;
  }

  const formData = new FormData();
  for (const [key, value] of Object.entries(payload)) {
    if (value === undefined) continue;
    if (key === 'photo') {
      formData.append('photo', value);
    } else if (value === null) {
      formData.append(key, '');
    } else {
      formData.append(key, String(value));
    }
  }
  return formData;
};

export const createFoodItem = async (payload) => {
  const response = await api.post('/food-items', toFoodRequestBody(payload));
  return response.data;
};

export const updateFoodItem = async (id, payload) => {
  const response = await api.patch(`/food-items/${id}`, toFoodRequestBody(payload));
  return response.data;
};

export const deleteFoodItem = async (id) => {
  const response = await api.delete(`/food-items/${id}`);
  return response.data;
};

export const requestFoodItem = async (itemId, payload) => {
  const response = await api.post(`/food-items/${itemId}/request`, payload);
  return response.data;
};

export const cancelFoodRequest = async (itemId, requestId) => {
  const response = await api.delete(`/food-items/${itemId}/requests/${requestId}`);
  return response.data;
};

export const respondToFoodRequest = async (itemId, requestId, action) => {
  const response = await api.patch(`/food-items/${itemId}/requests/${requestId}`, {
    action,
  });
  return response.data;
};

export const addFoodQuantity = async (itemId, addQuantity) => {
  const response = await api.patch(`/food-items/${itemId}/quantity`, {
    addQuantity,
  });
  return response.data;
};

export default api;
