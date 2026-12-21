import { ApiClient, RequestResult } from '../../core/http/ApiClient.js';

export interface AuthPayload {
  session_id?: string;
  user_id?: string;
  username?: string;
}

export class AuthApiClient {
  private api: ApiClient;

  constructor(api: ApiClient) {
    this.api = api;
  }

  public checkStatus(): Promise<RequestResult<AuthPayload>> {
    return this.api.get<AuthPayload>('/api/auth/status', true);
  }

  public login(username: string, password: string): Promise<RequestResult<AuthPayload>> {
    return this.api.post<AuthPayload>('/api/auth/login', { username, password }, false);
  }

  public register(username: string, password: string): Promise<RequestResult<AuthPayload>> {
    return this.api.post<AuthPayload>('/api/auth/register', { username, password }, false);
  }

  public logout(): Promise<RequestResult<unknown>> {
    return this.api.post('/api/auth/logout', undefined, true);
  }
}
