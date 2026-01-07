// API Configuration
// Using API Gateway directly (CloudFront has 403 issues - will fix later)
// Note: API Gateway HTTP API v2 includes stage in path, so we need /dev/ prefix
const API_BASE_URL = 'https://dj6d0fsl79.execute-api.us-east-1.amazonaws.com/dev';

export const API_ENDPOINTS = {
  CREATE_JOB: `${API_BASE_URL}/api/jobs/create`,
  GET_JOBS: `${API_BASE_URL}/api/jobs`,
  GET_JOB: (jobId) => `${API_BASE_URL}/api/jobs/${jobId}`,
  EXCHANGE_OAUTH_TOKEN: `${API_BASE_URL}/api/auth/exchange-oauth-token`,
  CHECKOUT: `${API_BASE_URL}/dodo/checkout`,
  REFRESH_CREDITS: `${API_BASE_URL}/dodo/refresh-credits`,
};

export default {
  API_BASE_URL,
  API_ENDPOINTS,
};
