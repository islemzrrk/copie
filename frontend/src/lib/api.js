import { API_URL } from '../config';

const TOKEN_KEY = 'quiz_token';

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

async function request(path, { method = 'GET', body } = {}) {
  // Un envoi de fichier (FormData) fixe lui-même son en-tête Content-Type.
  const isForm = typeof FormData !== 'undefined' && body instanceof FormData;
  const headers = isForm ? {} : { 'Content-Type': 'application/json' };
  const token = tokenStore.get();
  if (token) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
    });
  } catch {
    throw new ApiError('Le serveur ne répond pas. Vérifiez que l’API est lancée sur le port 3000.', 0);
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.message || 'Une erreur est survenue.', res.status);
  return data;
}

async function fetchBlob(path) {
  const headers = {};
  const token = tokenStore.get();
  if (token) headers.Authorization = `Bearer ${token}`;
  let res;
  try {
    res = await fetch(`${API_URL}${path}`, { headers });
  } catch {
    throw new ApiError('Le serveur ne répond pas. Vérifiez que l’API est lancée sur le port 3000.', 0);
  }
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new ApiError(data.message || 'Téléchargement impossible.', res.status);
  }
  return res.blob();
}

export const api = {
  reference: () => request('/reference'),
  register: (payload) => request('/auth/register', { method: 'POST', body: payload }),
  login: (payload) => request('/auth/login', { method: 'POST', body: payload }),
  me: () => request('/users/me'),
  updateMe: (payload) => request('/users/me', { method: 'PUT', body: payload }),
  adminUsers: (statut) => request(`/admin/users?statut=${statut}`),
  adminSetStatut: (id, payload) => request(`/admin/users/${id}/statut`, { method: 'PATCH', body: payload }),

  // Cours
  courses: ({ matiere = '', q = '' } = {}) => {
    const params = new URLSearchParams();
    if (matiere) params.set('matiere', matiere);
    if (q) params.set('q', q);
    const query = params.toString();
    return request(`/courses${query ? `?${query}` : ''}`);
  },
  enrolledCourses: () => request('/courses/enrolled'),
  course: (id) => request(`/courses/${id}`),
  enroll: (id) => request(`/courses/${id}/enroll`, { method: 'POST' }),
  unenroll: (id) => request(`/courses/${id}/enroll`, { method: 'DELETE' }),
  myCourses: () => request('/courses/mine'),
  courseOptions: () => request('/courses/options'),
  createCourse: (payload) => request('/courses', { method: 'POST', body: payload }),
  updateCourse: (id, payload) => request(`/courses/${id}`, { method: 'PUT', body: payload }),
  setPublication: (id, publie) => request(`/courses/${id}/publication`, { method: 'PATCH', body: { publie } }),
  deleteCourse: (id) => request(`/courses/${id}`, { method: 'DELETE' }),
  addResource: (id, payload) => request(`/courses/${id}/resources`, { method: 'POST', body: payload }),
  deleteResource: (id, resourceId) => request(`/courses/${id}/resources/${resourceId}`, { method: 'DELETE' }),
  uploadResource: (id, formData) => request(`/courses/${id}/resources/file`, { method: 'POST', body: formData }),
  downloadResource: async (id, resourceId, inline = false) => {
    const headers = {};
    const token = tokenStore.get();
    if (token) headers.Authorization = `Bearer ${token}`;
    let res;
    try {
      res = await fetch(`${API_URL}/courses/${id}/resources/${resourceId}/file${inline ? '?inline=1' : ''}`, { headers });
    } catch {
      throw new ApiError('Le serveur ne répond pas. Vérifiez que l’API est lancée sur le port 3000.', 0);
    }
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new ApiError(data.message || 'Téléchargement impossible.', res.status);
    }
    return res.blob();
  },

  // Attestation de CAPES
  uploadAttestation: (formData) => request('/users/me/attestation', { method: 'POST', body: formData }),
  downloadAttestation: (inline = false) => fetchBlob(`/users/me/attestation${inline ? '?inline=1' : ''}`),
  adminAttestation: (id) => fetchBlob(`/admin/users/${id}/attestation?inline=1`),

  // Tableau de bord
  stats: () => request('/stats/me'),

  // Recommandations (élève)
  recommendations: () => request('/recommendations'),

  // Quiz
  quizzes: (courseId) => request(`/quizzes?course=${courseId}`),
  generateQuiz: (payload) => request('/quizzes/generate', { method: 'POST', body: payload }),
  quiz: (id) => request(`/quizzes/${id}`),
  updateQuiz: (id, payload) => request(`/quizzes/${id}`, { method: 'PUT', body: payload }),
  setQuizPublication: (id, publie) => request(`/quizzes/${id}/publication`, { method: 'PATCH', body: { publie } }),
  deleteQuiz: (id) => request(`/quizzes/${id}`, { method: 'DELETE' }),
  updateQuestion: (id, questionId, payload) => request(`/quizzes/${id}/questions/${questionId}`, { method: 'PUT', body: payload }),
  deleteQuestion: (id, questionId) => request(`/quizzes/${id}/questions/${questionId}`, { method: 'DELETE' }),
  startQuiz: (id) => request(`/quizzes/${id}/start`, { method: 'POST' }),
  submitQuiz: (id, attemptId, reponses) => request(`/quizzes/${id}/attempts/${attemptId}/submit`, { method: 'POST', body: { reponses } }),

  // Enseignement (matières et niveaux de l'enseignant)
  updateTeaching: (payload) => request('/users/me/enseignement', { method: 'PUT', body: payload }),
};
