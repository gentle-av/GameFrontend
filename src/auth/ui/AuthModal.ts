import { AuthSessionStore } from '../state/AuthSessionStore.js';
type AuthMode = 'login' | 'register';

export class AuthModal {
  private authStore: AuthSessionStore;
  private backdrop: HTMLDivElement;
  private titleElement: HTMLHeadingElement;
  private closeButton: HTMLButtonElement;
  private loginTab: HTMLButtonElement;
  private registerTab: HTMLButtonElement;
  private usernameInput: HTMLInputElement;
  private passwordInput: HTMLInputElement;
  private errorBox: HTMLDivElement;
  private submitButton: HTMLButtonElement;
  private mode: AuthMode = 'login';
  private dismissible: boolean = false;

  constructor(authStore: AuthSessionStore) {
    this.authStore = authStore;
    this.backdrop = document.createElement('div');
    this.backdrop.className = 'auth-modal-backdrop hidden';
    this.backdrop.addEventListener('click', (event: MouseEvent) => {
      if (event.target === this.backdrop && this.dismissible) {
        this.close();
      }
    });
    const card = document.createElement('div');
    card.className = 'auth-modal-card';
    const header = document.createElement('div');
    header.className = 'auth-modal-header';
    this.titleElement = document.createElement('h3');
    this.titleElement.className = 'auth-modal-title';
    this.titleElement.textContent = 'Вход в аккаунт';
    this.closeButton = document.createElement('button');
    this.closeButton.type = 'button';
    this.closeButton.className = 'game-modal-close hidden';
    this.closeButton.textContent = '✕';
    this.closeButton.addEventListener('click', () => {
      if (this.dismissible) {
        this.close();
      }
    });
    header.append(this.titleElement, this.closeButton);
    const tabs = document.createElement('div');
    tabs.className = 'auth-tabs';
    this.loginTab = document.createElement('button');
    this.loginTab.type = 'button';
    this.loginTab.className = 'auth-tab active';
    this.loginTab.textContent = 'Вход';
    this.loginTab.addEventListener('click', () => this.setMode('login'));
    this.registerTab = document.createElement('button');
    this.registerTab.type = 'button';
    this.registerTab.className = 'auth-tab';
    this.registerTab.textContent = 'Регистрация';
    this.registerTab.addEventListener('click', () => this.setMode('register'));
    tabs.append(this.loginTab, this.registerTab);
    const form = document.createElement('form');
    form.className = 'auth-form';
    form.addEventListener('submit', (event: SubmitEvent) => {
      void this.handleSubmit(event);
    });
    const userField = this.createField('Имя пользователя', 'text', 'username');
    this.usernameInput = userField.input;
    const passField = this.createField('Пароль', 'password', 'current-password');
    this.passwordInput = passField.input;
    this.errorBox = document.createElement('div');
    this.errorBox.className = 'auth-error hidden';
    this.submitButton = document.createElement('button');
    this.submitButton.type = 'submit';
    this.submitButton.className = 'auth-submit';
    this.submitButton.textContent = 'Войти';
    form.append(userField.wrapper, passField.wrapper, this.errorBox, this.submitButton);
    card.append(header, tabs, form);
    this.backdrop.appendChild(card);
    document.body.appendChild(this.backdrop);
    window.addEventListener('keydown', (event: KeyboardEvent) => {
      if (
        event.key === 'Escape' &&
        this.dismissible &&
        !this.backdrop.classList.contains('hidden')
      ) {
        this.close();
      }
    });
  }

  public open(initialMode: AuthMode = 'login', dismissible: boolean = false): void {
    this.dismissible = dismissible;
    this.closeButton.classList.toggle('hidden', !dismissible);
    this.setMode(initialMode);
    this.clearError();
    this.backdrop.classList.remove('hidden');
    this.usernameInput.focus();
  }

  public close(): void {
    this.backdrop.classList.add('hidden');
    this.clearError();
  }

  private setMode(mode: AuthMode): void {
    this.mode = mode;
    this.clearError();
    if (mode === 'login') {
      this.titleElement.textContent = 'Вход в аккаунт';
      this.loginTab.classList.add('active');
      this.registerTab.classList.remove('active');
      this.passwordInput.autocomplete = 'current-password';
      this.submitButton.textContent = 'Войти';
    } else {
      this.titleElement.textContent = 'Регистрация';
      this.registerTab.classList.add('active');
      this.loginTab.classList.remove('active');
      this.passwordInput.autocomplete = 'new-password';
      this.submitButton.textContent = 'Создать аккаунт';
    }
  }

  private createField(
    labelText: string,
    type: string,
    autocomplete: AutoFill
  ): { wrapper: HTMLDivElement; input: HTMLInputElement } {
    const wrapper = document.createElement('div');
    wrapper.className = 'auth-field';
    const label = document.createElement('label');
    label.className = 'auth-label';
    label.textContent = labelText;
    const input = document.createElement('input');
    input.className = 'auth-input';
    input.type = type;
    input.autocomplete = autocomplete;
    wrapper.append(label, input);
    return { wrapper, input };
  }

  private showError(message: string): void {
    this.errorBox.textContent = message;
    this.errorBox.classList.remove('hidden');
  }

  private clearError(): void {
    this.errorBox.textContent = '';
    this.errorBox.classList.add('hidden');
  }

  private async handleSubmit(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    this.clearError();
    const username = this.usernameInput.value.trim();
    const password = this.passwordInput.value;
    if (!username || !password) {
      this.showError('Введите имя пользователя и пароль');
      return;
    }
    this.submitButton.disabled = true;
    const result =
      this.mode === 'login'
        ? await this.authStore.login(username, password)
        : await this.authStore.register(username, password);
    this.submitButton.disabled = false;
    if (result.ok) {
      this.usernameInput.value = '';
      this.passwordInput.value = '';
      this.close();
    } else {
      this.showError(result.error ?? 'Ошибка авторизации');
    }
  }
}
